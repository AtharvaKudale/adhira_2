import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { AdminError, env } from "./config.server";
import type { MediaAsset, Placements, PublishedImages, Revision } from "./types";

/** `public` files have an open address. `private` holds originals and unpublished images. */
export type Bucket = "public" | "private";

export type State = {
  draft: Placements;
  live: Placements;
  published: PublishedImages;
  revisions: Revision[];
};

export type UploadTarget = { url: string; headers: Record<string, string> };

/** Everything the panel needs from a storage provider. */
export interface Store {
  readonly name: string;
  listAssets(): Promise<MediaAsset[]>;
  getAsset(id: string): Promise<MediaAsset | null>;
  saveAsset(asset: MediaAsset): Promise<void>;
  removeAsset(id: string): Promise<void>;
  getState(): Promise<State>;
  saveState(patch: Partial<State>): Promise<void>;
  put(bucket: Bucket, key: string, data: Buffer, type: string): Promise<void>;
  get(bucket: Bucket, key: string): Promise<Buffer | null>;
  remove(bucket: Bucket, key: string): Promise<void>;
  publicUrl(key: string): string;
  /** Where the browser sends the original file. */
  uploadTarget(assetId: string, key: string): Promise<UploadTarget>;
}

const EMPTY: State = { draft: {}, live: {}, published: {}, revisions: [] };
const KEY = /^[\w-]+(\/[\w-]+)*(\.[a-z0-9]+)?$/;

/** Files on this computer, for trying the panel without any account. */
export class LocalStore implements Store {
  readonly name = "This computer (test mode)";
  private readonly root = resolve(env("MEDIA_DIR") ?? ".data/media");
  private static queue: Promise<unknown> = Promise.resolve();

  private path(...parts: string[]) {
    const full = resolve(this.root, ...parts);
    if (!full.startsWith(this.root + sep)) throw new AdminError("Invalid file name.");
    return full;
  }
  private file(bucket: Bucket, key: string) {
    if (!KEY.test(key)) throw new AdminError("Invalid file name.");
    return this.path(bucket, key);
  }
  private assetFile(id: string) {
    if (!/^[\w-]+$/.test(id)) throw new AdminError("Invalid image id.");
    return this.path("assets", `${id}.json`);
  }
  /** Write then rename, so a crash never leaves a half-written file. */
  private async write(file: string, data: Buffer | string) {
    await mkdir(dirname(file), { recursive: true });
    const temp = `${file}.${crypto.randomUUID()}.tmp`;
    await writeFile(temp, data);
    await rename(temp, file);
  }
  private async json<T>(file: string): Promise<T | null> {
    const text = await readFile(file, "utf8").catch(() => null);
    return text === null ? null : (JSON.parse(text) as T);
  }

  async listAssets() {
    const names = await readdir(this.path("assets")).catch(() => []);
    const all = await Promise.all(
      names
        .filter((n) => n.endsWith(".json"))
        .map((n) => this.json<MediaAsset>(this.path("assets", n))),
    );
    return all.filter((a) => a !== null).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  getAsset(id: string) {
    return this.json<MediaAsset>(this.assetFile(id));
  }
  saveAsset(asset: MediaAsset) {
    return this.write(this.assetFile(asset.id), JSON.stringify(asset, null, 1));
  }
  removeAsset(id: string) {
    return rm(this.assetFile(id), { force: true });
  }
  async getState() {
    return { ...EMPTY, ...(await this.json<State>(this.path("state.json"))) };
  }
  saveState(patch: Partial<State>) {
    const next = LocalStore.queue.then(async () =>
      this.write(
        this.path("state.json"),
        JSON.stringify({ ...(await this.getState()), ...patch }, null, 1),
      ),
    );
    LocalStore.queue = next.catch(() => undefined);
    return next;
  }
  put(bucket: Bucket, key: string, data: Buffer) {
    return this.write(this.file(bucket, key), data);
  }
  get(bucket: Bucket, key: string) {
    return readFile(this.file(bucket, key)).catch(() => null);
  }
  remove(bucket: Bucket, key: string) {
    return rm(this.file(bucket, key), { force: true });
  }
  publicUrl(key: string) {
    return `/media/${key}`;
  }
  async uploadTarget(assetId: string) {
    return { url: `/api/admin/uploads/${assetId}/bytes`, headers: {} };
  }
}

const BUCKETS: Record<Bucket, string> = { public: "public-media", private: "site-media-private" };

/** Supabase database and storage, called as the signed-in staff member so row-level security applies. */
export class SupabaseStore implements Store {
  readonly name = "Supabase";
  private readonly base = env("SUPABASE_URL") ?? "";
  private readonly key = env("SUPABASE_PUBLISHABLE_KEY") ?? "";

  constructor(private readonly token: string | null) {}

  private async call(path: string, init: RequestInit = {}, timeout = 20_000): Promise<Response> {
    const headers = new Headers(init.headers);
    headers.set("apikey", this.key);
    if (this.token) headers.set("authorization", `Bearer ${this.token}`);
    let res: Response;
    try {
      res = await fetch(this.base + path, {
        ...init,
        headers,
        signal: AbortSignal.timeout(timeout),
      });
    } catch {
      throw new AdminError("Storage could not be reached. Nothing was changed.", 502);
    }
    if (!res.ok && res.status !== 404) {
      console.error(
        "Supabase",
        init.method ?? "GET",
        path.split("?")[0],
        res.status,
        (await res.clone().text()).slice(0, 300),
      );
      if (res.status === 401 || res.status === 403)
        throw new AdminError("Your account is not allowed to do that.", 403);
      if (res.status !== 400)
        throw new AdminError("Storage returned an error. Nothing was changed.", 502);
    }
    return res;
  }
  private async rows<T>(path: string, timeout?: number): Promise<T[]> {
    const res = await this.call(`/rest/v1/${path}`, {}, timeout);
    if (!res.ok)
      throw new AdminError("The image tables are missing in Supabase. See docs/IMAGES.md.", 503);
    return (await res.json()) as T[];
  }
  private async write(path: string, method: string, body?: unknown) {
    const res = await this.call(`/rest/v1/${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        prefer: "resolution=merge-duplicates,return=representation",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    // Row-level security filters rows silently, so an empty reply means nothing was written.
    if (!res.ok || ((await res.json()) as unknown[]).length === 0)
      throw new AdminError(
        "The change was not saved. Check that your account may edit images.",
        403,
      );
  }

  async listAssets() {
    return (
      await this.rows<{ data: MediaAsset }>("site_media?select=data&order=created_at.desc")
    ).map((r) => r.data);
  }
  async getAsset(id: string) {
    const rows = await this.rows<{ data: MediaAsset }>(
      `site_media?select=data&id=eq.${encodeURIComponent(id)}`,
    );
    return rows[0]?.data ?? null;
  }
  saveAsset(asset: MediaAsset) {
    return this.write("site_media", "POST", { id: asset.id, data: asset });
  }
  removeAsset(id: string) {
    return this.write(`site_media?id=eq.${encodeURIComponent(id)}`, "DELETE");
  }
  async getState() {
    const rows = await this.rows<{ key: keyof State; value: never }>(
      "site_image_state?select=key,value",
    );
    return {
      ...EMPTY,
      ...(Object.fromEntries(rows.map((r) => [r.key, r.value])) as Partial<State>),
    };
  }
  async saveState(patch: Partial<State>) {
    await this.write(
      "site_image_state",
      "POST",
      Object.entries(patch).map(([key, value]) => ({ key, value })),
    );
  }
  /** What visitors see; readable without signing in. */
  async published(): Promise<PublishedImages> {
    const rows = await this.rows<{ value: PublishedImages }>(
      "site_image_state?select=value&key=eq.published",
      2_000,
    );
    return rows[0]?.value ?? {};
  }
  private object(bucket: Bucket, key: string) {
    if (!KEY.test(key)) throw new AdminError("Invalid file name.");
    return `${BUCKETS[bucket]}/${key}`;
  }
  async put(bucket: Bucket, key: string, data: Buffer, type: string) {
    const res = await this.call(`/storage/v1/object/${this.object(bucket, key)}`, {
      method: "POST",
      headers: { "content-type": type, "cache-control": "max-age=31536000", "x-upsert": "true" },
      body: new Uint8Array(data),
    });
    if (!res.ok) throw new AdminError("The image could not be stored.", 502);
  }
  async get(bucket: Bucket, key: string) {
    const res = await this.call(`/storage/v1/object/authenticated/${this.object(bucket, key)}`);
    return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  }
  async remove(bucket: Bucket, key: string) {
    await this.call(`/storage/v1/object/${this.object(bucket, key)}`, { method: "DELETE" });
  }
  publicUrl(key: string) {
    return `${this.base}/storage/v1/object/public/${this.object("public", key)}`;
  }
  async uploadTarget(_assetId: string, key: string) {
    const res = await this.call(`/storage/v1/object/upload/sign/${this.object("private", key)}`, {
      method: "POST",
    });
    if (!res.ok) throw new AdminError("The upload could not be started.", 502);
    const { url } = (await res.json()) as { url: string };
    return { url: `${this.base}/storage/v1${url}`, headers: {} };
  }
}
