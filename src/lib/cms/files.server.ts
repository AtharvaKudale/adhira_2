import { AdminError } from "@/lib/media/config.server";
import { fileStore } from "@/lib/media/store.server";
import { audit, type Actor } from "./auth.server";
import { asJson, rows, type Db } from "./db.server";
import { find } from "./records.server";

/* Private documents: brochures, agreements, floor plans as PDF. Never given a public address. */

// Vercel refuses larger requests before they reach this code.
const MAX = 4 * 1024 * 1024;
const TYPES: Record<string, [string, (b: Buffer) => boolean]> = {
  pdf: ["application/pdf", (b) => b.subarray(0, 5).toString("latin1") === "%PDF-"],
  jpg: ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8],
  jpeg: ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8],
  png: ["image/png", (b) => b.subarray(1, 4).toString("latin1") === "PNG"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    (b) => b.subarray(0, 2).toString("latin1") === "PK",
  ],
  xlsx: [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    (b) => b.subarray(0, 2).toString("latin1") === "PK",
  ],
};
export const OWNERS = ["property", "customer", "deal"] as const;
type Owner = (typeof OWNERS)[number];

/** A document is only as visible as the record it belongs to. */
async function allowed(on: Db, actor: Actor, kind: Owner, id: string, write: boolean) {
  if (kind === "property") {
    actor.need(write ? "documents.create" : "documents.view");
    if (!(await on.query("select 1 from adhira.properties where id = $1", [id])).length)
      throw new AdminError("That property does not exist.", 404);
  } else {
    const key = kind === "customer" ? "customers" : "deals";
    actor.need(`${key}.${write ? "edit" : "view"}`);
    await find(on, actor, key, id);
  }
}

export async function listFiles(on: Db, actor: Actor, kind: Owner, id: string) {
  await allowed(on, actor, kind, id, false);
  return rows(
    on,
    `select ${asJson("f", " - 'key'")} from adhira.files f where owner_kind = $1 and owner_id = $2 order by at desc`,
    [kind, id],
  );
}

export async function addFile(
  on: Db,
  actor: Actor,
  kind: Owner,
  id: string,
  name: string,
  request: Request,
) {
  await allowed(on, actor, kind, id, true);
  const clean = name
    .replace(/[^\p{L}\p{N}\p{M} ._()-]/gu, "")
    .slice(-120)
    .trim();
  const ext = clean.split(".").at(-1)?.toLowerCase() ?? "";
  const type = Object.hasOwn(TYPES, ext) ? TYPES[ext] : undefined;
  if (!type) throw new AdminError("Choose a PDF, Word, Excel, JPG or PNG file.", 415);
  if (Number(request.headers.get("content-length") ?? 0) > MAX)
    throw new AdminError("The file is larger than 4 MB.", 413);
  const data = Buffer.from(await request.arrayBuffer());
  if (data.length > MAX) throw new AdminError("The file is larger than 4 MB.", 413);
  if (!data.length || !type[1](data))
    throw new AdminError("The file is empty, or is not what its name says.", 415);
  const key = `documents/${crypto.randomUUID()}`;
  await fileStore().put("private", key, data, type[0]);
  const [r] = await on.query<{ id: string }>(
    "insert into adhira.files (owner_kind, owner_id, name, type, size, key, by) values ($1, $2, $3, $4, $5, $6, $7) returning id::text",
    [kind, id, clean, type[0], data.length, key, actor.name],
  );
  await audit(on, actor, "uploaded", "documents", r!.id, `Added the document ${clean}`);
  return { id: r!.id };
}

async function row(on: Db, id: string) {
  const [f] = await on.query<{
    owner_kind: Owner;
    owner_id: string;
    name: string;
    type: string;
    key: string;
  }>("select owner_kind, owner_id, name, type, key from adhira.files where id::text = $1", [id]);
  if (!f) throw new AdminError("That document does not exist.", 404);
  return f;
}
export async function readFile(on: Db, actor: Actor, id: string) {
  const f = await row(on, id);
  await allowed(on, actor, f.owner_kind, f.owner_id, false);
  const data = await fileStore().get("private", f.key);
  if (!data) throw new AdminError("The file is missing from storage.", 404);
  await audit(on, actor, "downloaded", "documents", id, `Opened the document ${f.name}`);
  return { data, type: f.type, name: f.name };
}
export async function removeFile(on: Db, actor: Actor, id: string) {
  const f = await row(on, id);
  if (f.owner_kind === "property") actor.need("documents.delete");
  await allowed(on, actor, f.owner_kind, f.owner_id, f.owner_kind !== "property");
  await on.query("delete from adhira.files where id::text = $1", [id]);
  await fileStore().remove("private", f.key);
  await audit(on, actor, "deleted", "documents", id, `Deleted the document ${f.name}`);
}
