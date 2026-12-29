import { AdminError } from "@/lib/media/config.server";
import { applyPatch, MediaService, type SlotPatch } from "@/lib/media/service.server";
import type { Placements } from "@/lib/media/types";
import { audit, difference, SYSTEM, type Actor } from "./auth.server";
import {
  ARTICLE_FIELDS,
  AVAILABILITY,
  masterRefs,
  PROPERTY_FIELDS,
  PROPERTY_SEO_KEYS,
  slugify,
  validSlug,
  type Publication,
} from "./catalog";
import { asJson, json, rows, type Db, type Row } from "./db.server";
import { DEFAULTS, DOCS, documentProblem, isDocKey, type DocKey, type Docs } from "./documents";
import { cleanId, emptyValues, strictSchema, type Field, type Values } from "./fields";
import { DbStore, readState, updateState } from "./media-store.server";
import { notify, notifyWho } from "./notify.server";
import { slotFor, propertySlots } from "./slots";

/** Three kinds of content share one draft, publish, schedule and restore process. */
export type Kind = "documents" | "properties" | "articles";
export const isKind = (v: string): v is Kind => ["documents", "properties", "articles"].includes(v);

type Snapshot = { data: Values; images: SlotPatch };
export type Entry = Row & {
  id: string;
  draft: Values;
  live: Values | null;
  scheduled: Snapshot | null;
  fallback: Snapshot | null;
  version: number;
  publish_at: string | null;
  unpublish_at: string | null;
  status?: Publication;
  name?: string;
};

const KEEP_REVISIONS = 40;

export const fieldsOf = (kind: Kind, id: string): Field[] =>
  kind === "properties"
    ? PROPERTY_FIELDS
    : kind === "articles"
      ? ARTICLE_FIELDS
      : DOCS[id as DocKey].fields;
const permOf = (kind: Kind, id: string) => (kind === "documents" ? DOCS[id as DocKey].perm : kind);
export const titleOf = (kind: Kind, row: { id: string; name?: string }) =>
  kind === "documents" ? DOCS[row.id as DocKey].title : (row.name ?? row.id);

/** Image places that belong to a record and are published with it. */
export function slotsOf(kind: Kind, id: string, data: Values): string[] {
  if (kind === "properties") return propertySlots(id);
  if (kind === "articles") return [];
  const def = DOCS[id as DocKey];
  const list = (def.slots ?? []).map((s) => s.id);
  for (const f of def.fields)
    if (f.slot && Array.isArray(data[f.key]))
      for (const item of data[f.key] as { id: string }[])
        list.push(f.slot.replace("{id}", item.id));
  return list;
}

function known(kind: Kind, id: string) {
  if (kind === "documents" && !isDocKey(id))
    throw new AdminError("That part of the website does not exist.", 404);
}

/** Fields added in a later version of the site get their original value. */
const complete = (kind: Kind, id: string, data: Values): Values =>
  kind === "documents"
    ? { ...(DEFAULTS[id as DocKey] as Values), ...data }
    : { ...emptyValues(fieldsOf(kind, id)), ...data };

export async function load(on: Db, kind: Kind, id: string, lock = false): Promise<Entry> {
  known(kind, id);
  const [row] = await rows(
    on,
    `select ${asJson("t")} from adhira.${kind} t where id = $1${lock ? " for update" : ""}`,
    [id],
  );
  if (!row) throw new AdminError("That record does not exist.", 404);
  const e = row as Entry;
  return { ...e, draft: complete(kind, id, e.draft), live: e.live && complete(kind, id, e.live) };
}

/**
 * Checks a whole form. Messages name the field, so they can be shown as they are. A property or
 * article may be saved unfinished; what is required is then checked when it is published.
 */
export function parse(kind: Kind, id: string, input: unknown, unfinished = false): Values {
  known(kind, id);
  const result = strictSchema(
    fieldsOf(kind, id).map((f) =>
      unfinished && kind !== "documents" && !["name", "slug", "title"].includes(f.key)
        ? { ...f, required: false }
        : f,
    ),
  ).safeParse(input);
  if (!result.success) {
    const issue = result.error.issues[0];
    throw new AdminError(
      issue?.code === "unrecognized_keys"
        ? "The form has fields this server does not know. Reload the page."
        : (issue?.message ?? "Some details are not valid."),
    );
  }
  const data = result.data as Values;
  const problem = kind === "documents" ? documentProblem(id as DocKey, data as never) : null;
  if (problem) throw new AdminError(problem);
  if (kind === "properties") {
    // "Green Valley Phase 2" becomes "green-valley-phase-2" instead of being refused.
    data["slug"] = slugify(data["slug"] as string);
    if (!validSlug(data["slug"] as string))
      throw new AdminError("Web address name: use at least one English letter or number.");
  }
  return data;
}

async function saveRevision(
  on: Db,
  kind: Kind,
  id: string,
  action: string,
  data: Values,
  images: Placements,
  by: string,
) {
  await on.query(
    "insert into adhira.revisions (kind, record_id, action, data, by) values ($1, $2, $3, $4::text::jsonb, $5)",
    [kind, id, action, json({ data, images }), by],
  );
  await on.query(
    `delete from adhira.revisions where kind = $1 and record_id = $2 and id not in (
       select id from adhira.revisions where kind = $1 and record_id = $2 order by at desc limit ${KEEP_REVISIONS})`,
    [kind, id],
  );
}

const pick = (from: Placements, slots: string[]): Placements =>
  Object.fromEntries(slots.filter((s) => from[s]).map((s) => [s, from[s]!]));

async function draftImages(on: Db, kind: Kind, id: string, data: Values) {
  return pick((await readState(on)).draft, slotsOf(kind, id, data));
}

/** Every list entry a property points at must exist; the link table then protects it from deletion. */
async function linkItems(on: Db, id: string, versions: (Values | null)[]) {
  const wanted = [...new Set(versions.flatMap((v) => (v ? masterRefs(v) : [])))];
  const found = await on.query<{ id: string }>(
    "select id from adhira.master_items where id = any($1)",
    [wanted],
  );
  if (found.length !== wanted.length)
    throw new AdminError("One of the chosen list entries no longer exists. Choose again.", 409);
  await on.query("delete from adhira.property_items where property_id = $1", [id]);
  for (const item of wanted)
    await on.query("insert into adhira.property_items values ($1, $2)", [id, item]);
}

async function slugFree(on: Db, id: string, slug: string) {
  const taken = await on.query(
    "select 1 from adhira.properties where id <> $1 and (slug = $2 or live->>'slug' = $2 or scheduled->'data'->>'slug' = $2)",
    [id, slug],
  );
  if (taken.length)
    throw new AdminError(`Another property already uses the web address name "${slug}".`, 409);
}

const conflict = () =>
  new AdminError(
    "Someone else saved this while you were editing. Reload to see their version, then make your change again.",
    409,
  );

export async function saveDraft(
  on: Db,
  actor: Actor,
  kind: Kind,
  id: string,
  input: unknown,
  version: number,
) {
  known(kind, id);
  const perm = permOf(kind, id);
  const seoOnly = kind === "properties" && !actor.can("properties.edit");
  if (seoOnly) actor.need("propertySeo.edit");
  else actor.need(`${perm}.edit`);
  const data = parse(kind, id, input, true);
  return on.tx(async (tx) => {
    const before = await load(tx, kind, id, true);
    if (before.version !== version) throw conflict();
    if (before.status === "trashed" || before.status === "archived")
      throw new AdminError("Restore it before editing.", 409);
    if (
      seoOnly &&
      Object.keys(data).some(
        (k) =>
          !PROPERTY_SEO_KEYS.includes(k) &&
          JSON.stringify(data[k]) !== JSON.stringify(before.draft[k]),
      )
    )
      throw new AdminError("Your role can only change the SEO fields of a property.", 403);
    if (kind === "properties") {
      await slugFree(tx, id, data["slug"] as string);
      await linkItems(tx, id, [data, before.live, before.scheduled?.data ?? null]);
      await tx.query("update adhira.properties set slug = $2, name = $3 where id = $1", [
        id,
        data["slug"],
        data["name"],
      ]);
    }
    if (kind === "articles")
      await tx.query("update adhira.articles set name = $2 where id = $1", [id, data["title"]]);
    await tx.query(
      `update adhira.${kind} set draft = $2::text::jsonb, version = version + 1, updated_at = now(), updated_by = $3 where id = $1`,
      [id, json(data), actor.email],
    );
    await saveRevision(
      tx,
      kind,
      id,
      "Draft saved",
      data,
      await draftImages(tx, kind, id, data),
      actor.email,
    );
    const d = difference(before.draft, data);
    await audit(
      tx,
      actor,
      "draft saved",
      kind,
      id,
      `Edited ${titleOf(kind, { ...before, name: (data["name"] ?? data["title"]) as string })}`,
      d.before,
      d.after,
    );
    return load(tx, kind, id);
  });
}

/** What must be true before visitors may see it. */
async function readyToPublish(on: Db, kind: Kind, id: string, data: Values) {
  parse(kind, id, data);
  const { draft } = await readState(on);
  const has = (slot: string) => Boolean(draft[slot]?.length || slotFor(slot)?.builtIn.length);
  if (kind === "properties" && !has(`project.${id}.cover`))
    throw new AdminError("Add a cover image before publishing.", 409);
  if (kind === "documents")
    for (const f of DOCS[id as DocKey].fields)
      if (f.slot)
        for (const item of data[f.key] as { id: string; on: boolean; name?: string }[])
          if (item.on && !has(f.slot.replace("{id}", item.id)))
            throw new AdminError(
              `"${item.name ?? "An entry"}" has no image yet. Add one or turn the entry off.`,
              409,
            );
}

const media = (on: Db, actor: Actor) =>
  new MediaService(new DbStore(on), actor.email || actor.name);

async function goLive(
  tx: Db,
  actor: Actor,
  kind: Kind,
  before: Entry,
  snap: Snapshot,
  until: string | null,
) {
  const { id } = before;
  let old: Snapshot | null = null;
  if (kind === "documents" && until && before.live) {
    // Remembered, so the previous content comes back when this one expires.
    const now = await readState(tx);
    old = {
      data: before.live,
      images: Object.fromEntries(
        Object.keys(snap.images).map((s) => [
          s,
          now.live[s] && now.published[s] ? { items: now.live[s], photos: now.published[s] } : null,
        ]),
      ),
    };
  }
  await tx.query(
    `update adhira.${kind} set live = $2::text::jsonb, scheduled = null, publish_at = null, unpublish_at = $3::text::timestamptz,
       fallback = $4::text::jsonb, published_at = now(), published_by = $5, version = version + 1
       ${kind === "documents" ? "" : ", status = 'published'"} where id = $1`,
    [id, json(snap.data), until, json(old), actor.email || actor.name],
  );
  await updateState(tx, (now) =>
    applyPatch(now, snap.images, actor.email || actor.name, actor !== SYSTEM),
  );
  await saveRevision(
    tx,
    kind,
    id,
    "Published",
    snap.data,
    Object.fromEntries(Object.entries(snap.images).flatMap(([s, v]) => (v ? [[s, v.items]] : []))),
    actor.email || actor.name,
  );
  if (kind === "properties" && before.live && before.live["slug"] !== snap.data["slug"]) {
    // Links people already shared keep working.
    const [from, to] = [before.live["slug"], snap.data["slug"]].map(
      (s) => `/?project=${String(s)}`,
    );
    await tx.query("delete from adhira.redirects where source = $1", [to]);
    await tx.query("update adhira.redirects set target = $2 where target = $1", [from, to]);
    await tx.query(
      `insert into adhira.redirects (source, target, note, created_by) values ($1, $2, 'Web address name changed', $3)
       on conflict (source) where deleted_at is null do update set target = excluded.target, active = true`,
      [from, to, actor.email || actor.name],
    );
  }
  const d = difference(before.live, snap.data);
  const title = titleOf(kind, before);
  await audit(tx, actor, "published", kind, id, `Published ${title}`, d.before, d.after);
  await notifyWho(tx, `${permOf(kind, id)}.publish`, actor.id, {
    kind: "published",
    title: `${title} was published`,
    body: `By ${actor.name}`,
    link: linkTo(kind, id),
  });
}

export const linkTo = (kind: Kind, id: string) =>
  kind === "documents" ? `content:${id}` : `${kind}:${id}`;

export async function publish(on: Db, actor: Actor, kind: Kind, id: string, version: number) {
  known(kind, id);
  actor.need(`${permOf(kind, id)}.publish`);
  const entry = await load(on, kind, id);
  if (entry.version !== version) throw conflict();
  if (entry.status === "trashed" || entry.status === "archived")
    throw new AdminError("Restore it before publishing.", 409);
  await readyToPublish(on, kind, id, entry.draft);
  // Image files are copied first, outside the transaction: slow, and harmless if it stops here.
  const images = await media(on, actor).prepare(slotsOf(kind, id, entry.draft));
  return on.tx(async (tx) => {
    const before = await load(tx, kind, id, true);
    if (before.version !== version) throw conflict();
    await goLive(
      tx,
      actor,
      kind,
      before,
      { data: before.draft, images },
      before.publish_at ? null : before.unpublish_at,
    );
    return load(tx, kind, id);
  });
}

export async function schedule(
  on: Db,
  actor: Actor,
  kind: Kind,
  id: string,
  version: number,
  publishAt: string | null,
  unpublishAt: string | null,
) {
  known(kind, id);
  actor.need(`${permOf(kind, id)}.publish`);
  const now = Date.now();
  if (!publishAt && !unpublishAt) throw new AdminError("Choose a start or an end time.");
  if (publishAt && Date.parse(publishAt) <= now)
    throw new AdminError("The start time has already passed. Publish now instead.");
  if (
    unpublishAt &&
    Date.parse(unpublishAt) <= Math.max(now, publishAt ? Date.parse(publishAt) : 0)
  )
    throw new AdminError("The end time must be later than the start.");
  const entry = await load(on, kind, id);
  if (entry.version !== version) throw conflict();
  if (entry.status === "trashed" || entry.status === "archived")
    throw new AdminError("Restore it first.", 409);
  let snap: Snapshot | null = null;
  if (publishAt) {
    await readyToPublish(on, kind, id, entry.draft);
    snap = {
      data: entry.draft,
      images: await media(on, actor).prepare(slotsOf(kind, id, entry.draft)),
    };
  } else if (kind === "documents")
    throw new AdminError("Choose a start time. When it ends, the content shown before comes back.");
  else if (!entry.live) throw new AdminError("Publish it, or choose a start time too.");
  return on.tx(async (tx) => {
    const before = await load(tx, kind, id, true);
    if (before.version !== version) throw conflict();
    await tx.query(
      `update adhira.${kind} set scheduled = $2::text::jsonb, publish_at = $3::text::timestamptz, unpublish_at = $4::text::timestamptz,
         version = version + 1, updated_by = $5, updated_at = now()
         ${kind === "documents" ? "" : ", status = case when live is null then 'scheduled' else status end"} where id = $1`,
      [id, json(snap), publishAt, unpublishAt, actor.email],
    );
    await audit(tx, actor, "scheduled", kind, id, `Scheduled ${titleOf(kind, before)}`, null, {
      publishAt,
      unpublishAt,
    });
    return load(tx, kind, id);
  });
}

export async function cancelSchedule(on: Db, actor: Actor, kind: Kind, id: string) {
  known(kind, id);
  actor.need(`${permOf(kind, id)}.publish`);
  return on.tx(async (tx) => {
    const before = await load(tx, kind, id, true);
    await tx.query(
      `update adhira.${kind} set scheduled = null, publish_at = null, unpublish_at = null, fallback = null, version = version + 1
         ${kind === "documents" ? "" : ", status = case when status = 'scheduled' then 'draft' else status end"} where id = $1`,
      [id],
    );
    await audit(
      tx,
      actor,
      "schedule cancelled",
      kind,
      id,
      `Cancelled the schedule of ${titleOf(kind, before)}`,
    );
    return load(tx, kind, id);
  });
}

export async function discardDraft(on: Db, actor: Actor, kind: Kind, id: string) {
  known(kind, id);
  actor.need(`${permOf(kind, id)}.edit`);
  return on.tx(async (tx) => {
    const before = await load(tx, kind, id, true);
    if (!before.live)
      throw new AdminError(
        "Nothing has been published yet, so there is nothing to go back to.",
        409,
      );
    const live = before.live;
    await setDraft(tx, kind, id, live, null, actor);
    await audit(
      tx,
      actor,
      "draft discarded",
      kind,
      id,
      `Discarded changes to ${titleOf(kind, before)}`,
    );
    return load(tx, kind, id);
  });
}

/** `images` null means the ones visitors see now. */
async function setDraft(
  tx: Db,
  kind: Kind,
  id: string,
  data: Values,
  images: Placements | null,
  actor: Actor,
) {
  const before = await load(tx, kind, id);
  if (kind === "properties") {
    await slugFree(tx, id, data["slug"] as string);
    await linkItems(tx, id, [data, before.live, before.scheduled?.data ?? null]);
    await tx.query("update adhira.properties set slug = $2, name = $3 where id = $1", [
      id,
      data["slug"],
      data["name"],
    ]);
  }
  if (kind === "articles")
    await tx.query("update adhira.articles set name = $2 where id = $1", [id, data["title"]]);
  await tx.query(
    `update adhira.${kind} set draft = $2::text::jsonb, version = version + 1, updated_at = now(), updated_by = $3 where id = $1`,
    [id, json(data), actor.email],
  );
  const slots = new Set([...slotsOf(kind, id, data), ...slotsOf(kind, id, before.draft)]);
  await updateState(tx, (now) => {
    const draft = { ...now.draft };
    for (const s of slots) {
      const items = (images ?? now.live)[s];
      if (items) draft[s] = items;
      else delete draft[s];
    }
    return { draft };
  });
}

export async function listRevisions(on: Db, actor: Actor, kind: Kind, id: string) {
  known(kind, id);
  actor.need(`${permOf(kind, id)}.view`);
  return rows(
    on,
    `select ${asJson("r")} from adhira.revisions r where kind = $1 and record_id = $2 order by at desc limit ${KEEP_REVISIONS}`,
    [kind, id],
  );
}

/** Brings an older version back as a draft, to be checked and then published. */
export async function restoreRevision(
  on: Db,
  actor: Actor,
  kind: Kind,
  id: string,
  revision: string,
) {
  known(kind, id);
  actor.need(`${permOf(kind, id)}.edit`);
  return on.tx(async (tx) => {
    const before = await load(tx, kind, id, true);
    const [r] = await tx.query<{ data: { data: Values; images: Placements }; at: string }>(
      "select data, at::text from adhira.revisions where id = $1::text::uuid and kind = $2 and record_id = $3",
      [revision, kind, id],
    );
    if (!r) throw new AdminError("That saved version no longer exists.", 404);
    const data = parse(kind, id, complete(kind, id, r.data.data), true);
    // Images archived since then are needed again.
    const ids = Object.values(r.data.images).flatMap((items) => items.map((i) => i.mediaId));
    await tx.query(
      `update adhira.media_assets set data = jsonb_set(data, '{status}', '"ready"') where id = any($1::uuid[]) and data->>'status' = 'archived'`,
      [ids],
    );
    await setDraft(tx, kind, id, data, r.data.images, actor);
    await audit(
      tx,
      actor,
      "version restored",
      kind,
      id,
      `Restored an earlier version of ${titleOf(kind, before)} as a draft`,
    );
    return load(tx, kind, id);
  });
}

/* ---- Properties and articles ---- */

type Catalog = Exclude<Kind, "documents">;

export async function createEntry(
  on: Db,
  actor: Actor,
  kind: Catalog,
  input: { name: string; from?: string },
) {
  actor.need(`${kind}.create`);
  const name = input.name.trim();
  if (name.length < 2 || name.length > 80)
    throw new AdminError("Enter a title of 2 to 80 characters.");
  return on.tx(async (tx) => {
    const source = input.from ? await load(tx, kind, input.from) : null;
    const base = slugify(name) || cleanId();
    const [clash] = await tx.query(
      kind === "properties"
        ? "select 1 from adhira.properties where slug = $1 or id = $1 or live->>'slug' = $1"
        : "select 1 from adhira.articles where slug = $1 or id = $1",
      [base],
    );
    const id = clash ? `${base.slice(0, 70)}-${cleanId()}` : base;
    const data: Values = {
      ...emptyValues(fieldsOf(kind, id)),
      ...(kind === "properties"
        ? {
            onRequest: true,
            currency: "INR",
            unit: "sq.ft",
            deal: "Sale",
            onMap: true,
            index: true,
            sitemap: true,
            state: "Maharashtra",
            country: "India",
          }
        : {}),
      ...source?.draft,
      ...(kind === "properties"
        ? { name, slug: id, reference: "", rera: source ? "" : "", reraChecked: false }
        : { title: name, cardTitle: "" }),
    };
    await tx.query(
      `insert into adhira.${kind} (id, slug, name, position, draft, created_by, updated_by)
       values ($1, $1, $2, (select coalesce(max(position), 0) + 1 from adhira.${kind}), $3::text::jsonb, $4, $4)`,
      [id, name, json(data), actor.email],
    );
    if (kind === "properties") {
      await linkItems(tx, id, [data]);
      if (source)
        await updateState(tx, ({ draft }) => ({
          draft: {
            ...draft,
            ...Object.fromEntries(
              ["cover", "extras", "thumb", "social"].flatMap((p) => {
                const items = draft[`project.${source.id}.${p}`];
                return items ? [[`project.${id}.${p}`, items]] : [];
              }),
            ),
          },
        }));
    }
    await audit(
      tx,
      actor,
      source ? "duplicated" : "created",
      kind,
      id,
      source ? `Copied ${titleOf(kind, source)} as ${name}` : `Created ${name}`,
    );
    return load(tx, kind, id);
  });
}

export const ENTRY_ACTIONS = [
  "unpublish",
  "archive",
  "restore",
  "trash",
  "untrash",
  "purge",
] as const;
export type EntryAction = (typeof ENTRY_ACTIONS)[number];

const NEEDS: Record<EntryAction, string> = {
  unpublish: "publish",
  archive: "archive",
  restore: "archive",
  trash: "delete",
  untrash: "delete",
  purge: "purge",
};
const DONE: Record<EntryAction, string> = {
  unpublish: "unpublished",
  archive: "archived",
  restore: "restored",
  trash: "moved to trash",
  untrash: "restored from trash",
  purge: "deleted forever",
};

export async function entryAction(
  on: Db,
  actor: Actor,
  kind: Catalog,
  id: string,
  action: EntryAction,
  confirm = "",
) {
  actor.need(`${kind}.${NEEDS[action]}`);
  await on.tx(async (tx) => {
    const e = await load(tx, kind, id, true);
    const title = titleOf(kind, e);
    const from = e.status;
    const bad = (message: string) => {
      throw new AdminError(message, 409);
    };
    const hide =
      "live = null, scheduled = null, publish_at = null, unpublish_at = null, version = version + 1, updated_at = now(), updated_by = $2";
    if (action === "purge") {
      if (from !== "trashed") bad("Move it to the trash first.");
      if (confirm.trim() !== e.name) throw new AdminError("Type the exact title to confirm.");
      if (kind === "properties") {
        const used = await tx.query(
          "select 1 from adhira.deals where property_id = $1 union all select 1 from adhira.leads where property_id = $1 union all select 1 from adhira.visits where property_id = $1 limit 1",
          [id],
        );
        if (used.length)
          bad(
            "Leads, visits or deals still refer to this property. Keep it in the trash so their history stays complete.",
          );
        await updateState(tx, (now) => {
          const drop = (p: Placements) =>
            Object.fromEntries(Object.entries(p).filter(([s]) => !s.startsWith(`project.${id}.`)));
          return {
            draft: drop(now.draft),
            live: drop(now.live),
            published: Object.fromEntries(
              Object.entries(now.published).filter(([s]) => !s.startsWith(`project.${id}.`)),
            ),
          };
        });
      }
      await tx.query("delete from adhira.revisions where kind = $1 and record_id = $2", [kind, id]);
      await tx.query(`delete from adhira.${kind} where id = $1`, [id]);
      await audit(tx, actor, DONE[action], kind, id, `Deleted ${title} forever`, {
        name: e.name,
        data: e.draft,
      });
      return;
    }
    if (action === "unpublish") {
      if (from !== "published") bad("It is not published.");
      await tx.query(`update adhira.${kind} set status = 'draft', ${hide} where id = $1`, [
        id,
        actor.email,
      ]);
    } else if (action === "archive") {
      if (from === "archived" || from === "trashed") bad("It is already archived or in the trash.");
      await tx.query(`update adhira.${kind} set status = 'archived', ${hide} where id = $1`, [
        id,
        actor.email,
      ]);
    } else if (action === "restore") {
      if (from !== "archived") bad("It is not archived.");
      await tx.query(
        `update adhira.${kind} set status = 'draft', version = version + 1, updated_by = $2 where id = $1`,
        [id, actor.email],
      );
    } else if (action === "trash") {
      if (from === "trashed") bad("It is already in the trash.");
      await tx.query(
        `update adhira.${kind} set before_trash = status, status = 'trashed', ${hide} where id = $1`,
        [id, actor.email],
      );
    } else {
      if (from !== "trashed") bad("It is not in the trash.");
      // Comes back as a draft: publishing again is always a deliberate step.
      await tx.query(
        `update adhira.${kind} set status = case when before_trash = 'archived' then 'archived' else 'draft' end, before_trash = null, version = version + 1, updated_by = $2 where id = $1`,
        [id, actor.email],
      );
    }
    await audit(tx, actor, DONE[action], kind, id, `${title} was ${DONE[action]}`, {
      status: from,
    });
    if (action === "unpublish")
      await notifyWho(tx, `${kind}.publish`, actor.id, {
        kind: "unpublished",
        title: `${title} was moved back to draft`,
        body: `By ${actor.name}`,
        link: linkTo(kind, id),
      });
  });
}

/** Settings that take effect at once and are separate from the text: sold, hidden, featured, order. */
export type Flags = Partial<{
  availability: string;
  visible: boolean;
  featured: boolean;
  featured_from: string | null;
  featured_until: string | null;
  manager_id: string | null;
}>;
export async function setFlags(on: Db, actor: Actor, id: string, flags: Flags) {
  actor.need("properties.edit");
  if (
    "visible" in flags ||
    "featured" in flags ||
    "featured_from" in flags ||
    "featured_until" in flags
  )
    actor.need("properties.publish");
  if (
    flags.availability !== undefined &&
    !(AVAILABILITY as readonly string[]).includes(flags.availability)
  )
    throw new AdminError("That availability does not exist.");
  await on.tx(async (tx) => {
    const before = await load(tx, "properties", id, true);
    const cast: Record<string, string> = {
      availability: "",
      visible: "::boolean",
      featured: "::boolean",
      featured_from: "::text::timestamptz",
      featured_until: "::text::timestamptz",
      manager_id: "::text::uuid",
    };
    const keys = Object.keys(flags).filter((k) => k in cast) as (keyof Flags)[];
    if (!keys.length) throw new AdminError("Nothing to change.");
    await tx.query(
      `update adhira.properties set ${keys.map((k, i) => `${k} = $${i + 2}${cast[k]}`).join(", ")}, updated_at = now() where id = $1`,
      [id, ...keys.map((k) => flags[k] ?? null)],
    );
    await audit(
      tx,
      actor,
      "settings changed",
      "properties",
      id,
      `Changed ${keys.join(", ").replaceAll("_", " ")} of ${titleOf("properties", before)}`,
      Object.fromEntries(keys.map((k) => [k, before[k]])),
      flags as Row,
    );
  });
}

export async function reorder(on: Db, actor: Actor, kind: Catalog, ids: string[]) {
  actor.need(`${kind}.publish`);
  await on.tx(async (tx) => {
    for (const [i, id] of ids.entries())
      await tx.query(`update adhira.${kind} set position = $2 where id = $1`, [id, i]);
    await audit(tx, actor, "reordered", kind, "", `Changed the order of ${kind}`, null, {
      order: ids,
    });
  });
}

/* ---- Schedules ---- */

/**
 * Applies schedules whose time has come. Called by the server whenever the website or the panel is
 * read, so a schedule takes effect with the first visit after its time and needs no paid timer.
 */
export async function runDue(on: Db) {
  const due = await on.query<{ kind: Kind; id: string }>(
    (["documents", "properties", "articles"] as const)
      .map(
        (k) =>
          `select '${k}' as kind, id from adhira.${k} where publish_at <= now() or unpublish_at <= now()`,
      )
      .join(" union all "),
  );
  for (const { kind, id } of due) {
    try {
      await on.tx(async (tx) => {
        const e = await load(tx, kind, id, true);
        const past = (t: string | null) => t !== null && Date.parse(t) <= Date.now();
        if (past(e.publish_at)) {
          if (!e.scheduled) throw new Error("no content was saved with the schedule");
          await goLive(tx, SYSTEM, kind, e, e.scheduled, e.unpublish_at);
        } else if (past(e.unpublish_at)) {
          if (kind === "documents") {
            if (e.fallback) await goLive(tx, SYSTEM, kind, e, e.fallback, null);
            else
              await tx.query("update adhira.documents set unpublish_at = null where id = $1", [id]);
          } else {
            await tx.query(
              `update adhira.${kind} set status = 'draft', live = null, unpublish_at = null, version = version + 1 where id = $1`,
              [id],
            );
            await audit(
              tx,
              SYSTEM,
              "unpublished",
              kind,
              id,
              `${titleOf(kind, e)} reached its end date`,
            );
          }
        }
      });
    } catch (error) {
      console.error("Scheduled publishing failed", kind, id, error);
      await on.query(
        `update adhira.${kind} set publish_at = null, scheduled = null${kind === "documents" ? "" : ", status = case when status = 'scheduled' then 'draft' else status end"} where id = $1`,
        [id],
      );
      await notifyWho(on, `${permOf(kind, id)}.publish`, "", {
        kind: "failed",
        title: "A scheduled publication failed",
        body: `${kind === "documents" ? DOCS[id as DocKey].title : id} was not published. Open it and publish by hand.`,
        link: linkTo(kind, id),
      });
    }
  }
  return due.length;
}

export { notify };
export type { Docs };
