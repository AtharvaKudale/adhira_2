import { AdminError } from "@/lib/media/config.server";
import { audit, type Actor } from "./auth.server";
import type { Docs } from "./documents";
import { masterRefs, priceLabel, type PropertyData } from "./catalog";
import { asJson, json, rows, type Db, type Row } from "./db.server";
import { act, def, find, namesFor, save } from "./records.server";
import { RECORDS } from "./resources";

type Party = "leads" | "customers";
const column = (p: Party) => (p === "leads" ? "lead_id" : "customer_id");

/** Stages the owner switched off in Website settings. */
async function hiddenStages(on: Db) {
  const [s] = await on.query<{ live: Partial<Docs["settings"]> | null }>(
    "select live from adhira.documents where id = 'settings'",
  );
  return s?.live?.hiddenStages ?? [];
}

/** Everything about one person, limited to the modules this member of staff may open. */
export async function profile(on: Db, actor: Actor, party: Party, id: string) {
  actor.need(`${party}.view`);
  const record = await find(on, actor, party, id);
  const col = column(party);
  const also =
    party === "customers"
      ? " or t.lead_id in (select id from adhira.leads where customer_id = $1::text::uuid)"
      : "";
  const part = async (key: "tasks" | "visits" | "deals" | "leads", where: string) => {
    if (!actor.can(`${key}.view`)) return { items: [] as Row[], names: {} };
    const own = actor.can(`${key}.viewAll`) ? "" : ` and t.assigned_to = '${actor.id}'::uuid`;
    const items = await rows(
      on,
      `select ${asJson("t", key === "leads" ? " - 'request_key'" : "")} from adhira.${key} t where t.deleted_at is null and (${where})${own} order by t.created_at desc limit 100`,
      [id],
    );
    return { items, names: await namesFor(on, def(key), items) };
  };
  const who = `t.${col} = $1::text::uuid${also}`;
  const [activities, tasks, visits, deals, leads, shortlist, duplicates] = await Promise.all([
    rows(
      on,
      `select ${asJson("t")} from adhira.activities t where ${who} order by at desc limit 200`,
      [id],
    ),
    part("tasks", who),
    part("visits", who),
    part("deals", who),
    party === "customers"
      ? part("leads", "t.customer_id = $1::text::uuid")
      : Promise.resolve({ items: [], names: {} }),
    rows(
      on,
      `select ${asJson("t", " || jsonb_build_object('name', p.name, 'slug', p.live->>'slug', 'public', p.status = 'published' and p.visible)")} from adhira.shortlists t join adhira.properties p on p.id = t.property_id where ${who} order by t.at desc`,
      [id],
    ),
    party === "leads" ? findDuplicates(on, actor, record) : Promise.resolve([]),
  ]);
  return {
    record,
    names: await namesFor(on, def(party), [record]),
    activities,
    tasks,
    visits,
    deals,
    leads,
    shortlist,
    duplicates,
    hiddenStages: party === "leads" ? await hiddenStages(on) : [],
  };
}

const findDuplicates = (on: Db, actor: Actor, lead: Row) =>
  !actor.can("leads.viewAll")
    ? Promise.resolve([])
    : rows(
        on,
        `select jsonb_build_object('id', t.id, 'name', t.name, 'phone', t.phone, 'email', t.email, 'stage', t.stage, 'created_at', t.created_at) as row
         from adhira.leads t where t.deleted_at is null and t.id::text <> $1 and (
           (length($2) >= 10 and right(regexp_replace(t.phone, '\\D', '', 'g'), 10) = right($2, 10)) or ($3 <> '' and lower(t.email) = lower($3)))
         order by t.created_at limit 20`,
        [lead["id"], String(lead["phone"] ?? "").replace(/\D/g, ""), lead["email"]],
      );

export const NOTE_KINDS = ["note", "call", "whatsapp", "email", "meeting"] as const;
export async function addActivity(
  on: Db,
  actor: Actor,
  party: Party,
  id: string,
  kind: (typeof NOTE_KINDS)[number],
  body: string,
) {
  actor.need(`${party}.edit`);
  await find(on, actor, party, id);
  await on.query(
    `insert into adhira.activities (${column(party)}, kind, body, by) values ($1::text::uuid, $2, $3, $4)`,
    [id, kind, body, actor.name],
  );
  await on.query(`update adhira.${party} set updated_at = now() where id::text = $1`, [id]);
}

/** Folds a duplicate into the lead that stays. Its history moves over and the duplicate goes to the trash. */
export async function mergeLeads(on: Db, actor: Actor, keep: string, other: string) {
  actor.need("leads.merge");
  if (keep === other) throw new AdminError("Choose two different leads.");
  await on.tx(async (tx) => {
    const [a, b] = [
      await find(tx, actor, "leads", keep, true),
      await find(tx, actor, "leads", other, true),
    ];
    if (a["deleted_at"] || b["deleted_at"]) throw new AdminError("Restore the lead first.", 409);
    const fill = [
      "phone",
      "email",
      "interest",
      "message",
      "requirements",
      "locations",
      "deal",
      "property_id",
      "type_id",
      "bhk_id",
      "budget_min",
      "budget_max",
      "preferred_date",
      "assigned_to",
      "customer_id",
    ];
    await tx.query(
      `update adhira.leads k set ${fill.map((c) => `${c} = ${["phone", "email", "interest", "message", "requirements", "locations", "deal"].includes(c) ? `coalesce(nullif(k.${c}, ''), o.${c})` : `coalesce(k.${c}, o.${c})`}`).join(", ")},
         tags = (select coalesce(jsonb_agg(distinct v), '[]') from jsonb_array_elements(k.tags || o.tags) v), version = k.version + 1, updated_at = now(), updated_by = $3
       from adhira.leads o where k.id::text = $1 and o.id::text = $2`,
      [keep, other, actor.email],
    );
    await tx.query(
      "delete from adhira.shortlists s where lead_id::text = $2 and exists (select 1 from adhira.shortlists x where x.lead_id::text = $1 and x.property_id = s.property_id)",
      [keep, other],
    );
    for (const t of ["activities", "tasks", "visits", "shortlists", "deals"])
      await tx.query(`update adhira.${t} set lead_id = $1::text::uuid where lead_id::text = $2`, [
        keep,
        other,
      ]);
    await tx.query(
      "update adhira.leads set deleted_at = now(), merged_into = $1::text::uuid, version = version + 1 where id::text = $2",
      [keep, other],
    );
    await tx.query(
      "insert into adhira.activities (lead_id, kind, body, by) values ($1::text::uuid, 'merged', $2, $3)",
      [keep, `Merged with another enquiry from ${String(b["name"])}`, actor.name],
    );
    await audit(
      tx,
      actor,
      "merged",
      "leads",
      keep,
      `Merged ${String(b["name"])} into ${String(a["name"])}`,
      b,
      null,
    );
  });
}

/** Makes a customer from a lead, or links the customer who already has that phone number. */
export async function convertLead(on: Db, actor: Actor, id: string) {
  actor.need("leads.edit");
  actor.need("customers.create");
  return on.tx(async (tx) => {
    const lead = await find(tx, actor, "leads", id, true);
    if (lead["customer_id"]) return { id: lead["customer_id"] as string, existing: true };
    const digits = String(lead["phone"]).replace(/\D/g, "").slice(-10);
    const [match] = await tx.query<{ id: string }>(
      "select id::text from adhira.customers where deleted_at is null and ((length($1) = 10 and right(regexp_replace(phone, '\\D', '', 'g'), 10) = $1) or ($2 <> '' and lower(email) = lower($2))) order by created_at limit 1",
      [digits, lead["email"]],
    );
    const [made] = match
      ? [match]
      : await tx.query<{ id: string }>(
          `insert into adhira.customers (name, phone, email, budget_min, budget_max, requirements, locations, deal, type_id, bhk_id, tags, assigned_to, created_by)
           select name, phone, email, budget_min, budget_max, requirements, locations, deal, type_id, bhk_id, tags, assigned_to, $2 from adhira.leads where id::text = $1 returning id::text`,
          [id, actor.email],
        );
    await tx.query(
      "update adhira.leads set customer_id = $2::text::uuid, stage = 'Converted', stage_at = now(), version = version + 1, updated_at = now() where id::text = $1",
      [id, made!.id],
    );
    await tx.query(
      "insert into adhira.activities (lead_id, customer_id, kind, body, by) values ($1::text::uuid, $2::text::uuid, 'converted', $3, $4)",
      [id, made!.id, match ? "Linked to an existing customer" : "Became a customer", actor.name],
    );
    await audit(tx, actor, "converted", "leads", id, `${String(lead["name"])} became a customer`);
    return { id: made!.id, existing: Boolean(match) };
  });
}

export async function moveStage(on: Db, actor: Actor, id: string, stage: string, reason: string) {
  return save(on, actor, "leads", id, { stage, ...(reason ? { lost_reason: reason } : {}) });
}

/** Ranks properties against what the person asked for, and says why. Only known facts count. */
export async function matches(on: Db, actor: Actor, party: Party, id: string) {
  actor.need(`${party}.view`);
  actor.need("properties.view");
  const who = await find(on, actor, party, id);
  const list = await on.query<{
    id: string;
    name: string;
    data: PropertyData;
    status: string;
    availability: string;
    public: boolean;
    slug: string | null;
  }>(
    "select id, name, coalesce(live, draft) as data, status, availability, (status = 'published' and visible) as public, live->>'slug' as slug from adhira.properties where status in ('published','draft','scheduled')",
  );
  const names = new Map(
    (await on.query<{ id: string; name: string }>("select id, name from adhira.master_items")).map(
      (r) => [r.id, r.name],
    ),
  );
  const [low, high] = [who["budget_min"] as number | null, who["budget_max"] as number | null];
  const places = String(who["locations"] ?? "")
    .toLowerCase()
    .split(/[,;/]/)
    .map((x) => x.trim())
    .filter((x) => x.length > 2);
  const wishes =
    `${String(who["requirements"] ?? "")} ${String(who["message"] ?? "")}`.toLowerCase();
  return list
    .map((p) => {
      const d = p.data;
      const yes: string[] = [];
      const no: string[] = [];
      let points = 0;
      const test = (known: boolean, ok: boolean, weight: number, good: string, bad: string) => {
        if (!known) return;
        points += ok ? weight : -weight;
        (ok ? yes : no).push(ok ? good : bad);
      };
      const from = d.price ?? d.priceMin;
      const to = d.price ?? d.priceMax ?? from;
      test(
        (low !== null || high !== null) && from !== null,
        from !== null && (high === null || from <= high) && (low === null || (to ?? from) >= low),
        3,
        "Within budget",
        "Outside budget",
      );
      const where = [
        d.place,
        d.address,
        names.get(d.location ?? ""),
        names.get(d.area ?? ""),
        names.get(d.city ?? ""),
      ]
        .join(" ")
        .toLowerCase();
      test(
        places.length > 0,
        places.some((x) => where.includes(x)),
        3,
        "Preferred location",
        "Another location",
      );
      test(Boolean(who["type_id"]), who["type_id"] === d.type, 2, "Property type", "Another type");
      test(
        Boolean(who["bhk_id"]) && Boolean(d.bhk),
        who["bhk_id"] === d.bhk,
        2,
        "Configuration",
        "Another configuration",
      );
      test(
        Boolean(who["deal"]) && Boolean(d.deal),
        who["deal"] === d.deal,
        2,
        `For ${d.deal.toLowerCase()}`,
        `Only for ${d.deal.toLowerCase()}`,
      );
      if (who["property_id"] === p.id) {
        points += 4;
        yes.push("Asked about it");
      }
      for (const a of d.amenities) {
        const n = names.get(a);
        if (n && wishes.includes(n.toLowerCase())) {
          points += 1;
          yes.push(n);
        }
      }
      const free = p.availability === "Available";
      if (!free) {
        points -= 4;
        no.push(p.availability);
      }
      return {
        id: p.id,
        name: p.name,
        place: d.place,
        price: priceLabel(d),
        points,
        yes,
        no,
        public: p.public,
        slug: p.public ? p.slug : null,
        availability: p.availability,
      };
    })
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

export async function setShortlist(
  on: Db,
  actor: Actor,
  party: Party,
  id: string,
  property: string,
  change: {
    remove?: boolean | undefined;
    feedback?: string | undefined;
    reaction?: string | undefined;
  },
) {
  actor.need(`${party}.edit`);
  await on.tx(async (tx) => {
    await find(tx, actor, party, id);
    const col = column(party);
    const [has] = await tx.query<{ id: string }>(
      `select id::text from adhira.shortlists where ${col}::text = $1 and property_id = $2`,
      [id, property],
    );
    if (change.remove)
      await tx.query(`delete from adhira.shortlists where ${col}::text = $1 and property_id = $2`, [
        id,
        property,
      ]);
    else if (has)
      await tx.query(
        "update adhira.shortlists set feedback = coalesce($2, feedback), reaction = coalesce($3, reaction) where id::text = $1",
        [has.id, change.feedback ?? null, change.reaction ?? null],
      );
    else {
      const [p] = await tx.query<{ name: string }>(
        "select name from adhira.properties where id = $1 and status not in ('archived','trashed')",
        [property],
      );
      if (!p) throw new AdminError("That property is not available.", 404);
      await tx.query(
        `insert into adhira.shortlists (${col}, property_id, by) values ($1::text::uuid, $2, $3)`,
        [id, property, actor.name],
      );
      await tx.query(
        `insert into adhira.activities (${col}, kind, body, by) values ($1::text::uuid, 'shortlist', $2, $3)`,
        [id, `Shortlisted ${p.name}`, actor.name],
      );
      if (party === "leads")
        await tx.query(
          "update adhira.leads set stage = 'Property Shortlisted', stage_at = now(), version = version + 1 where id::text = $1 and stage in ('New Enquiry','Contact Pending','Contacted','Qualified')",
          [id],
        );
    }
  });
}

/** Tasks and visits between two dates, for the calendar. */
export async function calendar(on: Db, actor: Actor, from: string, to: string) {
  const out: Row[] = [];
  for (const [key, at] of [
    ["tasks", "due_at"],
    ["visits", "starts_at"],
  ] as const) {
    if (!actor.can(`${key}.view`)) continue;
    const own = actor.can(`${key}.viewAll`) ? "" : ` and t.assigned_to = '${actor.id}'::uuid`;
    const label = key === "tasks" ? "t.title" : "concat_ws(', ', coalesce(l.name, c.name), p.name)";
    out.push(
      ...(await rows(
        on,
        `select jsonb_build_object('type', '${key}', 'id', t.id, 'at', t.${at}, 'title', ${label}, 'status', t.status, 'who', u.name) as row from adhira.${key} t
         left join adhira.leads l on l.id = t.lead_id left join adhira.customers c on c.id = t.customer_id left join adhira.properties p on p.id = t.property_id left join adhira.users u on u.id = t.assigned_to
         where t.deleted_at is null and t.status not in ('Cancelled') and t.${at} >= $1::text::timestamptz and t.${at} < $2::text::timestamptz${own} order by t.${at} limit 500`,
        [from, to],
      )),
    );
  }
  return out;
}

export async function board(on: Db, actor: Actor, q: string, owner: string) {
  actor.need("leads.view");
  const params: unknown[] = [`%${q.replace(/[\\%_]/g, "\\$&")}%`];
  let where =
    "t.deleted_at is null and t.archived_at is null and (t.name ilike $1 or t.phone ilike $1 or t.email ilike $1)";
  if (!actor.can("leads.viewAll"))
    where += ` and t.assigned_to = $${params.push(actor.id)}::text::uuid`;
  else if (owner)
    where +=
      owner === "none"
        ? " and t.assigned_to is null"
        : ` and t.assigned_to::text = $${params.push(owner)}`;
  const counts = await on.query<{ stage: string; n: number }>(
    `select stage, count(*)::int as n from adhira.leads t where ${where} group by stage`,
    params,
  );
  const items = await rows(
    on,
    `select jsonb_build_object('id', id, 'name', name, 'phone', phone, 'stage', stage, 'priority', priority, 'property_id', property_id, 'interest', interest, 'assigned_to', assigned_to, 'version', version, 'stage_at', stage_at) as row
     from (select *, row_number() over (partition by stage order by stage_at desc) as rank from adhira.leads t where ${where}) x where rank <= 40 order by stage_at desc`,
    params,
  );
  return {
    items,
    counts: Object.fromEntries(counts.map((c) => [c.stage, c.n])),
    names: await namesFor(on, RECORDS["leads"]!, items),
    hiddenStages: await hiddenStages(on),
  };
}

export async function bulk(
  on: Db,
  actor: Actor,
  key: string,
  ids: string[],
  action: string,
  value?: unknown,
) {
  let done = 0;
  const errors: string[] = [];
  for (const id of ids) {
    try {
      if (action === "assign")
        await save(on, actor, key, id, { [def(key).owner ?? "assigned_to"]: value ?? null });
      else if (
        action === "archive" ||
        action === "restore" ||
        action === "trash" ||
        action === "untrash"
      )
        await act(on, actor, key, id, action);
      else throw new AdminError("That action does not exist.", 404);
      done++;
    } catch (error) {
      if (!(error instanceof AdminError)) throw error;
      errors.push(error.message);
    }
  }
  return { done, failed: errors.length, errors: [...new Set(errors)].slice(0, 5) };
}

export { json, masterRefs };
