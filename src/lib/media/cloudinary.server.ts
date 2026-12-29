import { createHash } from "node:crypto";
import { AdminError, env } from "./config.server";
import type { MediaAsset, Usage } from "./types";

/**
 * Optional delivery through Cloudinary, using its documented REST API with signed requests.
 * Off until all three CLOUDINARY_* settings exist. The secret is only used here, on the server.
 */
function credentials() {
  const cloud = env("CLOUDINARY_CLOUD_NAME");
  const key = env("CLOUDINARY_API_KEY");
  const secret = env("CLOUDINARY_API_SECRET");
  return cloud && key && secret
    ? { cloud, key, secret, api: env("CLOUDINARY_API_BASE") ?? "https://api.cloudinary.com" }
    : null;
}

const FOLDER = "adhira-website";
/** Stop using Cloudinary before a plan limit is reached, so it can never cause a charge. */
const STOP_AT_PERCENT = 90;

/** SHA-1 of the sorted parameters followed by the secret, as Cloudinary specifies. */
export function sign(params: Record<string, string>, secret: string): string {
  const text = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1")
    .update(text + secret)
    .digest("hex");
}

async function call(path: string, init: RequestInit = {}) {
  const c = credentials();
  if (!c) throw new AdminError("Cloudinary is not set up.", 503);
  const res = await fetch(`${c.api}/v1_1/${c.cloud}/${path}`, {
    ...init,
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new AdminError(`Cloudinary returned an error (${res.status}).`, 502);
  return (await res.json()) as Record<string, unknown>;
}

let cached: { at: number; value: Usage["cloudinary"] } | null = null;

export async function cloudinaryUsage(): Promise<Usage["cloudinary"]> {
  const c = credentials();
  if (!c) return { state: "off" };
  if (cached && Date.now() - cached.at < 5 * 60_000) return cached.value;
  let value: Usage["cloudinary"];
  try {
    const u = (await call("usage", {
      headers: { authorization: `Basic ${Buffer.from(`${c.key}:${c.secret}`).toString("base64")}` },
    })) as Record<string, { usage?: number; used_percent?: number } | undefined>;
    const parts = [u["credits"], u["storage"], u["bandwidth"], u["transformations"]];
    const usedPercent = Math.max(0, ...parts.map((p) => p?.used_percent ?? 0));
    value = {
      state: usedPercent >= STOP_AT_PERCENT ? "limit" : "ok",
      usedPercent,
      storageBytes: u["storage"]?.usage ?? 0,
      bandwidthBytes: u["bandwidth"]?.usage ?? 0,
      transformations: u["transformations"]?.usage ?? 0,
    };
  } catch {
    value = {
      state: "error",
      message: "Cloudinary can't be reached. Images are being served from the main storage.",
    };
  }
  cached = { at: Date.now(), value };
  return value;
}

/**
 * Sends the optimized WebP to Cloudinary and returns WebP delivery addresses by width.
 * Returns null when Cloudinary is off, over its limit or failing; the caller then uses main storage.
 */
export async function publishToCloudinary(
  asset: MediaAsset,
  webp: Buffer,
): Promise<{ urls: Record<string, string>; info: NonNullable<MediaAsset["cloudinary"]> } | null> {
  const c = credentials();
  if (!c || (await cloudinaryUsage()).state !== "ok") return null;
  try {
    const params = {
      folder: FOLDER,
      overwrite: "true",
      public_id: (asset.hash ?? asset.id).slice(0, 20) + `-${asset.profile}`,
      timestamp: String(Math.floor(Date.now() / 1000)),
    };
    const form = new FormData();
    for (const [k, v] of Object.entries(params)) form.set(k, v);
    form.set("api_key", c.key);
    form.set("signature", sign(params, c.secret));
    form.set("file", new Blob([new Uint8Array(webp)], { type: "image/webp" }), "image.webp");
    const r = await call("image/upload", { method: "POST", body: form });
    const publicId = String(r["public_id"]);
    const version = Number(r["version"]);
    const base = `https://res.cloudinary.com/${c.cloud}/image/upload`;
    const id = `v${version}/${publicId}`;
    const urls = Object.fromEntries(
      asset.variants.map((v) => [
        String(v.width),
        // The stored file already is the full-size WebP; only smaller sizes need a transformation.
        v.width === asset.width
          ? `${base}/${id}.webp`
          : `${base}/c_limit,f_webp,q_auto,w_${v.width}/${id}`,
      ]),
    );
    return {
      urls,
      info: {
        publicId,
        version,
        assetId: String(r["asset_id"]),
        secureUrl: String(r["secure_url"]),
        folder: FOLDER,
      },
    };
  } catch (error) {
    console.error(
      "Cloudinary upload failed; using main storage.",
      error instanceof Error ? error.message : "",
    );
    return null;
  }
}

export async function removeFromCloudinary(publicId: string) {
  const c = credentials();
  if (!c) return;
  const params = {
    invalidate: "true",
    public_id: publicId,
    timestamp: String(Math.floor(Date.now() / 1000)),
  };
  await call("image/destroy", {
    method: "POST",
    body: new URLSearchParams({ ...params, api_key: c.key, signature: sign(params, c.secret) }),
  });
}
