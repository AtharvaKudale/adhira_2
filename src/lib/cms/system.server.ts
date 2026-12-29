import { createHash } from "node:crypto";
import { AdminError, adminMode, env } from "@/lib/media/config.server";
import { cloudinaryUsage } from "@/lib/media/cloudinary.server";
import { fileStore } from "@/lib/media/store.server";
import type { MediaAsset } from "@/lib/media/types";
import { audit, type Actor } from "./auth.server";
import { masterRefs, type PropertyData } from "./catalog";
import { toCsv } from "./csv";
import { asJson, json, rows, type Db, type Row } from "./db.server";
import { googleOn } from "./google.server";
import { DEFAULTS, DOC_KEYS, DOCS, type DocKey, type Docs } from "./documents";
import { EMBED_NAMES } from "./embeds";
import { fill } from "./site";
import { parse } from "./publish.server";
import { readState, updateState } from "./media-store.server";
import { MIGRATIONS } from "./schema.server";

/* ---- Audit log ---- */

export async function auditLog(
  on: Db,
  actor: Actor,
  q: {
    q?: string;
    resource?: string;
    id?: string;
    from?: string;
    to?: string;
    page?: number;
    size?: number;
  },
) {
  actor.need("audit.view");
  const params: unknown[] = [];
  const where = ["true"];
  if (q.q) {
    const n = params.push(`%${q.q.replace(/[\\%_]/g, "\\$&")}%`);
    where.push(`(a.actor ilike $${n} or a.summary ilike $${n} or a.action ilike $${n})`);
  }
  if (q.resource) where.push(`a.resource = $${params.push(q.resource)}`);
  if (q.id) where.push(`a.record_id = $${params.push(q.id)}`);
  if (q.from) where.push(`a.at >= $${params.push(q.from)}::text::timestamptz`);
  if (q.to) where.push(`a.at < $${params.push(q.to)}::text::timestamptz`);
  const size = Math.min(q.size ?? 50, 5000);
  const page = Math.max(q.page ?? 1, 1);
  const [n] = await on.query<{ n: number }>(
    `select count(*)::int as n from adhira.audit_logs a where ${where.join(" and ")}`,
    params,
  );
  const items = await rows(
    on,
    `select ${asJson("a")} from adhira.audit_logs a where ${where.join(" and ")} order by a.id desc limit ${size} offset ${(page - 1) * size}`,
    params,
  );
  const resources = (
    await on.query<{ r: string }>("select distinct resource as r from adhira.audit_logs order by 1")
  ).map((r) => r.r);
  return { items, total: n?.n ?? 0, page, size, resources };
}

export async function auditCsv(on: Db, actor: Actor, q: Parameters<typeof auditLog>[2]) {
  actor.need("audit.export");
  const { items } = await auditLog(on, actor, { ...q, page: 1, size: 5000 });
  await audit(on, actor, "exported", "audit", "", `Exported ${items.length} audit records`);
  return toCsv(
    ["Time", "Person", "Action", "Area", "Record", "Summary", "Before", "After", "Address"],
    items.map((r) => [
      r["at"],
      r["actor"],
      r["action"],
      r["resource"],
      r["record_id"],
      r["summary"],
      json(r["before"]),
      json(r["after"]),
      r["ip"],
    ]),
  );
}

/* ---- Notifications ---- */

export async function notifications(on: Db, actor: Actor, all: boolean) {
  const items = await rows(
    on,
    `select ${asJson("n")} from adhira.notifications n where user_id = $1::text::uuid ${all ? "" : "and read_at is null"} order by at desc limit ${all ? 200 : 20}`,
    [actor.id],
  );
  const [n] = await on.query<{ n: number }>(
    "select count(*)::int as n from adhira.notifications where user_id = $1::text::uuid and read_at is null",
    [actor.id],
  );
  return { items, unread: n?.n ?? 0 };
}
export const markRead = (on: Db, actor: Actor, id: string | null) =>
  on.query(
    "update adhira.notifications set read_at = now() where user_id = $1::text::uuid and read_at is null and ($2::text is null or id::text = $2)",
    [actor.id, id],
  );

/* ---- Security ---- */

export async function security(on: Db, actor: Actor) {
  actor.need("security.view");
  const sessions = await rows(
    on,
    `select jsonb_build_object('id', left(s.id, 12), 'user_id', s.user_id, 'name', u.name, 'email', u.email, 'created_at', s.created_at, 'seen_at', s.seen_at, 'ip', s.ip, 'agent', s.agent, 'mine', s.id = $1) as row
    from adhira.sessions s join adhira.users u on u.id = s.user_id where s.expires_at > now() order by s.seen_at desc limit 200`,
    [actor.sessionId],
  );
  const failed = await rows(
    on,
    `select jsonb_build_object('at', at, 'actor', actor, 'ip', ip) as row from adhira.audit_logs where action = 'sign-in failed' and at > now() - interval '30 days' order by id desc limit 100`,
  );
  return { sessions, failed };
}

/* ---- Integrations ---- */

export async function integrations(on: Db, actor: Actor) {
  actor.need("integrations.view");
  const [b] = await on.query<{ live: Docs["business"] }>(
    "select live from adhira.documents where id = 'business'",
  );
  const cloud = await cloudinaryUsage();
  return [
    {
      name: "WhatsApp click to chat",
      state: "on",
      detail: `Opens a chat with ${b?.live.whatsapp ?? ""}. Messages are sent by a person, never automatically.`,
    },
    {
      name: "Google Maps",
      state: "on",
      detail: "Shown through Google's free map frame. No key is needed.",
    },
    {
      name: "Cloudinary image delivery",
      state: cloud.state === "off" ? "off" : cloud.state === "ok" ? "on" : "problem",
      detail:
        cloud.state === "off"
          ? "Not connected. Images are delivered from main storage. To connect it, set the three CLOUDINARY values on the server."
          : cloud.state === "error"
            ? cloud.message
            : `${cloud.usedPercent}% of the plan is used. New images stop going there at 90%.`,
    },
    {
      name: "Image and file storage",
      state: adminMode() === "local" || env("SUPABASE_SERVICE_ROLE_KEY") ? "on" : "off",
      detail:
        adminMode() === "local"
          ? "Files are kept on this computer while testing."
          : env("SUPABASE_SERVICE_ROLE_KEY")
            ? "Supabase Storage."
            : "Not connected. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server to upload images.",
    },
    {
      name: "Google sign-in",
      state: googleOn() ? "on" : "off",
      detail: googleOn()
        ? "Staff can sign in with the Google account of the email they were added with. Nobody else gets in."
        : "Not connected. It works with the hosted database, when SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are set.",
    },
    {
      name: "Email",
      state: "off",
      detail:
        "No email service is connected, so invitations and password links are copied and sent by you. Connecting one needs your approval because it may cost money.",
    },
    {
      name: "SMS and automatic WhatsApp",
      state: "off",
      detail: "Not connected. These are paid services and need your approval.",
    },
    {
      name: "Website analytics",
      state: "off",
      detail: "Not connected, so visitor numbers are not shown anywhere in this panel.",
    },
  ];
}

/* ---- Health ---- */

export async function health(on: Db, actor: Actor) {
  actor.need("health.view");
  const checks: { name: string; ok: boolean | null; detail: string }[] = [];
  const add = async (name: string, work: () => Promise<[boolean | null, string]>) => {
    try {
      const [ok, detail] = await work();
      checks.push({ name, ok, detail });
    } catch (e) {
      checks.push({
        name,
        ok: false,
        detail: e instanceof AdminError ? e.message : "The check could not be completed.",
      });
    }
  };
  await add("Database", async () => {
    const t = performance.now();
    await on.query("select 1");
    return [true, `Answers in ${Math.round(performance.now() - t)} ms`];
  });
  await add("Database structure", async () => {
    const [r] = await on.query<{ n: number }>("select count(*)::int as n from adhira.migrations");
    return [r?.n === MIGRATIONS.length, `${r?.n ?? 0} of ${MIGRATIONS.length} updates applied`];
  });
  await add("File storage", async () => {
    const files = fileStore();
    const key = "health/check.txt";
    const mark = crypto.randomUUID();
    await files.put("private", key, Buffer.from(mark), "text/plain");
    const back = await files.get("private", key);
    await files.remove("private", key);
    return [back?.toString() === mark, `${files.name}: a test file was written, read and removed`];
  });
  await add("Images", async () => {
    const [r] = await on.query<{ failed: number; stuck: number }>(
      "select count(*) filter (where data->>'status' = 'failed')::int as failed, count(*) filter (where data->>'status' in ('pending','validating','processing') and created_at < now() - interval '1 hour')::int as stuck from adhira.media_assets",
    );
    return [
      (r?.failed ?? 0) + (r?.stuck ?? 0) === 0,
      `${r?.failed ?? 0} failed, ${r?.stuck ?? 0} unfinished`,
    ];
  });
  await add("Scheduled publishing", async () => {
    const [r] = await on.query<{ n: number }>(
      "select ((select count(*) from adhira.documents where publish_at < now() - interval '5 minutes') + (select count(*) from adhira.properties where publish_at < now() - interval '5 minutes'))::int as n",
    );
    return [
      !r?.n,
      r?.n
        ? `${r.n} overdue`
        : "Nothing overdue. Schedules apply with the first visit after their time.",
    ];
  });
  await add("Backup", async () => {
    const [r] = await on.query<{ days: number | null }>(
      "select extract(day from now() - max(at))::int as days from adhira.backups",
    );
    return r?.days == null
      ? [false, "No backup has been made yet"]
      : [
          r.days <= 7,
          r.days === 0 ? "Made within the last day" : `Last one was ${r.days} days ago`,
        ];
  });
  await add("Cloudinary", async () => {
    const c = await cloudinaryUsage();
    return c.state === "off"
      ? [null, "Not connected"]
      : [
          c.state === "ok",
          c.state === "error" ? c.message : `${c.usedPercent}% of the plan is used`,
        ];
  });
  return { checks, mode: adminMode(), node: process.version, uptime: Math.round(process.uptime()) };
}

/* ---- Backups ---- */

const TABLES = [
  "users",
  "roles",
  "role_permissions",
  "user_roles",
  "documents",
  "master_items",
  "properties",
  "property_items",
  "articles",
  "media_assets",
  "media_state",
  "redirects",
  "customers",
  "leads",
  "activities",
  "tasks",
  "visits",
  "shortlists",
  "deals",
  "commissions",
  "files",
  "revisions",
  "audit_logs",
];

export async function createBackup(on: Db, actor: Actor, note: string) {
  actor.need("backups.create");
  return on.tx(async (tx) => {
    const data: Record<string, Row[]> = {};
    // Password fingerprints and sessions are left out on purpose.
    for (const t of TABLES)
      data[t] = await rows(
        tx,
        `select ${asJson("t", t === "users" ? " - 'password_hash'" : "")} from adhira.${t} t`,
      );
    const text = JSON.stringify({
      made: new Date().toISOString(),
      version: MIGRATIONS.at(-1)!.id,
      data,
    });
    const counts = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length]));
    const [r] = await tx.query<{ id: string }>(
      "insert into adhira.backups (by, note, bytes, checksum, counts, data) values ($1, $2, $3, $4, $5::text::jsonb, $6) returning id::text",
      [
        actor.email,
        note,
        Buffer.byteLength(text),
        createHash("sha256").update(text).digest("hex"),
        json(counts),
        text,
      ],
    );
    await tx.query(
      "delete from adhira.backups where id not in (select id from adhira.backups order by at desc limit 10)",
    );
    await audit(tx, actor, "created", "backups", r!.id, "Made a backup");
    return { id: r!.id };
  });
}
export async function listBackups(on: Db, actor: Actor) {
  actor.need("backups.view");
  return rows(on, `select ${asJson("b", " - 'data'")} from adhira.backups b order by at desc`);
}
async function readBackup(on: Db, id: string) {
  const [b] = await on.query<{ data: string; checksum: string; at: string }>(
    "select data, checksum, at::text from adhira.backups where id::text = $1",
    [id],
  );
  if (!b) throw new AdminError("That backup no longer exists.", 404);
  if (createHash("sha256").update(b.data).digest("hex") !== b.checksum)
    throw new AdminError("This backup is damaged and can't be used.", 409);
  return b;
}
export async function downloadBackup(on: Db, actor: Actor, id: string) {
  actor.need("backups.export");
  const b = await readBackup(on, id);
  await audit(on, actor, "exported", "backups", id, "Downloaded a backup");
  return b.data;
}

/**
 * Puts website content back as it was: pages, properties, articles, lists, image choices and
 * redirects. Customers, leads, deals, users and the audit log are never overwritten.
 */
export async function restoreBackup(on: Db, actor: Actor, id: string, confirm: string) {
  actor.need("backups.restore");
  if (confirm !== "RESTORE") throw new AdminError("Type RESTORE to confirm.");
  const b = await readBackup(on, id);
  const { data } = JSON.parse(b.data) as { data: Record<string, Row[]> };
  // A way back, in case the wrong backup was chosen.
  await createBackup(on, actor, "Made automatically before a restore");
  await on.tx(async (tx) => {
    for (const d of data["documents"] ?? []) {
      if (!DOC_KEYS.includes(d["id"] as DocKey)) continue;
      if (d["live"])
        parse("documents", d["id"] as string, {
          ...DEFAULTS[d["id"] as DocKey],
          ...(d["live"] as Row),
        });
      await tx.query(
        "update adhira.documents set draft = $2::text::jsonb, live = $3::text::jsonb, scheduled = null, publish_at = null, unpublish_at = null, fallback = null, version = version + 1, updated_at = now(), updated_by = $4 where id = $1",
        [d["id"], json(d["draft"]), json(d["live"]), actor.email],
      );
    }
    for (const m of data["master_items"] ?? [])
      await tx.query(
        `insert into adhira.master_items (id, kind, name, active, filter, position, archived_at, deleted_at) values ($1, $2, $3, $4::boolean, $5::boolean, $6::int, $7::text::timestamptz, $8::text::timestamptz)
         on conflict (id) do update set name = excluded.name, active = excluded.active, filter = excluded.filter, position = excluded.position, archived_at = excluded.archived_at, deleted_at = excluded.deleted_at`,
        [
          m["id"],
          m["kind"],
          m["name"],
          m["active"],
          m["filter"],
          m["position"],
          m["archived_at"],
          m["deleted_at"],
        ],
      );
    for (const t of ["properties", "articles"] as const) {
      const list = data[t] ?? [];
      // Entries made after the backup are kept, but as drafts.
      await tx.query(
        `update adhira.${t} set status = 'draft', live = null, scheduled = null, publish_at = null, version = version + 1 where status in ('published','scheduled') and not (id = any($1))`,
        [list.map((p) => p["id"])],
      );
      for (const p of list) {
        const status = p["status"] === "scheduled" ? "draft" : p["status"];
        await tx.query(
          `insert into adhira.${t} (id, slug, name, status, position, draft, live) values ($1, $2, $3, $4, $5::int, $6::text::jsonb, $7::text::jsonb)
           on conflict (id) do update set slug = excluded.slug, name = excluded.name, status = excluded.status, position = excluded.position, draft = excluded.draft, live = excluded.live,
             scheduled = null, publish_at = null, unpublish_at = null, version = ${t}.version + 1, updated_at = now()`,
          [p["id"], p["slug"], p["name"], status, p["position"], json(p["draft"]), json(p["live"])],
        );
        if (t === "properties") {
          await tx.query(
            "update adhira.properties set availability = $2, visible = $3::boolean, featured = $4::boolean where id = $1",
            [p["id"], p["availability"], p["visible"], p["featured"]],
          );
          await tx.query("delete from adhira.property_items where property_id = $1", [p["id"]]);
          for (const item of new Set(
            [p["draft"], p["live"]].flatMap((v) => (v ? masterRefs(v as Row) : [])),
          ))
            await tx.query(
              "insert into adhira.property_items values ($1, $2) on conflict do nothing",
              [p["id"], item],
            );
        }
      }
    }
    // Image files are never deleted by a restore, only records that are missing come back.
    for (const a of data["media_assets"] ?? [])
      await tx.query(
        "insert into adhira.media_assets values ($1::text::uuid, $2::text::timestamptz, $3::text::jsonb) on conflict do nothing",
        [a["id"], a["created_at"], json(a["data"])],
      );
    const state = Object.fromEntries(
      (data["media_state"] ?? [])
        .filter((r) => ["draft", "live", "published"].includes(r["key"] as string))
        .map((r) => [r["key"], r["value"]]),
    );
    await updateState(tx, () => ({ draft: {}, live: {}, published: {}, ...state }));
    for (const r of data["redirects"] ?? [])
      if (!r["deleted_at"])
        await tx.query(
          "insert into adhira.redirects (id, source, target, kind, active, note) values ($1::text::uuid, $2, $3, $4::int, $5::boolean, $6) on conflict do nothing",
          [r["id"], r["source"], r["target"], r["kind"], r["active"], r["note"]],
        );
    await audit(
      tx,
      actor,
      "restored",
      "backups",
      id,
      `Restored website content from ${b.at.slice(0, 16)}`,
    );
  });
}

/* ---- SEO report and embeds ---- */

export async function seoReport(on: Db, actor: Actor) {
  actor.need("seo.view");
  const docs = Object.fromEntries(
    (await on.query<{ id: string; live: Row }>("select id, live from adhira.documents")).map(
      (d) => [d.id, d.live],
    ),
  ) as unknown as Docs;
  const site = { ...DEFAULTS["seo.site"], ...docs["seo.site"] };
  const home = { ...DEFAULTS["seo.home"], ...docs["seo.home"] };
  const properties = await on.query<{ id: string; name: string; live: PropertyData }>(
    "select id, name, live from adhira.properties where status = 'published' and visible and live is not null order by position",
  );
  const pages = [
    {
      id: "documents:seo.home",
      name: "Homepage",
      path: "/",
      title: home.title,
      description: home.description,
      own: true,
      index: home.index,
    },
    ...properties.map((p) => ({
      id: `properties:${p.id}`,
      name: p.name,
      path: `/?project=${p.live.slug}`,
      title:
        p.live.seoTitle ||
        fill(site.propertyTitle, { name: p.live.name, place: p.live.place, site: site.siteName }),
      description: p.live.seoDescription || p.live.tagline || site.defaultDescription,
      own: Boolean(p.live.seoTitle && p.live.seoDescription),
      index: p.live.index,
    })),
  ];
  const repeated = (key: "title" | "description", v: string) =>
    v !== "" && pages.filter((p) => p[key].toLowerCase() === v.toLowerCase()).length > 1;
  const state = await readState(on);
  const noAlt = Object.entries(state.live).flatMap(([slot, items]) =>
    items.filter((i) => !i.alt.trim()).map(() => slot),
  );
  const assets = (
    await on.query<{ data: MediaAsset }>(
      "select data from adhira.media_assets where data->>'status' = 'ready' and coalesce(data->>'alt', '') = ''",
    )
  ).map((r) => ({ id: r.data.id, fileName: r.data.fileName }));
  const missing = await rows(
    on,
    `select ${asJson("m")} from adhira.missing_pages m order by hits desc limit 50`,
  );
  return {
    pages: pages.map((p) => ({
      ...p,
      issues: [
        ...(!p.title
          ? ["No title"]
          : p.title.length > 60
            ? [`Title is ${p.title.length} characters. Search results usually cut it near 60.`]
            : p.title.length < 30
              ? ["Title is short"]
              : []),
        ...(!p.description
          ? ["No description"]
          : p.description.length > 160
            ? [
                `Description is ${p.description.length} characters. Search results usually cut it near 160.`,
              ]
            : p.description.length < 70
              ? ["Description is short"]
              : []),
        ...(repeated("title", p.title) ? ["Same title as another page"] : []),
        ...(repeated("description", p.description) ? ["Same description as another page"] : []),
        ...(!p.index ? ["Hidden from search engines"] : []),
      ],
    })),
    siteHidden: !site.index,
    noAlt,
    assets,
    missing,
  };
}

/** Every outside frame in use, and where it appears. */
export async function embeds(on: Db, actor: Actor) {
  actor.need("business.view", "properties.view", "sections.view");
  const [b] = await on.query<{ draft: Docs["business"]; live: Docs["business"] }>(
    "select draft, live from adhira.documents where id = 'business'",
  );
  const list: Row[] = [
    {
      where: "Office map",
      edit: "content:business",
      kind: "Google Maps",
      draft: b?.draft.mapEmbed || null,
      live: b?.live.mapEmbed || null,
      query: b?.live.mapQuery,
      shown: true,
    },
  ];
  if (actor.can("properties.view"))
    for (const p of await on.query<{
      id: string;
      name: string;
      draft: PropertyData;
      live: PropertyData | null;
    }>(
      "select id, name, draft, live from adhira.properties where status not in ('trashed','archived') order by position",
    )) {
      list.push({
        where: `${p.name} map`,
        edit: `properties:${p.id}`,
        kind: "Google Maps",
        draft: p.draft.mapEmbed || null,
        live: p.live?.mapEmbed || null,
        query: p.draft.mapQuery,
        shown: Boolean(p.live?.onMap),
      });
      for (const [key, label] of [
        ["video", "video"],
        ["tour", "virtual tour"],
      ] as const)
        if (p.draft[key])
          list.push({
            where: `${p.name} ${label}`,
            edit: `properties:${p.id}`,
            kind: key === "video" ? "YouTube" : "Tour",
            draft: p.draft[key],
            live: null,
            shown: false,
          });
    }
  return { items: list, providers: Object.values(EMBED_NAMES) };
}

/** State of every editable part of the site, for the website editor's first screen. */
export async function contentOverview(on: Db, actor: Actor) {
  const list = await rows(
    on,
    "select jsonb_build_object('id', id, 'updated_at', updated_at, 'updated_by', updated_by, 'published_at', published_at, 'published_by', published_by, 'publish_at', publish_at, 'unpublish_at', unpublish_at, 'changed', draft is distinct from live) as row from adhira.documents",
  );
  const { draft, live } = await readState(on);
  const slots = [...new Set([...Object.keys(draft), ...Object.keys(live)])].filter(
    (s) => JSON.stringify(draft[s]) !== JSON.stringify(live[s]),
  );
  return {
    docs: list.filter(
      (d) => (d["id"] as string) in DOCS && actor.can(`${DOCS[d["id"] as DocKey].perm}.view`),
    ),
    changedSlots: slots,
  };
}
