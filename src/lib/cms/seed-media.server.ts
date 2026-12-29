import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { adminMode, env } from "@/lib/media/config.server";
import type { MediaAsset } from "@/lib/media/types";
import { json, type Db } from "./db.server";

/** Brings in images added with the earlier image-only panel, which kept its lists in files. The files stay. */
export async function importLocalMedia(tx: Db) {
  if (adminMode() !== "local") return;
  const root = resolve(env("MEDIA_DIR") ?? ".data/media");
  const read = async (file: string) => JSON.parse(await readFile(file, "utf8")) as unknown;
  const names = await readdir(resolve(root, "assets")).catch(() => []);
  for (const name of names.filter((n) => n.endsWith(".json"))) {
    const a = (await read(resolve(root, "assets", name))) as MediaAsset;
    await tx.query(
      "insert into adhira.media_assets values ($1, $2, $3::text::jsonb) on conflict do nothing",
      [a.id, a.createdAt, json(a)],
    );
  }
  const state = (await read(resolve(root, "state.json")).catch(() => ({}))) as Record<
    string,
    unknown
  >;
  for (const key of ["draft", "live", "published", "revisions"])
    if (state[key])
      await tx.query(
        "insert into adhira.media_state values ($1, $2::text::jsonb) on conflict do nothing",
        [key, json(state[key])],
      );
}
