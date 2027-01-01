import { z } from "zod";
import { AdminError } from "@/lib/media/config.server";
import { accessLink, audit, difference, type Actor } from "./auth.server";
import { asJson, rows, type Db, type Row } from "./db.server";
import { ALL_PERMISSIONS, isPermission, SUPER_ADMIN } from "./permissions";

const text = (max: number) => z.string().trim().max(max);
export const userInput = z.strictObject({
  name: text(100).min(2, "Enter the full name."),
  email: z
    .email("Enter a valid email address.")
    .max(200)
    .transform((e) => e.toLowerCase()),
  phone: text(30).regex(/^$|^\+?[\d\s()-]{6,}$/, "Enter a valid phone number."),
  job_title: text(80),
  department: text(80),
  photo: text(60),
  notes: text(1000),
  manager_id: z.uuid().nullable(),
  roles: z.array(z.string().max(80)).min(1, "Choose at least one role.").max(100),
});
type UserInput = z.infer<typeof userInput>;

const USER = `${asJson("u", " - 'password_hash'")}`;

async function permissionsOf(on: Db, roles: string[]) {
  return (
    await on.query<{ permission: string }>(
      "select distinct permission from adhira.role_permissions where role_id = any($1)",
      [roles],
    )
  ).map((r) => r.permission);
}

/** Nobody can hand out, or take control of, more than they hold themselves. */
async function within(on: Db, actor: Actor, roles: string[]) {
  if (actor.isSuper) return;
  if (roles.includes(SUPER_ADMIN) || (await permissionsOf(on, roles)).some((p) => !actor.can(p)))
    throw new AdminError("That role has more rights than yours, so you can't manage it.", 403);
}

async function keepOneOwner(on: Db) {
  const [row] = await on.query<{ n: number }>(
    `select count(*)::int as n from adhira.users u join adhira.user_roles r on r.user_id = u.id
     where r.role_id = $1 and u.status = 'active'`,
    [SUPER_ADMIN],
  );
  if (!row?.n) throw new AdminError("There must always be one active Super Admin.", 409);
}

const rolesOf = async (on: Db, id: string) =>
  (
    await on.query<{ role_id: string }>(
      "select role_id from adhira.user_roles where user_id = $1::text::uuid order by 1",
      [id],
    )
  ).map((r) => r.role_id);

export async function listUsers(on: Db, actor: Actor) {
  actor.need("users.view");
  return rows(
    on,
    `select to_jsonb(u) - 'password_hash' || jsonb_build_object(
       'roles', coalesce((select jsonb_agg(r.role_id) from adhira.user_roles r where r.user_id = u.id), '[]'),
       'sessions', (select count(*) from adhira.sessions s where s.user_id = u.id and s.expires_at > now()),
       'open_leads', (select count(*) from adhira.leads l where l.assigned_to = u.id and l.deleted_at is null and l.stage not in ('Converted','Lost')),
       'open_tasks', (select count(*) from adhira.tasks t where t.assigned_to = u.id and t.deleted_at is null and t.status = 'Open')
     ) as row from adhira.users u order by lower(u.name)`,
  );
}

async function user(on: Db, id: string) {
  const [row] = await rows(
    on,
    `select ${USER} from adhira.users u where id = $1::text::uuid for update`,
    [id],
  );
  if (!row) throw new AdminError("That user does not exist.", 404);
  return { ...row, roles: await rolesOf(on, id) } as Row & {
    roles: string[];
    status: string;
    email: string;
    name: string;
  };
}

async function setRoles(on: Db, id: string, roles: string[]) {
  const known = await on.query(
    "select id from adhira.roles where id = any($1) and archived_at is null",
    [roles],
  );
  if (known.length !== new Set(roles).size)
    throw new AdminError("One of the roles no longer exists.", 409);
  await on.query("delete from adhira.user_roles where user_id = $1::text::uuid", [id]);
  for (const r of new Set(roles))
    await on.query("insert into adhira.user_roles values ($1::text::uuid, $2)", [id, r]);
}

export async function inviteUser(on: Db, actor: Actor, input: UserInput) {
  actor.need("users.create");
  actor.need("roles.assign");
  return on.tx(async (tx) => {
    await within(tx, actor, input.roles);
    const exists = await tx.query("select 1 from adhira.users where lower(email) = $1", [
      input.email,
    ]);
    if (exists.length) throw new AdminError("Someone with that email already has an account.", 409);
    const [row] = await tx.query<{ id: string }>(
      `insert into adhira.users (name, email, phone, job_title, department, photo, notes, manager_id, created_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8::text::uuid, $9) returning id::text`,
      [
        input.name,
        input.email,
        input.phone,
        input.job_title,
        input.department,
        input.photo,
        input.notes,
        input.manager_id,
        actor.email,
      ],
    );
    await setRoles(tx, row!.id, input.roles);
    await audit(tx, actor, "created", "users", row!.id, `Invited ${input.name}`, null, {
      ...input,
    });
    return { id: row!.id, ...(await accessLink(tx, actor, row!.id, "invite")) };
  });
}

export async function updateUser(on: Db, actor: Actor, id: string, input: UserInput) {
  actor.need("users.edit");
  await on.tx(async (tx) => {
    const before = await user(tx, id);
    await within(tx, actor, before.roles);
    const changed =
      JSON.stringify([...input.roles].sort()) !== JSON.stringify([...before.roles].sort());
    if (changed) {
      actor.need("roles.assign");
      await within(tx, actor, input.roles);
      if (id === actor.id && !actor.isSuper)
        throw new AdminError("You can't change your own roles.", 403);
    }
    // Google sign-in trusts this address, so changing it hands the account to whoever owns the new one.
    const moved = input.email !== before.email.toLowerCase();
    if (moved && id !== actor.id) actor.need("users.resetPassword");
    if (input.manager_id === id) throw new AdminError("A person can't be their own manager.");
    const taken = await tx.query(
      "select 1 from adhira.users where lower(email) = $1 and id <> $2::text::uuid",
      [input.email, id],
    );
    if (taken.length) throw new AdminError("Someone with that email already has an account.", 409);
    await tx.query(
      `update adhira.users set name=$2, email=$3, phone=$4, job_title=$5, department=$6, photo=$7, notes=$8, manager_id=$9::text::uuid,
       updated_at=now(), updated_by=$10, version=version+1 where id=$1::text::uuid`,
      [
        id,
        input.name,
        input.email,
        input.phone,
        input.job_title,
        input.department,
        input.photo,
        input.notes,
        input.manager_id,
        actor.email,
      ],
    );
    if (changed) await setRoles(tx, id, input.roles);
    if (moved && id !== actor.id) {
      await tx.query("delete from adhira.sessions where user_id = $1::text::uuid", [id]);
      await tx.query(
        "update adhira.access_links set used_at = now() where user_id = $1::text::uuid and used_at is null",
        [id],
      );
    }
    await keepOneOwner(tx);
    const d = difference(before, { ...before, ...input });
    await audit(
      tx,
      actor,
      changed ? "roles changed" : "edited",
      "users",
      id,
      `Edited ${input.name}`,
      d.before,
      d.after,
    );
  });
}

export const USER_STATUS = ["active", "suspended", "deactivated"] as const;
export async function setUserStatus(
  on: Db,
  actor: Actor,
  id: string,
  status: (typeof USER_STATUS)[number],
) {
  actor.need("users.suspend");
  if (id === actor.id)
    throw new AdminError("You can't change the status of your own account.", 409);
  await on.tx(async (tx) => {
    const before = await user(tx, id);
    await within(tx, actor, before.roles);
    const [has] = await tx.query<{ ok: boolean }>(
      "select password_hash is not null as ok from adhira.users where id = $1::text::uuid",
      [id],
    );
    const next = status === "active" && !has?.ok ? "invited" : status;
    await tx.query(
      "update adhira.users set status = $2, updated_at = now(), updated_by = $3 where id = $1::text::uuid",
      [id, next, actor.email],
    );
    if (status !== "active")
      await tx.query("delete from adhira.sessions where user_id = $1::text::uuid", [id]);
    await keepOneOwner(tx);
    await audit(
      tx,
      actor,
      next,
      "users",
      id,
      `${before.name} is now ${next}`,
      { status: before.status },
      { status: next },
    );
  });
}

export async function endSessions(on: Db, actor: Actor, id: string) {
  if (id !== actor.id) {
    actor.need("users.suspend", "security.edit");
    await within(on, actor, await rolesOf(on, id));
  }
  await on.query("delete from adhira.sessions where user_id = $1::text::uuid and id <> $2", [
    id,
    actor.sessionId,
  ]);
  await audit(on, actor, "signed out", "users", id, "Ended other sessions");
}

export async function resetLink(on: Db, actor: Actor, id: string) {
  actor.need("users.resetPassword");
  return on.tx(async (tx) => {
    const u = await user(tx, id);
    await within(tx, actor, u.roles);
    if (u.status !== "active" && u.status !== "invited")
      throw new AdminError("Activate the account first.", 409);
    await audit(tx, actor, "password link", "users", id, `Created a sign-in link for ${u.name}`);
    return accessLink(tx, actor, id, u.status === "invited" ? "invite" : "reset");
  });
}

export const roleInput = z.strictObject({
  name: text(60).min(2, "Enter a name for the role."),
  description: text(300),
  permissions: z
    .array(z.string().refine(isPermission, "That permission does not exist."))
    .max(ALL_PERMISSIONS.length),
});

export async function listRoles(on: Db, actor: Actor) {
  actor.need("roles.view", "users.view");
  return rows(
    on,
    `select to_jsonb(r) || jsonb_build_object(
       'permissions', coalesce((select jsonb_agg(p.permission order by p.permission) from adhira.role_permissions p where p.role_id = r.id), '[]'),
       'users', coalesce((select jsonb_agg(jsonb_build_object('id', u.id, 'name', u.name) order by u.name) from adhira.user_roles ur join adhira.users u on u.id = ur.user_id where ur.role_id = r.id), '[]')
     ) as row from adhira.roles r order by r.system desc, r.created_at, r.name`,
  );
}

async function role(on: Db, id: string) {
  const [row] = await rows(
    on,
    `select ${asJson("r")} from adhira.roles r where id = $1 for update`,
    [id],
  );
  if (!row) throw new AdminError("That role does not exist.", 404);
  return { ...row, permissions: (await permissionsOf(on, [id])).sort() } as Row & {
    name: string;
    system: boolean;
    archived_at: string | null;
    permissions: string[];
  };
}
const locked = (r: { system: boolean }) => {
  if (r.system)
    throw new AdminError("Built-in roles can't be changed. Duplicate it and edit the copy.", 409);
};

export async function saveRole(
  on: Db,
  actor: Actor,
  id: string | null,
  input: z.infer<typeof roleInput>,
) {
  actor.need(id ? "roles.edit" : "roles.create");
  if (!actor.isSuper && input.permissions.some((p) => !actor.can(p)))
    throw new AdminError("You can only grant rights you have yourself.", 403);
  return on.tx(async (tx) => {
    const before = id ? await role(tx, id) : null;
    if (before) {
      locked(before);
      if (!actor.isSuper && before.permissions.some((p) => !actor.can(p)))
        throw new AdminError("That role has more rights than yours, so you can't manage it.", 403);
      if (actor.roles.includes(id!) && !actor.isSuper)
        throw new AdminError("You can't change a role you hold.", 403);
    }
    const taken = await tx.query(
      "select 1 from adhira.roles where lower(name) = lower($1) and id <> $2",
      [input.name, id ?? ""],
    );
    if (taken.length) throw new AdminError("There is already a role with that name.", 409);
    const key = id ?? crypto.randomUUID();
    if (id)
      await tx.query(
        "update adhira.roles set name=$2, description=$3, updated_at=now(), updated_by=$4, version=version+1 where id=$1",
        [id, input.name, input.description, actor.email],
      );
    else
      await tx.query(
        "insert into adhira.roles (id, name, description, created_by) values ($1, $2, $3, $4)",
        [key, input.name, input.description, actor.email],
      );
    await tx.query("delete from adhira.role_permissions where role_id = $1", [key]);
    for (const p of new Set(input.permissions))
      await tx.query("insert into adhira.role_permissions values ($1, $2)", [key, p]);
    const added = input.permissions.filter((p) => !before?.permissions.includes(p));
    const removed = before?.permissions.filter((p) => !input.permissions.includes(p)) ?? [];
    await audit(
      tx,
      actor,
      id ? "permissions changed" : "created",
      "roles",
      key,
      `${id ? "Changed" : "Created"} the role ${input.name}`,
      before ? { name: before.name, removed } : null,
      { name: input.name, added },
    );
    return { id: key };
  });
}

export async function roleAction(
  on: Db,
  actor: Actor,
  id: string,
  action: "archive" | "restore" | "delete",
) {
  actor.need(action === "delete" ? "roles.delete" : "roles.archive");
  await on.tx(async (tx) => {
    const r = await role(tx, id);
    locked(r);
    if (!actor.isSuper && r.permissions.some((p) => !actor.can(p)))
      throw new AdminError("That role has more rights than yours, so you can't manage it.", 403);
    if (action === "delete") {
      const used = await tx.query("select 1 from adhira.user_roles where role_id = $1 limit 1", [
        id,
      ]);
      if (used.length)
        throw new AdminError("People still have this role. Give them another role first.", 409);
      await tx.query("delete from adhira.roles where id = $1", [id]);
    } else
      await tx.query(
        "update adhira.roles set archived_at = case when $2::boolean then now() end where id = $1",
        [id, action === "archive"],
      );
    await audit(
      tx,
      actor,
      `${action}d`,
      "roles",
      id,
      `${action === "delete" ? "Deleted" : action === "archive" ? "Archived" : "Restored"} the role ${r.name}`,
      action === "delete" ? { name: r.name, permissions: r.permissions } : null,
    );
  });
}
