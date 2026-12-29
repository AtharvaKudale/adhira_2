import {
  EMPTY_STATE,
  fileStore,
  type Files,
  type State,
  type Store,
} from "@/lib/media/store.server";
import type { MediaAsset } from "@/lib/media/types";
import { json, type Db } from "./db.server";

const KEYS = ["draft", "live", "published", "revisions"] as const;

export async function readState(on: Db, lock = false): Promise<State> {
  const found = await on.query<{ key: string; value: never }>(
    `select key, value from adhira.media_state where key = any($1)${lock ? " for update" : ""}`,
    [[...KEYS]],
  );
  return {
    ...EMPTY_STATE,
    ...(Object.fromEntries(found.map((r) => [r.key, r.value])) as Partial<State>),
  };
}

export async function updateState(tx: Db, change: (now: State) => Partial<State>) {
  // The lock also covers the first save, when there is no row to lock yet.
  await tx.query("select pg_advisory_xact_lock(7234803)");
  for (const [key, value] of Object.entries(change(await readState(tx))))
    await tx.query(
      "insert into adhira.media_state values ($1, $2::text::jsonb) on conflict (key) do update set value = excluded.value",
      [key, json(value)],
    );
}

/** Image lists in the database, image files in whichever storage the server uses. */
export class DbStore implements Store {
  constructor(
    private readonly on: Db,
    private readonly files: Files = fileStore(),
  ) {}
  get name() {
    return this.files.name;
  }
  async listAssets() {
    return (
      await this.on.query<{ data: MediaAsset }>(
        "select data from adhira.media_assets order by created_at desc, id",
      )
    ).map((r) => r.data);
  }
  async getAsset(id: string) {
    if (!/^[\da-f-]{36}$/i.test(id)) return null;
    const [r] = await this.on.query<{ data: MediaAsset }>(
      "select data from adhira.media_assets where id = $1::text::uuid",
      [id],
    );
    return r?.data ?? null;
  }
  async saveAsset(a: MediaAsset) {
    await this.on.query(
      "insert into adhira.media_assets values ($1::text::uuid, $2::text::timestamptz, $3::text::jsonb) on conflict (id) do update set data = excluded.data",
      [a.id, a.createdAt, json(a)],
    );
  }
  async removeAsset(id: string) {
    await this.on.query("delete from adhira.media_assets where id = $1::text::uuid", [id]);
  }
  getState() {
    return readState(this.on);
  }
  updateState(change: (now: State) => Partial<State>) {
    return this.on.tx((tx) => updateState(tx, change));
  }
  async usedElsewhere(id: string) {
    const like = `%${id}%`;
    const [r] = await this.on.query<{ used: boolean }>(
      `select exists (select 1 from adhira.revisions where data::text like $1)
        or exists (select 1 from adhira.documents where scheduled::text like $1 or fallback::text like $1)
        or exists (select 1 from adhira.properties where scheduled::text like $1 or fallback::text like $1)
        or exists (select 1 from adhira.users where photo = $2) as used`,
      [like, id],
    );
    return r?.used ?? false;
  }
  put: Files["put"] = (...a) => this.files.put(...a);
  get: Files["get"] = (...a) => this.files.get(...a);
  remove: Files["remove"] = (...a) => this.files.remove(...a);
  publicUrl: Files["publicUrl"] = (key) => this.files.publicUrl(key);
  uploadTarget: Files["uploadTarget"] = (...a) => this.files.uploadTarget(...a);
}
