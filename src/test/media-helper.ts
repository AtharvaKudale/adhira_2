/** Runs the admin API against a temporary folder, signed in with a test account. */
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, beforeAll, expect } from "vitest";
import { handleAdmin } from "@/lib/cms/api.server";
import { closeDb, db } from "@/lib/cms/db.server";
import { readState } from "@/lib/cms/media-store.server";
import { serveLocalMedia } from "@/lib/media/api.server";
import type { Library, MediaAsset, Placement } from "@/lib/media/types";

export const ORIGIN = "http://localhost:8080";
export let dir = "";
export let cookie = "";

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "adhira-media-"));
  Object.assign(process.env, {
    MEDIA_DIR: dir,
    DB_DIR: "memory://",
    ADMIN_MODE: "local",
    ADMIN_LOCAL_EMAIL: "tester@adhira.test",
    ADMIN_LOCAL_PASSWORD: "only-for-this-test",
    CLOUDINARY_CLOUD_NAME: "",
    CLOUDINARY_API_KEY: "",
    CLOUDINARY_API_SECRET: "",
  });
  // `TEST_DATABASE_URL` runs the same tests on a real Postgres server. Use an empty, throwaway one.
  const hosted = process.env["TEST_DATABASE_URL"];
  let res: Response;
  if (hosted) {
    if (!/@(localhost|127\.0\.0\.1)[:/]/.test(hosted))
      throw new Error("Only a local test database.");
    Object.assign(process.env, { ADMIN_MODE: "database", DATABASE_URL: hosted });
    await (await db()).query("select 1");
    const out = execFileSync("node", [
      "scripts/create-owner.mjs",
      "Tester",
      "tester@adhira.test",
      ORIGIN,
    ]);
    const token = /welcome=([\w-]+)/.exec(out.toString())?.[1];
    res = await call("welcome", "POST", { token, password: "only-for-this-test" });
  } else
    res = await call("login", "POST", {
      email: "tester@adhira.test",
      password: "only-for-this-test",
    });
  cookie = res.headers.get("set-cookie")?.split(";")[0] ?? "";
}, 60_000);
afterAll(async () => {
  await closeDb();
  await rm(dir, { recursive: true, force: true });
});
/** What visitors receive. */
export const publishedImages = async () => (await readState(await db())).published;

export function call(
  path: string,
  method = "GET",
  body?: unknown,
  headers: Record<string, string> = {},
) {
  const raw =
    body instanceof Buffer
      ? new Uint8Array(body)
      : body === undefined
        ? null
        : JSON.stringify(body);
  return handleAdmin(
    new Request(`${ORIGIN}/api/admin/${path}`, {
      method,
      headers: { origin: ORIGIN, cookie, ...headers },
      body: raw,
    }),
  );
}
export const ok = async <T>(res: Response): Promise<T> => {
  const data = (await res.json()) as T;
  expect(res.status, JSON.stringify(data)).toBe(200);
  return data;
};
export const library = async () => ok<Library>(await call("library"));

/** Detailed, unique image, so no two tests share content by accident. */
let seed = 1;
export function picture(width = 1800, height = 1200, alpha = false) {
  const n = seed++;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="hsl(${n * 47},60%,30%)"/><stop offset="1" stop-color="hsl(${n * 83},70%,70%)"/></linearGradient></defs>
    ${alpha ? "" : '<rect width="100%" height="100%" fill="url(#g)"/>'}
    <circle cx="${width / 3}" cy="${height / 2}" r="${height / 4}" fill="hsl(${n * 131},70%,45%)"/>
    <text x="20" y="${height / 2}" font-size="${height / 8}">Image ${n}</text></svg>`;
  return sharp(Buffer.from(svg));
}

export async function upload(data: Buffer, fileName = "photo.jpg", profile = "cover") {
  const { asset, target } = await ok<{ asset: MediaAsset; target: { url: string } }>(
    await call("uploads", "POST", { fileName, size: data.length, profile, alt: "", caption: "" }),
  );
  await ok(await call(target.url.replace("/api/admin/", ""), "PUT", data));
  return call(`uploads/${asset.id}/process`, "POST");
}
export const uploaded = async (data: Buffer, name?: string, profile?: string) =>
  ok<{ asset: MediaAsset; duplicate: boolean }>(await upload(data, name, profile));
export const place = (slot: string, ...items: MediaAsset[]) =>
  call(`slots/${slot}`, "PUT", {
    items: items.map((a): Placement => ({
      mediaId: a.id,
      alt: "Described",
      caption: "",
      sitePhoto: true,
    })),
  });
export const publish = async () => ok(await call("publish", "POST"));
export const media = (src: string) => serveLocalMedia(new Request(ORIGIN + src));
