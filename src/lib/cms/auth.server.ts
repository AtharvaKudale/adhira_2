import { AdminError, adminMode, env } from "@/lib/media/config.server";
import { json, type Db, type Row } from "./db.server";
import {
  checkNewPassword,
  hashPassword,
  hashToken,
  newToken,
  passwordMatches,
} from "./password.server";
import { SUPER_ADMIN } from "./permissions";

const COOKIE = "adhira_admin";
const LINK_HOURS = { invite: 72, reset: 2 } as const;

/** The signed-in person, with permissions read from the database on every request. */
export class Actor {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly roles: string[],
    private readonly permissions: ReadonlySet<string>,
    readonly ip: string,
    readonly sessionId = "",
  ) {}
  get isSuper() {
    return this.roles.includes(SUPER_ADMIN);
  }
  can(permission: string) {
    return this.permissions.has(permission);
  }
  need(...permissions: string[]) {
    if (!permissions.some((p) => this.can(p)))
      throw new AdminError("Your role does not allow that.", 403);
  }
  list() {
    return [...this.permissions].sort();
  }
}

/** Automatic work such as scheduled publishing. */
export const SYSTEM = new Actor("", "Scheduled publishing", "", [], new Set(), "");

export function cookie(request: Request, name: string) {
  const found = (request.headers.get("cookie") ?? "")
    .split(/;\s*/)
    .find((c) => c.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : null;
}

export const isHttps = (request: Request) =>
  new URL(request.url).protocol === "https:" ||
  request.headers.get("x-forwarded-proto") === "https";

export function sessionCookie(request: Request, value: string, seconds: number) {
  return `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${isHttps(request) ? "; Secure" : ""}`;
}

/** On Vercel the platform sets this header itself, so a visitor can't choose the value. */
export const ipOf = (request: Request) =>
  (
    request.headers.get("x-real-ip") ??
    request.headers.get("x-forwarded-for")?.split(",")[0] ??
    "local"
  )
    .trim()
    .slice(0, 60);

export async function limit(on: Db, key: string, max: number, minutes: number) {
  const [row] = await on.query<{ count: number }>(
    `insert into adhira.rate_limits values ($1, 1, now() + make_interval(mins => $2::int))
     on conflict (key) do update set
       count = case when rate_limits.resets_at < now() then 1 else rate_limits.count + 1 end,
       resets_at = case when rate_limits.resets_at < now() then excluded.resets_at else rate_limits.resets_at end
     returning count`,
    [key, minutes],
  );
  if ((row?.count ?? 0) > max)
    throw new AdminError("Too many attempts. Wait a few minutes and try again.", 429);
}

const SECRET = /pass|token|secret|hash|cookie/i;
/** Drops anything secret before it can reach the log. */
function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => !SECRET.test(k))
        .map(([k, v]) => [k, clean(v)]),
    );
  return value;
}

/** Only the fields that differ, so the log shows what changed. */
export function difference(before: Row | null | undefined, after: Row | null | undefined) {
  const skip = new Set(["updated_at", "updated_by", "version"]);
  const a: Row = {};
  const b: Row = {};
  for (const k of new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]))
    if (!skip.has(k) && JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k])) {
      if (before && k in before) a[k] = before[k];
      if (after && k in after) b[k] = after[k];
    }
  return { before: before ? a : null, after: after ? b : null };
}

export async function audit(
  on: Db,
  actor: Actor,
  action: string,
  resource: string,
  id: string,
  summary: string,
  before?: Row | null,
  after?: Row | null,
) {
  await on.query(
    `insert into adhira.audit_logs (actor, actor_id, action, resource, record_id, summary, before, after, ip)
     values ($1, $2::text::uuid, $3, $4, $5, $6, $7::text::jsonb, $8::text::jsonb, $9)`,
    [
      actor.email || actor.name,
      actor.id || null,
      action,
      resource,
      id,
      summary.slice(0, 300),
      json(clean(before)),
      json(clean(after)),
      actor.ip,
    ],
  );
}

async function loadActor(
  on: Db,
  userId: string,
  ip: string,
  sessionId: string,
): Promise<Actor | null> {
  const [u] = await on.query<{
    id: string;
    name: string;
    email: string;
    roles: string[];
    permissions: string[];
  }>(
    `select u.id::text, u.name, u.email,
       coalesce((select json_agg(r.id) from adhira.user_roles ur join adhira.roles r on r.id = ur.role_id
         where ur.user_id = u.id and r.archived_at is null), '[]') as roles,
       coalesce((select json_agg(distinct p.permission) from adhira.user_roles ur join adhira.roles r on r.id = ur.role_id
         join adhira.role_permissions p on p.role_id = r.id where ur.user_id = u.id and r.archived_at is null), '[]') as permissions
     from adhira.users u where u.id = $1::text::uuid and u.status = 'active'`,
    [userId],
  );
  return u
    ? new Actor(u.id, u.name, u.email, u.roles, new Set(u.permissions), ip, sessionId)
    : null;
}

export async function currentActor(on: Db, request: Request): Promise<Actor | null> {
  const token = cookie(request, COOKIE);
  if (!token) return null;
  const id = hashToken(token);
  const [s] = await on.query<{ user_id: string; stale: boolean }>(
    "select user_id::text, seen_at < now() - interval '5 minutes' as stale from adhira.sessions where id = $1 and expires_at > now()",
    [id],
  );
  if (!s) return null;
  if (s.stale) await on.query("update adhira.sessions set seen_at = now() where id = $1", [id]);
  return loadActor(on, s.user_id, ipOf(request), id);
}

export async function startSession(on: Db, request: Request, userId: string) {
  const [setting] = await on.query<{ hours: number | null }>(
    "select (live->>'sessionHours')::numeric::int as hours from adhira.documents where id = 'settings'",
  );
  const hours = Math.min(Math.max(setting?.hours ?? 12, 1), 72);
  const token = newToken();
  await on.query("delete from adhira.sessions where expires_at < now()");
  await on.query(
    "insert into adhira.sessions (id, user_id, expires_at, ip, agent) values ($1, $2::text::uuid, now() + make_interval(hours => $3::int), $4, $5)",
    [
      hashToken(token),
      userId,
      hours,
      ipOf(request),
      (request.headers.get("user-agent") ?? "").slice(0, 200),
    ],
  );
  await on.query("update adhira.users set last_login_at = now() where id = $1::text::uuid", [
    userId,
  ]);
  return sessionCookie(request, token, hours * 3600);
}

export async function login(on: Db, request: Request, emailInput: string, password: string) {
  const email = emailInput.trim().toLowerCase();
  const ip = ipOf(request);
  // Per address and per account, so neither one computer nor many can keep guessing.
  await limit(on, `login-ip:${ip}`, 10, 15);
  await limit(on, `login-user:${email.slice(0, 200)}`, 20, 60);
  const [u] = await on.query<{ id: string; password_hash: string | null; status: string }>(
    "select id::text, password_hash, status from adhira.users where lower(email) = $1",
    [email],
  );
  const right = await passwordMatches(password, u?.password_hash ?? null);
  const guest = new Actor(u?.id ?? "", email.slice(0, 200), "", [], new Set(), ip);
  if (!u || !right || u.status !== "active") {
    await audit(on, guest, "sign-in failed", "users", u?.id ?? "", "Sign-in refused");
    throw new AdminError("That email or password is not right.", 401);
  }
  await on.query("delete from adhira.rate_limits where key = any($1)", [
    [`login-ip:${ip}`, `login-user:${email}`],
  ]);
  const cookieValue = await startSession(on, request, u.id);
  await audit(on, guest, "sign-in", "users", u.id, "Signed in");
  return cookieValue;
}

export async function logout(on: Db, request: Request) {
  const token = cookie(request, COOKIE);
  if (token) await on.query("delete from adhira.sessions where id = $1", [hashToken(token)]);
}

/** A one-time link for setting a password. Only its fingerprint is stored. */
export async function accessLink(
  on: Db,
  actor: { email: string; name: string },
  userId: string,
  kind: "invite" | "reset",
) {
  const token = newToken();
  await on.query(
    "update adhira.access_links set used_at = now() where user_id = $1::text::uuid and used_at is null",
    [userId],
  );
  await on.query(
    "insert into adhira.access_links (token_hash, user_id, kind, created_by, expires_at) values ($1, $2::text::uuid, $3, $4, now() + make_interval(hours => $5::int))",
    [hashToken(token), userId, kind, actor.email || actor.name, LINK_HOURS[kind]],
  );
  return { path: `/admin?welcome=${token}`, hours: LINK_HOURS[kind] };
}

export async function linkOwner(on: Db, token: string) {
  const [row] = await on.query<{
    user_id: string;
    kind: "invite" | "reset";
    name: string;
    email: string;
    status: string;
  }>(
    `select l.user_id::text, l.kind, u.name, u.email, u.status from adhira.access_links l join adhira.users u on u.id = l.user_id
     where l.token_hash = $1 and l.used_at is null and l.expires_at > now() and u.status in ('invited','active')`,
    [hashToken(token)],
  );
  if (!row)
    throw new AdminError(
      "This link has expired or was already used. Ask an administrator for a new one.",
      410,
    );
  return row;
}

export async function useLink(on: Db, request: Request, token: string, password: string) {
  await limit(on, `link:${ipOf(request)}`, 20, 15);
  const owner = await linkOwner(on, token);
  checkNewPassword(password, owner.email);
  const hash = await hashPassword(password);
  return on.tx(async (tx) => {
    const used = await tx.query(
      "update adhira.access_links set used_at = now() where token_hash = $1 and used_at is null returning user_id",
      [hashToken(token)],
    );
    if (used.length === 0) throw new AdminError("This link was already used.", 410);
    await tx.query(
      "update adhira.users set password_hash = $2, status = 'active', updated_at = now() where id = $1::text::uuid",
      [owner.user_id, hash],
    );
    await tx.query("delete from adhira.sessions where user_id = $1::text::uuid", [owner.user_id]);
    await audit(
      tx,
      new Actor(owner.user_id, owner.name, owner.email, [], new Set(), ipOf(request)),
      "password set",
      "users",
      owner.user_id,
      owner.kind === "invite" ? "Accepted the invitation" : "Reset the password",
    );
    return startSession(tx, request, owner.user_id);
  });
}

export async function changePassword(on: Db, actor: Actor, current: string, next: string) {
  await limit(on, `change:${actor.id}`, 10, 15);
  const [u] = await on.query<{ password_hash: string | null }>(
    "select password_hash from adhira.users where id = $1::text::uuid",
    [actor.id],
  );
  if (!(await passwordMatches(current, u?.password_hash ?? null)))
    throw new AdminError("Your current password is not right.", 403);
  checkNewPassword(next, actor.email);
  await on.query("update adhira.users set password_hash = $2 where id = $1::text::uuid", [
    actor.id,
    await hashPassword(next),
  ]);
  await on.query("delete from adhira.sessions where user_id = $1::text::uuid and id <> $2", [
    actor.id,
    actor.sessionId,
  ]);
  await audit(on, actor, "password changed", "users", actor.id, "Changed their own password");
}

export function sampleLogin() {
  const email = env("ADMIN_LOCAL_EMAIL");
  const password = env("ADMIN_LOCAL_PASSWORD");
  return adminMode() === "local" && email && password ? { email, password } : null;
}
