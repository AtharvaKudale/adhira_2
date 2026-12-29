import { AdminError } from "@/lib/media/config.server";
import { audit, type Actor } from "./auth.server";
import { toCsv } from "./csv";
import { rows, type Db, type Row } from "./db.server";
import { DOCS, type DocKey } from "./documents";

const one = async (on: Db, text: string, params?: unknown[]) =>
  (await on.query<Record<string, number>>(text, params))[0] ?? {};
const mine = (actor: Actor, perm: string, alias = "") =>
  actor.can(`${perm}.viewAll`) ? "" : ` and ${alias}assigned_to = '${actor.id}'::uuid`;

/** Counts for the first screen. A person only receives the figures of modules they may open. */
export async function dashboard(on: Db, actor: Actor) {
  actor.need("dashboard.view");
  const out: Row = {};
  if (actor.can("properties.view"))
    out["properties"] = await one(
      on,
      `select count(*) filter (where status <> 'trashed')::int as total,
      count(*) filter (where status = 'published')::int as published, count(*) filter (where status = 'draft')::int as draft,
      count(*) filter (where status = 'scheduled')::int as scheduled, count(*) filter (where status = 'archived')::int as archived,
      count(*) filter (where availability = 'Available' and status not in ('trashed','archived'))::int as available,
      count(*) filter (where availability = 'Sold' and status <> 'trashed')::int as sold, count(*) filter (where availability = 'Rented' and status <> 'trashed')::int as rented from adhira.properties`,
    );
  if (actor.can("leads.view"))
    out["leads"] = await one(
      on,
      `select count(*) filter (where stage = 'New Enquiry')::int as "new", count(*) filter (where stage not in ('Converted','Lost'))::int as active,
      count(*) filter (where stage = 'Qualified')::int as qualified, count(*) filter (where stage = 'Converted')::int as converted, count(*) filter (where stage = 'Lost')::int as lost,
      count(*) filter (where assigned_to is null and stage not in ('Converted','Lost'))::int as unassigned from adhira.leads where deleted_at is null and archived_at is null${mine(actor, "leads")}`,
    );
  if (actor.can("tasks.view"))
    out["tasks"] = await one(
      on,
      `select count(*) filter (where due_at >= now())::int as pending, count(*) filter (where due_at < now())::int as overdue from adhira.tasks where deleted_at is null and status = 'Open'${mine(actor, "tasks")}`,
    );
  if (actor.can("visits.view"))
    out["visits"] = await one(
      on,
      `select count(*) filter (where starts_at >= now())::int as upcoming, count(*) filter (where starts_at >= now() and starts_at < now() + interval '7 days')::int as week from adhira.visits where deleted_at is null and status in ('Scheduled','Confirmed')${mine(actor, "visits")}`,
    );
  if (actor.can("customers.view"))
    out["customers"] = await one(
      on,
      `select count(*)::int as active from adhira.customers where deleted_at is null and status = 'Active'${mine(actor, "customers")}`,
    );
  if (actor.can("deals.view"))
    out["deals"] = await one(
      on,
      `select count(*) filter (where stage in ('Negotiation','Booking Pending'))::int as open, count(*) filter (where stage in ('Booked','Agreement'))::int as booked, count(*) filter (where stage = 'Completed')::int as completed,
      coalesce(sum(value) filter (where stage in ('Booked','Agreement','Completed')), 0)::float8 as value from adhira.deals where deleted_at is null${mine(actor, "deals")}`,
    );
  if (actor.can("commissions.viewAll"))
    out["commissions"] = await one(
      on,
      "select coalesce(sum(amount) filter (where status = 'Pending'), 0)::float8 as pending, coalesce(sum(amount) filter (where status = 'Approved'), 0)::float8 as approved, coalesce(sum(amount) filter (where status = 'Paid'), 0)::float8 as paid from adhira.commissions where deleted_at is null",
    );
  if (actor.can("sections.view") || actor.can("properties.view")) {
    out["drafts"] = (await drafts(on, actor)).slice(0, 8);
    out["scheduled"] = await scheduled(on, actor);
  }
  if (actor.can("audit.view"))
    out["recent"] = await rows(
      on,
      "select jsonb_build_object('id', id, 'at', at, 'actor', actor, 'summary', summary) as row from adhira.audit_logs where action <> 'sign-in failed' order by id desc limit 8",
    );
  return out;
}

const canSee = (actor: Actor, r: Row) =>
  r["kind"] === "documents"
    ? (r["id"] as string) in DOCS && actor.can(`${DOCS[r["id"] as DocKey].perm}.view`)
    : actor.can(`${String(r["kind"])}.view`);
const named = (r: Row): Row =>
  r["kind"] === "documents" ? { ...r, name: DOCS[r["id"] as DocKey]?.title } : r;
const union = (where: string, columns: string) =>
  `select row from (select jsonb_build_object('kind', 'documents', 'id', id, 'name', id, ${columns}) as row, updated_at from adhira.documents where ${where}
   union all select jsonb_build_object('kind', 'properties', 'id', id, 'name', name, ${columns}), updated_at from adhira.properties where status not in ('archived','trashed') and ${where}
   union all select jsonb_build_object('kind', 'articles', 'id', id, 'name', name, ${columns}), updated_at from adhira.articles where status not in ('archived','trashed') and ${where}) x order by updated_at desc`;

/** Everything saved but not yet visible to visitors. */
export const drafts = async (on: Db, actor: Actor) =>
  (
    await rows(
      on,
      union(
        "draft is distinct from live",
        "'updated_at', updated_at, 'updated_by', updated_by, 'new', live is null",
      ),
    )
  )
    .filter((r) => canSee(actor, r))
    .map(named);
export const scheduled = async (on: Db, actor: Actor) =>
  (
    await rows(
      on,
      union(
        "(publish_at is not null or unpublish_at is not null)",
        "'publish_at', publish_at, 'unpublish_at', unpublish_at",
      ),
    )
  )
    .filter((r) => canSee(actor, r))
    .map(named);

type Report = {
  title: string;
  columns: [string, string, ("money" | "percent")?][];
  perm: string;
  sql: string;
};
const period = "created_at >= $1::text::timestamptz and created_at < $2::text::timestamptz";
const leadCounts = `count(*)::int as leads, count(*) filter (where stage = 'Converted')::int as converted, count(*) filter (where stage = 'Lost')::int as lost,
  round(100.0 * count(*) filter (where stage = 'Converted') / count(*), 1)::float8 as rate`;
const LEAD_COLS: Report["columns"] = [
  ["leads", "Leads"],
  ["converted", "Converted"],
  ["lost", "Lost"],
  ["rate", "Converted share", "percent"],
];
export const REPORTS: Record<string, Report> = {
  source: {
    title: "Leads by source",
    perm: "leads.viewAll",
    columns: [["name", "Source"], ...LEAD_COLS],
    sql: `select source as name, ${leadCounts} from adhira.leads where deleted_at is null and ${period} group by source order by 2 desc`,
  },
  stage: {
    title: "Leads by stage",
    perm: "leads.viewAll",
    columns: [
      ["name", "Stage"],
      ["leads", "Leads"],
    ],
    sql: `select stage as name, count(*)::int as leads from adhira.leads where deleted_at is null and ${period} group by stage order by 2 desc`,
  },
  month: {
    title: "Leads by month",
    perm: "leads.viewAll",
    columns: [["name", "Month"], ...LEAD_COLS],
    sql: `select to_char(created_at at time zone 'Asia/Kolkata', 'YYYY-MM') as name, ${leadCounts} from adhira.leads where deleted_at is null and ${period} group by 1 order by 1`,
  },
  property: {
    title: "Leads by property",
    perm: "leads.viewAll",
    columns: [["name", "Property"], ...LEAD_COLS],
    sql: `select coalesce(p.name, nullif(l.interest, ''), 'Not given') as name, ${leadCounts} from adhira.leads l left join adhira.properties p on p.id = l.property_id where l.deleted_at is null and ${period.replaceAll("created_at", "l.created_at")} group by 1 order by 2 desc`,
  },
  agent: {
    title: "Work by team member",
    perm: "leads.viewAll",
    columns: [
      ["name", "Team member"],
      ["leads", "Leads"],
      ["converted", "Converted"],
      ["visits", "Visits completed"],
      ["tasks", "Tasks completed"],
    ],
    sql: `select u.name,
      (select count(*) from adhira.leads x where x.assigned_to = u.id and x.deleted_at is null and x.${period.replace("and created_at", "and x.created_at")})::int as leads,
      (select count(*) from adhira.leads x where x.assigned_to = u.id and x.deleted_at is null and x.stage = 'Converted' and x.${period.replace("and created_at", "and x.created_at")})::int as converted,
      (select count(*) from adhira.visits x where x.assigned_to = u.id and x.deleted_at is null and x.status = 'Completed' and x.${period.replace("and created_at", "and x.created_at")})::int as visits,
      (select count(*) from adhira.tasks x where x.assigned_to = u.id and x.deleted_at is null and x.status = 'Completed' and x.${period.replace("and created_at", "and x.created_at")})::int as tasks
      from adhira.users u where u.status = 'active' order by 2 desc, 1`,
  },
  visits: {
    title: "Site visits by property",
    perm: "visits.viewAll",
    columns: [
      ["name", "Property"],
      ["total", "Visits"],
      ["completed", "Completed"],
      ["missed", "No-show"],
      ["cancelled", "Cancelled"],
    ],
    sql: `select coalesce(p.name, 'Not given') as name, count(*)::int as total, count(*) filter (where v.status = 'Completed')::int as completed, count(*) filter (where v.status = 'No-show')::int as missed, count(*) filter (where v.status = 'Cancelled')::int as cancelled from adhira.visits v left join adhira.properties p on p.id = v.property_id where v.deleted_at is null and ${period.replaceAll("created_at", "v.starts_at")} group by 1 order by 2 desc`,
  },
  deals: {
    title: "Deals by stage",
    perm: "deals.viewAll",
    columns: [
      ["name", "Stage"],
      ["deals", "Deals"],
      ["value", "Agreed value", "money"],
      ["booking", "Booking amounts", "money"],
    ],
    sql: `select stage as name, count(*)::int as deals, coalesce(sum(value), 0)::float8 as value, coalesce(sum(booking_amount), 0)::float8 as booking from adhira.deals where deleted_at is null and ${period} group by stage order by 2 desc`,
  },
  commissions: {
    title: "Commissions by person",
    perm: "commissions.viewAll",
    columns: [
      ["name", "Person"],
      ["pending", "Pending", "money"],
      ["approved", "Approved", "money"],
      ["paid", "Paid", "money"],
    ],
    sql: `select coalesce(u.name, c.payee) as name, coalesce(sum(amount) filter (where c.status = 'Pending'), 0)::float8 as pending, coalesce(sum(amount) filter (where c.status = 'Approved'), 0)::float8 as approved, coalesce(sum(amount) filter (where c.status = 'Paid'), 0)::float8 as paid from adhira.commissions c left join adhira.users u on u.id = c.user_id where c.deleted_at is null and ${period.replaceAll("created_at", "c.created_at")} group by 1 order by 1`,
  },
  listings: {
    title: "Properties by status",
    perm: "properties.view",
    columns: [
      ["name", "Status"],
      ["total", "Properties"],
      ["available", "Available"],
      ["sold", "Sold or rented"],
    ],
    sql: `select initcap(status) as name, count(*)::int as total, count(*) filter (where availability = 'Available')::int as available, count(*) filter (where availability in ('Sold','Rented'))::int as sold from adhira.properties where ${period} group by status order by 2 desc`,
  },
};

export async function report(on: Db, actor: Actor, key: string, from: string, to: string) {
  actor.need("reports.view");
  const r = Object.hasOwn(REPORTS, key) ? REPORTS[key] : undefined;
  if (!r) throw new AdminError("That report does not exist.", 404);
  actor.need(r.perm);
  const bad = [from, to].some((d) => Number.isNaN(Date.parse(d)));
  if (bad) throw new AdminError("Choose valid dates.");
  return { title: r.title, columns: r.columns, rows: await on.query<Row>(r.sql, [from, to]) };
}
export const reportList = (actor: Actor) =>
  Object.entries(REPORTS)
    .filter(([, r]) => actor.can(r.perm))
    .map(([id, r]) => ({ id, title: r.title }));

export async function reportCsv(on: Db, actor: Actor, key: string, from: string, to: string) {
  actor.need("reports.export");
  const r = await report(on, actor, key, from, to);
  await audit(on, actor, "exported", "reports", key, `Exported the report ${r.title}`);
  return toCsv(
    r.columns.map((c) => c[1]),
    r.rows.map((x) => r.columns.map((c) => x[c[0]])),
  );
}
