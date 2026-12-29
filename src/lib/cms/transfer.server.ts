import { AdminError } from "@/lib/media/config.server";
import { normalisePhone } from "@/lib/enquiry";
import { audit, type Actor } from "./auth.server";
import { PROPERTY_FIELDS, slugify, type MasterKind } from "./catalog";
import { parseCsv, toCsv } from "./csv";
import { rows, type Db, type Row } from "./db.server";
import { emptyValue, optionLabel, optionValue, type Field, type Values } from "./fields";
import { createEntry, load, saveDraft } from "./publish.server";
import { save } from "./records.server";
import { PRIORITIES, SOURCES, STAGES } from "./resources";

const FLAT = PROPERTY_FIELDS.filter((f) => !["items", "table", "image"].includes(f.kind));

export async function exportProperties(on: Db, actor: Actor, ids?: string[]) {
  actor.need("properties.export");
  const names = new Map(
    (await on.query<{ id: string; name: string }>("select id, name from adhira.master_items")).map(
      (r) => [r.id, r.name],
    ),
  );
  const list = await rows(
    on,
    "select to_jsonb(p) as row from adhira.properties p where status <> 'trashed' and ($1::text[] is null or id = any($1::text[])) order by position",
    [ids?.length ? ids : null],
  );
  const show = (f: Field, v: unknown) =>
    f.from
      ? (Array.isArray(v) ? v : v ? [v] : []).map((x) => names.get(x as string) ?? "").join("; ")
      : Array.isArray(v)
        ? v.join("; ")
        : typeof v === "boolean"
          ? v
            ? "Yes"
            : "No"
          : v;
  await audit(on, actor, "exported", "properties", "", `Exported ${list.length} properties`);
  return toCsv(
    ["Status", "Availability", ...FLAT.map((f) => f.label)],
    list.map((r) => [
      r["status"],
      r["availability"],
      ...FLAT.map((f) => show(f, (r["draft"] as Values)[f.key])),
    ]),
  );
}

type Problem = { row: number; message: string };

/**
 * Reads a file made by the export, or one with the same column names. `commit` false only checks.
 * Properties always arrive as drafts, so nothing from a file goes public by itself.
 */
export async function importFile(
  on: Db,
  actor: Actor,
  what: "properties" | "leads",
  text: string,
  commit: boolean,
) {
  actor.need(`${what}.import`);
  if (text.length > 2_000_000) throw new AdminError("The file is larger than 2 MB.");
  const [header, ...body] = parseCsv(text);
  if (!header || !body.length) throw new AdminError("The file has no rows.");
  if (body.length > 500) throw new AdminError("Import up to 500 rows at a time.");
  const at = (label: string) =>
    header.findIndex((h) => h.trim().toLowerCase() === label.toLowerCase());
  const problems: Problem[] = [];
  let ready = 0;
  let saved = 0;
  const unprotect = (v: string) => v.trim().replace(/^'(?=[=+\-@])/, "");

  if (what === "leads") {
    if (at("Name") < 0) throw new AdminError('The file needs a "Name" column.');
    const cols = [
      ["Name", "name"],
      ["Phone", "phone"],
      ["Email", "email"],
      ["Stage", "stage"],
      ["Priority", "priority"],
      ["Source", "source"],
      ["Message", "message"],
      ["Preferred locations", "locations"],
      ["Requirements", "requirements"],
      ["Other interest", "interest"],
      ["Tags", "tags"],
    ] as const;
    const seen = new Set(
      (
        await on.query<{ p: string }>(
          "select phone as p from adhira.leads where deleted_at is null",
        )
      ).map((r) => normalisePhone(r.p) ?? r.p),
    );
    for (const [i, r] of body.entries()) {
      const v: Values = { stage: "New Enquiry", priority: "Medium", source: "Other" };
      for (const [label, key] of cols) {
        const raw = at(label) >= 0 ? unprotect(r[at(label)] ?? "") : "";
        if (raw)
          v[key] =
            key === "tags"
              ? raw
                  .split(/[,;]/)
                  .map((x) => x.trim())
                  .filter(Boolean)
              : raw;
      }
      const phone = v["phone"] ? normalisePhone(v["phone"] as string) : null;
      if (phone) v["phone"] = phone;
      const fail = !v["name"]
        ? "Name is missing"
        : !v["phone"] && !v["email"]
          ? "Phone or email is missing"
          : v["phone"] && !phone && !/^\+/.test(v["phone"] as string)
            ? "Phone number is not valid"
            : phone && seen.has(phone)
              ? "This phone number is already a lead"
              : !(STAGES as readonly unknown[]).includes(v["stage"])
                ? "Stage is not known"
                : !(PRIORITIES as readonly unknown[]).includes(v["priority"])
                  ? "Priority is not known"
                  : !(SOURCES as readonly unknown[]).includes(v["source"])
                    ? "Source is not known"
                    : null;
      if (fail) {
        problems.push({ row: i + 2, message: fail });
        continue;
      }
      if (phone) seen.add(phone);
      ready++;
      if (commit)
        try {
          await save(on, actor, "leads", null, v);
          saved++;
        } catch (e) {
          if (!(e instanceof AdminError)) throw e;
          problems.push({ row: i + 2, message: e.message });
        }
    }
  } else {
    if (at("Title") < 0) throw new AdminError('The file needs a "Title" column.');
    const items = await on.query<{ id: string; kind: MasterKind; name: string }>(
      "select id, kind, name from adhira.master_items where deleted_at is null",
    );
    const slugs = new Set(
      (await on.query<{ slug: string }>("select slug from adhira.properties")).map((r) => r.slug),
    );
    for (const [i, r] of body.entries()) {
      const v: Values = {};
      let fail = "";
      for (const f of FLAT) {
        const col = at(f.label);
        const raw = col >= 0 ? unprotect(r[col] ?? "") : "";
        if (!raw) {
          v[f.key] = emptyValue(f);
          continue;
        }
        if (f.from) {
          const kind = f.from.slice(7);
          const ids = raw
            .split(";")
            .map((x) => x.trim())
            .filter(Boolean)
            .map(
              (n) =>
                items.find((m) => m.kind === kind && m.name.toLowerCase() === n.toLowerCase())
                  ?.id ?? ((fail ||= `${f.label}: "${n}" is not in the list`), ""),
            );
          v[f.key] = f.kind === "refs" ? ids : ids[0];
        } else if (f.kind === "number") {
          v[f.key] = Number(raw.replaceAll(",", ""));
          if (Number.isNaN(v[f.key])) fail ||= `${f.label}: not a number`;
        } else if (f.kind === "bool") v[f.key] = /^(yes|true|1)$/i.test(raw);
        else if (f.kind === "lines")
          v[f.key] = raw
            .split(";")
            .map((x) => x.trim())
            .filter(Boolean);
        else if (f.kind === "select") {
          const o = f.options?.find((x) => optionLabel(x).toLowerCase() === raw.toLowerCase());
          if (!o) fail ||= `${f.label}: "${raw}" is not a choice`;
          else v[f.key] = optionValue(o);
        } else v[f.key] = raw;
      }
      const name = String(v["name"] ?? "");
      if (!name) fail ||= "Title is missing";
      const slug = (v["slug"] as string) || slugify(name);
      if (slugs.has(slug)) fail ||= `A property with the web address name "${slug}" already exists`;
      if (fail) {
        problems.push({ row: i + 2, message: fail });
        continue;
      }
      slugs.add(slug);
      ready++;
      if (commit) {
        try {
          await on.tx(async (tx) => {
            const e = await createEntry(tx, actor, "properties", { name });
            const fresh = await load(tx, "properties", e.id);
            await saveDraft(
              tx,
              actor,
              "properties",
              e.id,
              { ...fresh.draft, ...v, slug, facts: [] },
              fresh.version,
            );
          });
          saved++;
        } catch (e) {
          if (!(e instanceof AdminError)) throw e;
          problems.push({ row: i + 2, message: e.message });
        }
      }
    }
  }
  if (commit) await audit(on, actor, "imported", what, "", `Imported ${saved} ${what}`);
  return { rows: body.length, ready, saved, problems: problems.slice(0, 50) } satisfies Row;
}
