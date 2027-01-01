import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve, sep } from "node:path";
import { AdminError, adminMode, env } from "./config.server";
import {
  MAX_UPLOAD_BYTES,
  type MediaAsset,
  type Placements,
  type PublishedImages,
  type Revision,
} from "./types";

/** `public` files have an open address. `private` holds originals and unpublished images. */
export type Bucket = "public" | "private";

export type State = {
  draft: Placements;
  live: Placements;
  published: PublishedImages;
  revisions: Revision[];
};

export type UploadTarget = { url: string; headers: Record<string, string> };

/** Where image files are kept. */
export interface Files {
  readonly name: string;
  put(bucket: Bucket, key: string, data: Buffer, type: string): Promise<void>;
  /** `max` refuses a larger file before it is read into memory. */
  get(bucket: Bucket, key: string, max?: number): Promise<Buffer | null>;
  remove(bucket: Bucket, key: string): Promise<void>;
  publicUrl(key: string): string;
  /** Where the browser sends the original file. */
  uploadTarget(assetId: string, key: string): Promise<UploadTarget>;
}

/** Everything the image service needs: files, plus the lists kept in the database. */
export interface Store extends Files {
  listAssets(): Promise<MediaAsset[]>;
  getAsset(id: string): Promise<MediaAsset | null>;
  saveAsset(asset: MediaAsset): Promise<void>;
  removeAsset(id: string): Promise<void>;
  getState(): Promise<State>;
  /** Reads and writes in one step, so two people saving at once don't undo each other. */
  updateState(change: (now: State) => Partial<State>): Promise<void>;
  /** Whether saved content or a scheduled change still needs the image. */
  usedElsewhere(id: string): Promise<boolean>;
}

export const EMPTY_STATE: State = { draft: {}, live: {}, published: {}, revisions: [] };
const KEY = /^[\w-]+(\/[\w-]+)*(\.[a-z0-9]+)?$/;

/** Files on this computer, for trying the panel without any account. */
export class LocalStore implements Files {
  readonly name = "This computer (test mode)";
  private readonly root = resolve(env("MEDIA_DIR") ?? ".data/media");

  private path(...parts: string[]) {
    const full = resolve(this.root, ...parts);
    if (!full.startsWith(this.root + sep)) throw new AdminError("Invalid file name.");
    return full;
  }
  private file(bucket: Bucket, key: string) {
    if (!KEY.test(key)) throw new AdminError("Invalid file name.");
    return this.path(bucket, key);
  }
  /** Write then rename, so a crash never leaves a half-written file. */
  private async write(file: string, data: Buffer | string) {
    await mkdir(dirname(file), { recursive: true });
    const temp = `${file}.${crypto.randomUUID()}.tmp`;
    await writeFile(temp, data);
    await rename(temp, file);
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

/** Supabase Storage. The service key stays on the server and is never sent to a browser. */
export class SupabaseFiles implements Files {
  readonly name = "Supabase Storage";
  private readonly base = env("SUPABASE_URL") ?? "";
  private readonly key = env("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  private async call(path: string, init: RequestInit = {}, timeout = 20_000): Promise<Response> {
    if (!this.base || !this.key)
      throw new AdminError(
        "Image storage is not set up on this server. See docs/admin/SETUP.md.",
        503,
      );
    const headers = new Headers(init.headers);
    headers.set("apikey", this.key);
    headers.set("authorization", `Bearer ${this.key}`);
    try {
      return await fetch(this.base + path, {
        ...init,
        headers,
        signal: AbortSignal.timeout(timeout),
      });
    } catch {
      throw new AdminError("Storage could not be reached. Nothing was changed.", 502);
    }
  }
  /** Creates the two storage areas the first time they are needed. */
  private async ensureBuckets() {
    for (const bucket of ["public", "private"] as const)
      await this.call("/storage/v1/bucket", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: BUCKETS[bucket],
          name: BUCKETS[bucket],
          public: bucket === "public",
          file_size_limit: MAX_UPLOAD_BYTES,
          ...(bucket === "public" ? { allowed_mime_types: ["image/webp"] } : {}),
        }),
      });
  }
  private object(bucket: Bucket, key: string) {
    if (!KEY.test(key)) throw new AdminError("Invalid file name.");
    return `${BUCKETS[bucket]}/${key}`;
  }
  async put(bucket: Bucket, key: string, data: Buffer, type: string) {
    const send = () =>
      this.call(`/storage/v1/object/${this.object(bucket, key)}`, {
        method: "POST",
        headers: { "content-type": type, "cache-control": "max-age=31536000", "x-upsert": "true" },
        body: new Uint8Array(data),
      });
    let res = await send();
    if (!res.ok && (await res.text()).includes("ucket")) {
      await this.ensureBuckets();
      res = await send();
    }
    if (!res.ok) throw new AdminError("The file could not be stored.", 502);
  }
  async get(bucket: Bucket, key: string, max = Infinity) {
    const res = await this.call(`/storage/v1/object/authenticated/${this.object(bucket, key)}`);
    if (res.ok && Number(res.headers.get("content-length") ?? 0) > max) {
      await res.body?.cancel();
      throw new AdminError("The file is too large.", 413);
    }
    return res.ok ? Buffer.from(await res.arrayBuffer()) : null;
  }
  async remove(bucket: Bucket, key: string) {
    await this.call(`/storage/v1/object/${this.object(bucket, key)}`, { method: "DELETE" });
  }
  publicUrl(key: string) {
    return `${this.base}/storage/v1/object/public/${this.object("public", key)}`;
  }
  async uploadTarget(_assetId: string, key: string) {
    const path = `/storage/v1/object/upload/sign/${this.object("private", key)}`;
    let res = await this.call(path, { method: "POST" });
    if (!res.ok) {
      await this.ensureBuckets();
      res = await this.call(path, { method: "POST" });
    }
    if (!res.ok) throw new AdminError("The upload could not be started.", 502);
    const { url } = (await res.json()) as { url: string };
    return { url: `${this.base}/storage/v1${url}`, headers: {} };
  }
}

export const fileStore = (): Files =>
  adminMode() === "local" ? new LocalStore() : new SupabaseFiles();
