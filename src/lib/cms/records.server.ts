import { AdminError } from "@/lib/media/config.server";
import { audit, difference, type Actor } from "./auth.server";
import { asJson, json, rows, type Db, type Row } from "./db.server";
import { emptyValues, patchSchema, type Field, type Values } from "./fields";
import { notify } from "./notify.server";
import { RECORDS, STAGES, type ResourceDef } from "./resources";
import { toCsv } from "./csv";

export const def = (key: string): ResourceDef => {
  const d = Object.hasOwn(RECORDS, key) ? RECORDS[key] : undefined;
  if (!d) throw new AdminError("Not found.", 404);
  return d;
};
const masterKind = (d: ResourceDef) => (d.table === "master_items" ? d.key.split(":")[1]! : null);

/** Only people with viewAll see records that belong to others. This is part of every query. */
function scope(d: ResourceDef, actor: Actor, params: unknown[]): string {
  const parts: string[] = [];
  const kind = masterKind(d);
  if (kind) parts.push(`t.kind = $${params.push(kind)}`);
  if (d.owner && !actor.can(`${d.perm}.viewAll`))
    parts.push(`t.${d.owner} = $${params.push(actor.id)}::text::uuid`);
  return parts.map((p) => ` and ${p}`).join("");
}

const CAST: Partial<Record<Field["kind"], string>> = {
  number: "::numeric",
  bool: "::boolean",
  date: "::text::date",
  datetime: "::text::timestamptz",
  tags: "::text::jsonb",
};
const UUID_REFS = new Set(["users", "leads", "customers", "deals"]);
const castOf = (f: Field) =>
  f.kind === "ref" && UUID_REFS.has(f.from ?? "") ? "::text::uuid" : (CAST[f.kind] ?? "");
const special = (d: ResourceDef, key: string) =>
  d.key === "redirects" && key === "kind" ? "::text::int" : null;

export type Query = {
  q?: string;
  filters?: Record<string, string>;
  sort?: string;
  dir?: string;
  page?: number;
  size?: number;
  show?: "active" | "archived" | "trash";
  ids?: string[];
};

export async function list(on: Db, actor: Actor, key: string, query: Query) {
  const d = def(key);
  actor.need(`${d.perm}.view`);
  const params: unknown[] = [];
  let where =
    query.show === "trash"
      ? "t.deleted_at is not null"
      : `t.deleted_at is null and t.archived_at is ${query.show === "archived" ? "not " : ""}null`;
  where += scope(d, actor, params);
  if (query.q?.trim() && d.search.length) {
    const n = params.push(`%${query.q.trim().replace(/[\\%_]/g, "\\$&")}%`);
    where += ` and (${d.search.map((c) => `t.${c}::text ilike $${n}`).join(" or ")})`;
  }
  for (const [k, v] of Object.entries(query.filters ?? {})) {
    if (!v || !d.filters.some((f) => f.key === k)) continue;
    where += v === "none" ? ` and t.${k} is null` : ` and t.${k}::text = $${params.push(v)}`;
  }
  if (query.ids) where += ` and t.id::text = any($${params.push(query.ids)})`;
  const sortable = new Set([
    "created_at",
    "updated_at",
    ...d.columns.filter((c) => c.key !== "used").map((c) => c.key),
  ]);
  const sort = query.sort && sortable.has(query.sort) ? query.sort : d.sort[0];
  const dir =
    query.sort && sortable.has(query.sort) ? (query.dir === "asc" ? "asc" : "desc") : d.sort[1];
  const size = Math.min(Math.max(query.size ?? 25, 1), 5000);
  const page = Math.max(query.page ?? 1, 1);
  const extra =
    d.table === "master_items"
      ? " || jsonb_build_object('used', (select count(*) from adhira.property_items p where p.item_id = t.id))"
      : d.key === "leads"
        ? " - 'request_key'"
        : "";
  const [count] = await on.query<{ n: number }>(
    `select count(*)::int as n from adhira.${d.table} t where ${where}`,
    params,
  );
  const items = await rows(
    on,
    `select ${asJson("t", extra)} from adhira.${d.table} t where ${where} order by t.${sort} ${dir} nulls last, t.id limit ${size} offset ${(page - 1) * size}`,
    params,
  );
  return { items, total: count?.n ?? 0, page, size, names: await namesFor(on, d, items) };
}

const NAME_SQL: Record<string, string> = {
  users: "select id::text, name from adhira.users",
  leads: "select id::text, name from adhira.leads",
  customers: "select id::text, name from adhira.customers",
  deals: "select id::text, title as name from adhira.deals",
  properties: "select id, name from adhira.properties",
  master: "select id, name from adhira.master_items",
};

/** Names of everything the rows point at, so tables show people instead of ids. */
export async function namesFor(on: Db, d: Pick<ResourceDef, "fields">, items: Row[]) {
  const out: Record<string, string> = {};
  const wanted = new Map<string, Set<string>>();
  for (const f of d.fields)
    if (f.kind === "ref" && f.from) {
      const source = f.from.split(":")[0]!;
      const set = wanted.get(source) ?? new Set();
      for (const r of items) if (typeof r[f.key] === "string") set.add(r[f.key] as string);
      wanted.set(source, set);
    }
  for (const [source, ids] of wanted)
    if (ids.size)
      for (const r of await on.query<{ id: string; name: string }>(
        `select * from (${NAME_SQL[source]}) n where id = any($1)`,
        [[...ids]],
      ))
        out[r.id] = r.name;
  return out;
}

/** Choices for a form field. People see names only of records they may open. */
export async function options(on: Db, actor: Actor, from: string, q = "") {
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  if (from.startsWith("master:"))
    return on.query(
      "select id, name, active from adhira.master_items where kind = $1 and deleted_at is null and archived_at is null order by position, name",
      [from.slice(7)],
    );
  if (from === "users")
    return on.query(
      "select id::text, name, true as active from adhira.users where status = 'active' order by name",
    );
  if (from === "properties") {
    actor.need("properties.view");
    return on.query(
      "select id, name, status not in ('archived','trashed') as active from adhira.properties where status <> 'trashed' order by position, name",
    );
  }
  const d = def(from);
  actor.need(`${d.perm}.view`);
  const params: unknown[] = [like];
  const own = scope(d, actor, params);
  return on.query(
    `select t.id::text, t.${d.name}::text as name, true as active from adhira.${d.table} t
     where t.deleted_at is null and (t.${d.name}::text ilike $1 ${"phone" in emptyValues(d.fields) ? "or t.phone ilike $1" : ""})${own} order by t.created_at desc limit 200`,
    params,
  );
}

export async function find(
  on: Db,
  actor: Actor,
  key: string,
  id: string,
  lock = false,
): Promise<Row> {
  const d = def(key);
  const params: unknown[] = [id];
  const own = scope(d, actor, params);
  const [row] = await rows(
    on,
    `select ${asJson("t")} from adhira.${d.table} t where t.id::text = $1${own}${lock ? " for update" : ""}`,
    params,
  );
  // The same answer whether it does not exist or belongs to someone else.
  if (!row) throw new AdminError(`That ${d.one} does not exist.`, 404);
  return row;
}

export async function open(on: Db, actor: Actor, key: string, id: string) {
  actor.need(`${def(key).perm}.view`);
  return find(on, actor, key, id);
}

/** Rules that need more than one field. */
async function rules(
  tx: Db,
  actor: Actor,
  d: ResourceDef,
  before: Row | null,
  values: Values,
  force: boolean,
) {
  const next = { ...before, ...values };
  const changed = (k: string) =>
    k in values && JSON.stringify(values[k]) !== JSON.stringify(before?.[k] ?? null);
  // Links are only followed to records this person may open.
  for (const f of d.fields)
    if (
      f.kind === "ref" &&
      changed(f.key) &&
      values[f.key] &&
      ["leads", "customers", "deals"].includes(f.from ?? "")
    ) {
      actor.need(`${def(f.from!).perm}.view`);
      await find(tx, actor, f.from!, values[f.key] as string);
    }
  if (d.owner && changed(d.owner) && d.perm !== "commissions") {
    const self = values[d.owner] === actor.id && !before?.[d.owner];
    if (!self && !(values[d.owner] === null && !before)) actor.need(`${d.perm}.assign`);
  }
  switch (d.key) {
    case "leads":
      if (!next["phone"] && !next["email"])
        throw new AdminError("Enter a phone number or an email.");
      if (next["stage"] === "Lost" && !next["lost_reason"])
        throw new AdminError("Reason it was lost: please fill this in.");
      break;
    case "customers":
      if (!next["phone"] && !next["email"])
        throw new AdminError("Enter a phone number or an email.");
      break;
    case "tasks":
      if (next["status"] === "Completed" && changed("status") && !next["outcome"])
        throw new AdminError("Outcome: write what happened before completing it.");
      break;
    case "visits": {
      if (!next["lead_id"] && !next["customer_id"])
        throw new AdminError("Choose a lead or a customer.");
      const moved =
        !before ||
        changed("starts_at") ||
        changed("minutes") ||
        changed("assigned_to") ||
        changed("status");
      if (
        moved &&
        !force &&
        next["assigned_to"] &&
        ["Scheduled", "Confirmed"].includes(next["status"] as string)
      ) {
        // One visit at a time per agent, even when two people save together.
        await tx.query("select pg_advisory_xact_lock(hashtext($1))", [
          `visits:${String(next["assigned_to"])}`,
        ]);
        const [clash] = await tx.query<{ at: string }>(
          `select to_char(starts_at at time zone 'Asia/Kolkata', 'DD Mon HH24:MI') as at from adhira.visits
           where assigned_to = $1::text::uuid and deleted_at is null and status in ('Scheduled','Confirmed') and id::text <> $2
             and starts_at < $3::text::timestamptz + make_interval(mins => $4::int) and starts_at + make_interval(mins => minutes) > $3::text::timestamptz limit 1`,
          [
            next["assigned_to"],
            (before?.["id"] as string) ?? "",
            next["starts_at"],
            next["minutes"],
          ],
        );
        if (clash)
          throw new AdminError(
            `This agent already has a visit at ${clash.at}. Change the time or the agent, or save it anyway.`,
            422,
          );
      }
      break;
    }
    case "deals":
      if (next["stage"] === "Cancelled" && !next["cancel_reason"])
        throw new AdminError("Cancellation reason: please fill this in.");
      if (["Booked", "Agreement", "Completed"].includes(next["stage"] as string) && !next["value"])
        throw new AdminError("Agreed value: please fill this in before booking.");
      // Agreement counts as booked, so only a deal that is already booked may move there freely.
      if (
        changed("stage") &&
        (["Booked", "Completed", "Cancelled"].includes(next["stage"] as string) ||
          (next["stage"] === "Agreement" && before?.["stage"] !== "Booked"))
      )
        actor.need("deals.approve");
      break;
    case "commissions": {
      if (!next["user_id"] && !next["payee"])
        throw new AdminError("Choose a team member or name an outside broker.");
      if (changed("status") && (before || next["status"] !== "Pending"))
        actor.need("commissions.approve");
      const settled = before && ["Approved", "Paid"].includes(before["status"] as string);
      if (
        settled &&
        (["deal_id", "user_id", "payee", "basis", "rate"].some(changed) ||
          (values["fixed"] != null && Number(values["fixed"]) !== Number(before["amount"])))
      )
        throw new AdminError(
          "An approved commission can't be changed. Set it back to pending first.",
          409,
        );
      if (next["status"] === "Paid" && !next["paid_on"])
        throw new AdminError("Paid on: please fill this in.");
      // What was approved is what gets paid, even if the deal's value changes later.
      if (settled) break;
      if (next["basis"] === "Percent") {
        const [deal] = await tx.query<{ value: number | null }>(
          "select value::float8 as value from adhira.deals where id = $1::text::uuid",
          [next["deal_id"]],
        );
        if (!next["rate"]) throw new AdminError("Percent of the deal value: please fill this in.");
        if (deal?.value == null)
          throw new AdminError(
            "The deal has no agreed value yet, so a percentage can't be worked out.",
          );
        values["amount"] = Math.round(deal.value * Number(next["rate"])) / 100;
      } else if (values["fixed"] != null) values["amount"] = values["fixed"];
      else if (!before) throw new AdminError("Fixed amount: please fill this in.");
      break;
    }
    case "redirects": {
      const source = String(next["source"]).replace(/\/+$/, "") || "/";
      const target = String(next["target"]);
      if (!/^\/[^/\\\s]\S*$/.test(source) || /^\/(admin|api|media|assets)\b/.test(source))
        throw new AdminError(
          "Old address: it must start with / and can't be the homepage or the admin panel.",
        );
      if (!/^\/(?!\/)\S*$/.test(target) && !/^https:\/\/[^\s/]+\.[^\s/]+/.test(target))
        throw new AdminError("New address: use a page such as / or a full https:// address.");
      values["source"] = source;
      // Follow the chain this entry would create.
      const others = await tx.query<{ source: string; target: string }>(
        "select source, target from adhira.redirects where deleted_at is null and active and id::text <> $1",
        [(before?.["id"] as string) ?? ""],
      );
      const map = new Map(others.map((r) => [r.source, r.target]));
      if (next["active"]) map.set(source, target);
      const seen = new Set<string>();
      for (let at: string | undefined = source; at !== undefined; at = map.get(at)) {
        if (seen.has(at)) throw new AdminError("This would send visitors round in a circle.", 409);
        seen.add(at);
      }
      break;
    }
  }
}

/** Things that follow from a change. */
async function after(tx: Db, actor: Actor, d: ResourceDef, before: Row | null, row: Row) {
  const id = row["id"] as string;
  const changed = (k: string) =>
    JSON.stringify(before?.[k] ?? null) !== JSON.stringify(row[k] ?? null);
  const log = (
    kind: string,
    body: string,
    lead = row["lead_id"],
    customer = row["customer_id"],
    deal: unknown = null,
  ) =>
    lead || customer || deal
      ? tx.query(
          "insert into adhira.activities (lead_id, customer_id, deal_id, kind, body, by) values ($1::text::uuid, $2::text::uuid, $3::text::uuid, $4, $5, $6)",
          [lead ?? null, customer ?? null, deal, kind, body, actor.name],
        )
      : Promise.resolve([]);
  const nameOf = async (user: unknown) =>
    user
      ? ((
          await tx.query<{ name: string }>(
            "select name from adhira.users where id = $1::text::uuid",
            [user],
          )
        )[0]?.name ?? "someone")
      : "nobody";
  /** Moves a lead forward, never backward. */
  const advance = async (lead: unknown, stage: (typeof STAGES)[number]) => {
    if (!lead) return;
    const order = STAGES.indexOf(stage);
    const [l] = await tx.query<{ stage: (typeof STAGES)[number] }>(
      "select stage from adhira.leads where id = $1::text::uuid for update",
      [lead],
    );
    if (
      !l ||
      ["Lost", "Converted"].includes(l.stage) ||
      (l.stage !== "On Hold" && STAGES.indexOf(l.stage) >= order)
    )
      return;
    await tx.query(
      "update adhira.leads set stage = $2, stage_at = now(), updated_at = now(), version = version + 1 where id = $1::text::uuid",
      [lead, stage],
    );
    await log("stage", `${l.stage} to ${stage}`, lead, null);
  };
  if (d.key === "leads") {
    if (!before) await log("created", `Added from ${String(row["source"])}`, id, null);
    else if (changed("stage")) {
      await tx.query("update adhira.leads set stage_at = now() where id = $1::text::uuid", [id]);
      await log(
        "stage",
        `${String(before["stage"])} to ${String(row["stage"])}${row["stage"] === "Lost" ? `: ${String(row["lost_reason"])}` : ""}`,
        id,
        null,
      );
    }
    if (changed("assigned_to") && (before || row["assigned_to"]))
      await log("assigned", `Assigned to ${await nameOf(row["assigned_to"])}`, id, null);
  }
  if (d.owner && changed(d.owner) && row[d.owner] && row[d.owner] !== actor.id)
    await notify(tx, row[d.owner] as string, {
      kind: d.key,
      title: `A ${d.one} was assigned to you`,
      body: String(d.key === "visits" ? "" : (row[d.name] ?? "")),
      link: `${d.key}:${id}`,
    });
  if (d.key === "tasks") {
    if (changed("status") && row["status"] === "Completed") {
      await tx.query("update adhira.tasks set completed_at = now() where id = $1::text::uuid", [
        id,
      ]);
      await log("task", `Completed: ${String(row["title"])}. ${String(row["outcome"])}`);
    } else if (!before) await log("task", `Planned: ${String(row["title"])}`);
    if (before && changed("due_at"))
      await tx.query("update adhira.tasks set reminded_at = null where id = $1::text::uuid", [id]);
  }
  if (d.key === "visits") {
    if (!before) await log("visit", "Site visit scheduled");
    else if (changed("status"))
      await log(
        "visit",
        `Site visit: ${String(row["status"])}. ${String(row["feedback"] ?? "")}`.trim(),
      );
    else if (changed("starts_at")) await log("visit", "Site visit rescheduled");
    if (before && changed("starts_at"))
      await tx.query("update adhira.visits set reminded_at = null where id = $1::text::uuid", [id]);
    await advance(
      row["lead_id"],
      row["status"] === "Completed" ? "Site Visit Completed" : "Site Visit Scheduled",
    );
    if (row["next_follow_up"] && changed("next_follow_up"))
      await tx.query(
        "insert into adhira.tasks (title, kind, due_at, lead_id, customer_id, property_id, assigned_to, created_by) values ('Follow up after the site visit', 'Follow-up', $1::text::timestamptz, $2::text::uuid, $3::text::uuid, $4, $5::text::uuid, $6)",
        [
          row["next_follow_up"],
          row["lead_id"],
          row["customer_id"],
          row["property_id"],
          row["assigned_to"],
          actor.email,
        ],
      );
  }
  if (d.key === "deals") {
    if (!before || changed("stage"))
      await log(
        "deal",
        `${String(row["title"])}: ${String(row["stage"])}`,
        row["lead_id"],
        row["customer_id"],
        id,
      );
    if (changed("stage")) {
      await tx.query(
        "update adhira.deals set closed_at = case when stage in ('Completed','Cancelled') then now() end where id = $1::text::uuid",
        [id],
      );
      const to = {
        Negotiation: "Negotiation",
        "Booking Pending": "Booking Pending",
        Booked: "Booked",
        Agreement: "Booked",
        Completed: "Converted",
      }[row["stage"] as string];
      if (to) await advance(row["lead_id"], to as (typeof STAGES)[number]);
    }
  }
}

function dbError(error: unknown): never {
  const e = error as { code?: string; constraint?: string; constraint_name?: string };
  const name = e.constraint ?? e.constraint_name ?? "";
  if (e.code === "23505")
    throw new AdminError(
      name === "deals_unit"
        ? "That unit is already booked in another deal."
        : "There is already one with that name or address.",
      409,
    );
  if (e.code === "23503")
    throw new AdminError(
      "It is still used by other records, or something it refers to no longer exists.",
      409,
    );
  if (e.code === "23514" || e.code === "22P02")
    throw new AdminError("One of the values is not allowed.");
  throw error;
}

export async function save(
  on: Db,
  actor: Actor,
  key: string,
  id: string | null,
  input: unknown,
  version?: number,
  force = false,
): Promise<Row> {
  const d = def(key);
  actor.need(`${d.perm}.${id ? "edit" : "create"}`);
  const parsed = patchSchema(d.fields).safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new AdminError(
      issue?.code === "unrecognized_keys"
        ? "The form has fields this server does not know. Reload the page."
        : (issue?.message ?? "Some details are not valid."),
    );
  }
  const values = parsed.data as Values;
  if (!id)
    for (const f of d.fields)
      if (f.required && !(f.key in values))
        throw new AdminError(`${f.label}: please fill this in.`);
  try {
    return await on.tx(async (tx) => {
      const before = id ? await find(tx, actor, key, id, true) : null;
      if (before && version !== undefined && before["version"] !== version)
        throw new AdminError(
          "Someone else changed this while you were editing. Reload to see their version, then make your change again.",
          409,
        );
      if (before?.["deleted_at"]) throw new AdminError("Restore it before editing.", 409);
      if (!id && d.owner && d.perm !== "commissions" && !values[d.owner])
        values[d.owner] = actor.can(`${d.perm}.viewAll`) ? null : actor.id;
      await rules(tx, actor, d, before, values, force);
      const cols = Object.keys(values).filter((k) => k !== "fixed");
      if (!cols.length) return before ?? {};
      const fields = new Map(d.fields.map((f) => [f.key, f]));
      const place = (k: string, n: number) =>
        `$${n}${special(d, k) ?? (k === "amount" ? "::numeric" : castOf(fields.get(k)!))}`;
      const params = cols.map((k) =>
        fields.get(k)?.kind === "tags"
          ? json(values[k])
          : fields.get(k)?.kind === "date" || fields.get(k)?.kind === "datetime"
            ? values[k] || null
            : values[k],
      );
      const kind = masterKind(d);
      const newId = kind ? `${kind}-${crypto.randomUUID().slice(0, 12)}` : null;
      const [done] = id
        ? await tx.query<{ id: string }>(
            `update adhira.${d.table} set ${cols.map((k, i) => `${k} = ${place(k, i + 2)}`).join(", ")}, version = version + 1, updated_at = now(), updated_by = $${cols.length + 2} where id::text = $1 returning id::text`,
            [id, ...params, actor.email],
          )
        : await tx.query<{ id: string }>(
            `insert into adhira.${d.table} (${[...cols, "created_by", ...(kind ? ["id", "kind", "position"] : [])].join(", ")})
             values (${[...cols.map((k, i) => place(k, i + 1)), `$${cols.length + 1}`, ...(kind ? [`$${cols.length + 2}`, `$${cols.length + 3}`, `(select coalesce(max(position), 0) + 1 from adhira.master_items where kind = $${cols.length + 3})`] : [])].join(", ")}) returning id::text`,
            [...params, actor.email, ...(kind ? [newId, kind] : [])],
          );
      const [row] = await rows(
        tx,
        `select ${asJson("t")} from adhira.${d.table} t where id::text = $1`,
        [done!.id],
      );
      await after(tx, actor, d, before, row!);
      const diff = difference(before, row);
      const reassigned = before && d.owner && before[d.owner] !== row![d.owner];
      await audit(
        tx,
        actor,
        id ? (reassigned ? "assigned" : "edited") : "created",
        d.key,
        done!.id,
        `${id ? "Edited" : "Created"} ${d.one} ${String(row![d.name] ?? "")}`,
        before ? diff.before : null,
        diff.after,
      );
      const [final] = await rows(
        tx,
        `select ${asJson("t")} from adhira.${d.table} t where id::text = $1`,
        [done!.id],
      );
      return final!;
    });
  } catch (error) {
    if (error instanceof AdminError) throw error;
    return dbError(error);
  }
}

export const RECORD_ACTIONS = ["archive", "restore", "trash", "untrash", "purge"] as const;
export async function act(
  on: Db,
  actor: Actor,
  key: string,
  id: string,
  action: (typeof RECORD_ACTIONS)[number],
  confirm = "",
) {
  const d = def(key);
  actor.need(
    `${d.perm}.${action === "archive" || action === "restore" ? "archive" : action === "purge" ? (d.table === "master_items" || d.key === "redirects" ? "delete" : "purge") : "delete"}`,
  );
  try {
    await on.tx(async (tx) => {
      const row = await find(tx, actor, key, id, true);
      if (action === "trash" && d.table === "master_items") {
        const used = await tx.query(
          "select 1 from adhira.property_items where item_id = $1 union all select 1 from adhira.leads where type_id = $1 or bhk_id = $1 union all select 1 from adhira.customers where type_id = $1 or bhk_id = $1 limit 1",
          [id],
        );
        if (used.length)
          throw new AdminError(
            "Properties or customers still use this. Change them first, or archive it so it can't be chosen again.",
            409,
          );
      }
      if (action === "purge") {
        if (!row["deleted_at"]) throw new AdminError("Move it to the trash first.", 409);
        if (confirm !== "DELETE") throw new AdminError("Type DELETE to confirm.");
        await tx.query(`delete from adhira.${d.table} where id::text = $1`, [id]);
      } else {
        const column = action === "archive" || action === "restore" ? "archived_at" : "deleted_at";
        await tx.query(
          `update adhira.${d.table} set ${column} = ${action === "archive" || action === "trash" ? "now()" : "null"}, version = version + 1, updated_at = now(), updated_by = $2 where id::text = $1`,
          [id, actor.email],
        );
      }
      const word = {
        archive: "archived",
        restore: "restored",
        trash: "moved to trash",
        untrash: "restored from trash",
        purge: "deleted forever",
      }[action];
      await audit(tx, actor, word, d.key, id, `${String(row[d.name] ?? d.one)} was ${word}`);
    });
  } catch (error) {
    if (error instanceof AdminError) throw error;
    dbError(error);
  }
}

export async function reorderList(on: Db, actor: Actor, key: string, ids: string[]) {
  const d = def(key);
  const kind = masterKind(d);
  if (!kind) throw new AdminError("This list has no order.", 404);
  actor.need(`${d.perm}.edit`);
  await on.tx(async (tx) => {
    for (const [i, id] of ids.entries())
      await tx.query("update adhira.master_items set position = $3 where id = $1 and kind = $2", [
        id,
        kind,
        i,
      ]);
  });
}

/** Writes the rows a person may see to a spreadsheet file, and logs that it happened. */
export async function exportCsv(on: Db, actor: Actor, key: string, query: Query) {
  const d = def(key);
  actor.need(`${d.perm}.export`);
  const { items, names } = await list(on, actor, key, { ...query, page: 1, size: 5000 });
  const cols = [
    ...d.fields.filter((f) => f.key !== "fixed").map((f) => [f.key, f.label] as const),
    ["created_at", "Added"] as const,
  ];
  await audit(
    on,
    actor,
    "exported",
    d.key,
    "",
    `Exported ${items.length} ${d.title.toLowerCase()}`,
  );
  return toCsv(
    cols.map(([, l]) => l),
    items.map((r) =>
      cols.map(([k]) => {
        const v = r[k];
        return Array.isArray(v) ? v.join(", ") : typeof v === "string" && names[v] ? names[v] : v;
      }),
    ),
  );
}
