// @vitest-environment node
import { readdir } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { handleAdmin } from "@/lib/cms/api.server";
import { cloudinaryUsage, sign } from "@/lib/media/cloudinary.server";
import { adminMode } from "@/lib/media/config.server";
import { sniff } from "@/lib/media/pipeline.server";
import { slots } from "@/lib/media/slots";
import { LocalStore } from "@/lib/media/store.server";
import type { MediaAsset } from "@/lib/media/types";
import {
  call,
  cookie,
  dir,
  library,
  media,
  ok,
  picture,
  place,
  publish,
  publishedImages,
  upload,
  uploaded,
} from "./media-helper";

// These two check /media and the sample login, which exist only in local test mode.
const hosted = Boolean(process.env["TEST_DATABASE_URL"]);

describe("publishing", () => {
  it.skipIf(hosted)(
    "82, 83, 86, 88, 98 replaces hero and cover, serves WebP, and changes address on replacement",
    async () => {
      const first = (await uploaded(await picture().jpeg().toBuffer(), "one.jpg", "hero")).asset;
      await ok(await place("hero.0", first));
      await ok(await place("project.vedpuram.cover", first));
      expect((await publishedImages())["hero.0"]).toBeUndefined();
      expect(
        (await media(`/media/${first.variants[0]!.key}`)).status,
        "102 drafts have no public address",
      ).toBe(404);
      await publish();
      const live = (await publishedImages())["hero.0"]![0]!;
      expect((await publishedImages())["project.vedpuram.cover"]![0]!.mediaId).toBe(first.id);
      const res = await media(live.src);
      expect(res.headers.get("content-type")).toBe("image/webp");
      expect(res.headers.get("cache-control")).toContain("immutable");
      expect(sniff(Buffer.from(await res.arrayBuffer()))).toBe("webp");
      expect(live.srcSet.split(", ")).toHaveLength(first.variants.length);

      const second = (await uploaded(await picture().jpeg().toBuffer(), "two.jpg", "hero")).asset;
      await ok(await call(`assets/${first.id}/replace`, "POST", { newId: second.id }));
      expect(
        (await publishedImages())["hero.0"]![0]!.mediaId,
        "still the old one until published",
      ).toBe(first.id);
      await publish();
      const now = await publishedImages();
      expect([now["hero.0"]![0]!.mediaId, now["project.vedpuram.cover"]![0]!.mediaId]).toEqual([
        second.id,
        second.id,
      ]);
      expect(now["hero.0"]![0]!.src).not.toBe(live.src);
    },
  );

  it("84, 85 adds several images to a property gallery in order", async () => {
    const files = await Promise.all([1, 2, 3, 4].map(() => picture(1200, 800).jpeg().toBuffer()));
    const added = await Promise.all(files.map((f, i) => uploaded(f, `g${i}.jpg`, "gallery")));
    await ok(await place("project.urawade.extras", ...added.map((a) => a.asset)));
    await publish();
    expect((await publishedImages())["project.urawade.extras"]!.map((p) => p.mediaId)).toEqual(
      added.map((a) => a.asset.id),
    );
  });

  it("99, 106 a failure while publishing leaves the current image live", async () => {
    const before = await publishedImages();
    const { asset } = await uploaded(await picture().jpeg().toBuffer(), "lost.jpg", "hero");
    await ok(await place("hero.0", asset));
    await new LocalStore().remove("private", asset.variants[0]!.key);
    expect((await call("publish", "POST")).status).toBe(502);
    expect(await publishedImages()).toEqual(before);
    await ok(await call("slots/hero.0", "PUT", { items: null }));
  });

  it("only a finished, described image of the right shape can be placed", async () => {
    const bad = await upload(Buffer.from("this is not an image, not at all"));
    expect(bad.status).toBe(415);
    const failed = (await library()).assets.find((a) => a.status === "failed")!;
    expect((await place("about", failed)).status).toBe(409);
    const { asset } = await uploaded(await picture().jpeg().toBuffer());
    expect(
      (
        await call("slots/about", "PUT", {
          items: [{ mediaId: asset.id, alt: " ", caption: "", sitePhoto: false }],
        })
      ).status,
    ).toBe(400);
    expect((await place("logo", asset)).status).toBe(400);
    expect((await place("nowhere", asset)).status).toBe(404);
  });

  it("uses the original again when a small version is placed in a larger section", async () => {
    const { asset } = await uploaded(await picture().jpeg().toBuffer(), "thumb.jpg", "thumbnail");
    expect(asset.width).toBe(640);
    await ok(await place("about", asset));
    const lib = await library();
    expect(lib.assets.find((a) => a.id === lib.draft["about"]![0]!.mediaId)).toMatchObject({
      width: 1800,
      profile: "gallery",
    });
  });

  it("101 the same file is not stored twice", async () => {
    const data = await picture().jpeg().toBuffer();
    const a = await uploaded(data);
    const b = await uploaded(data, "renamed.jpg");
    expect([b.duplicate, b.asset.id]).toEqual([true, a.asset.id]);
    expect((await library()).assets.filter((x) => x.hash === a.asset.hash)).toHaveLength(1);
  });

  it("100 an image in use, or in a saved version, can't be deleted", async () => {
    const lib = await library();
    const used = lib.live["project.urawade.extras"]![0]!.mediaId;
    const name = lib.assets.find((a) => a.id === used)!.fileName;
    expect((await call(`assets/${used}/archive`, "POST")).status).toBe(409);
    expect((await call(`assets/${used}`, "DELETE", { confirm: name })).status).toBe(409);
    await ok(await call("slots/project.urawade.extras", "PUT", { items: null }));
    await publish();
    await ok(await call(`assets/${used}/archive`, "POST"));
    expect(
      (await call(`assets/${used}`, "DELETE", { confirm: name })).status,
      "still in a saved version",
    ).toBe(409);

    const { asset } = await uploaded(await picture().jpeg().toBuffer(), "spare.jpg");
    expect(
      (await call(`assets/${asset.id}`, "DELETE", { confirm: "spare.jpg" })).status,
      "must be archived first",
    ).toBe(409);
    await ok(await call(`assets/${asset.id}/archive`, "POST"));
    expect((await call(`assets/${asset.id}`, "DELETE", { confirm: "wrong" })).status).toBe(400);
    await ok(await call(`assets/${asset.id}`, "DELETE", { confirm: "spare.jpg" }));
    expect((await call(`file/${asset.id}/full`)).status).toBe(404);
  });

  it("104 saved versions and the original photos can be restored", async () => {
    const { revisions } = await library();
    const older = revisions.find((r) => r.placements["project.urawade.extras"])!;
    await ok(await call(`revisions/${older.id}`, "POST"));
    expect((await publishedImages())["project.urawade.extras"]).toHaveLength(4);
    await ok(await call("revisions/built-in", "POST"));
    expect(await publishedImages()).toEqual({});
  });
});

describe("access", () => {
  it("102 nothing is readable or writable without signing in", async () => {
    const id = (await library()).assets[0]!.id;
    const out = { cookie: "" };
    for (const [path, method] of [
      ["library", "GET"],
      [`file/${id}/original`, "GET"],
      ["uploads", "POST"],
      ["import", "POST"],
      ["publish", "POST"],
      [`assets/${id}`, "DELETE"],
    ] as const)
      expect((await call(path, method, method === "GET" ? undefined : {}, out)).status, path).toBe(
        401,
      );
    expect((await call("library", "GET", undefined, { cookie: `${cookie}x` })).status).toBe(401);
    expect(
      (await call("publish", "POST", {}, { origin: "https://evil.example" })).status,
      "other sites",
    ).toBe(403);
  });

  it("the public file address can't reach private files", async () => {
    const original = (await library()).assets.find((a) => a.status === "ready")!.originalKey;
    for (const path of [
      original,
      `../private/${original}`,
      "..%2fstate.json",
      "..%5cstate.json",
      "../state.json",
    ])
      expect((await media(`/media/${path}`)).status, path).toBe(404);
  });

  it.skipIf(hosted)(
    "the test login switches itself off on a host and is hidden from other machines",
    async () => {
      process.env["VERCEL"] = "1";
      expect(adminMode()).toBe("disabled");
      expect(
        (
          await call("login", "POST", {
            email: "tester@adhira.test",
            password: "only-for-this-test",
          })
        ).status,
      ).toBe(503);
      delete process.env["VERCEL"];
      const res = await handleAdmin(new Request("http://192.168.1.5:8080/api/admin/session"));
      expect(((await res.json()) as { sample: unknown }).sample).toBeNull();
    },
  );

  it("limits sign-in attempts", async () => {
    const tries = [];
    for (let i = 0; i < 11; i++)
      tries.push(
        (
          await call(
            "login",
            "POST",
            { email: "a@b.c", password: "x" },
            { "x-forwarded-for": "9.9.9.9" },
          )
        ).status,
      );
    expect([tries[0], tries[10]]).toEqual([401, 429]);
  });
});

describe("Cloudinary adapter, against a stand-in server", () => {
  let server: Server;
  let percent = 5;
  let down = false;
  const seen: { url: string; body: string }[] = [];
  beforeAll(async () => {
    server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        seen.push({ url: req.url ?? "", body: Buffer.concat(chunks).toString("latin1") });
        res.statusCode = down && req.url?.includes("upload") ? 500 : 200;
        res.setHeader("content-type", "application/json");
        res.end(
          JSON.stringify(
            req.url?.includes("usage")
              ? {
                  credits: { used_percent: percent },
                  storage: { usage: 1 },
                  bandwidth: { usage: 2 },
                  transformations: { usage: 3 },
                }
              : {
                  public_id: "adhira-website/abc",
                  version: 12,
                  asset_id: "a1",
                  secure_url:
                    "https://res.cloudinary.com/testcloud/image/upload/v12/adhira-website/abc.webp",
                },
          ),
        );
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const { port } = server.address() as { port: number };
    Object.assign(process.env, {
      CLOUDINARY_CLOUD_NAME: "testcloud",
      CLOUDINARY_API_KEY: "key1",
      CLOUDINARY_API_SECRET: "very-secret-value",
      CLOUDINARY_API_BASE: `http://127.0.0.1:${port}`,
    });
  });
  afterAll(() => server.close());

  it("signs like the example in Cloudinary's documentation", () => {
    expect(
      sign(
        {
          timestamp: "1315060510",
          public_id: "sample_image",
          eager: "w_400,h_300,c_pad|w_260,h_200,c_crop",
        },
        "abcd",
      ),
    ).toBe("bfd09f95f331f558cbd1320e67aa8d488770583e");
  });

  it("falls back to main storage when Cloudinary fails (106), and delivers explicit WebP when it works", async () => {
    down = true;
    const a = (await uploaded(await picture().jpeg().toBuffer(), "c1.jpg", "hero")).asset;
    await ok(await place("hero.1", a));
    await publish();
    expect((await publishedImages())["hero.1"]![0]!.src).toMatch(/^\/media\//);
    down = false;
    const b = (await uploaded(await picture().jpeg().toBuffer(), "c2.jpg", "hero")).asset;
    await ok(await place("hero.1", b));
    await publish();
    const photo = (await publishedImages())["hero.1"]![0]!;
    expect(photo.src).toBe(
      "https://res.cloudinary.com/testcloud/image/upload/v12/adhira-website/abc.webp",
    );
    expect(photo.srcSet).toContain("/c_limit,f_webp,q_auto,w_640/v12/adhira-website/abc 640w");
    expect(seen.some((s) => s.body.includes("very-secret-value"))).toBe(false);
    expect(JSON.stringify(await library()), "105").not.toContain("very-secret-value");
    percent = 95;
    expect((await cloudinaryUsage()).state, "usage is cached between checks").toBe("ok");
  });
});

it("110 every image on the public site has a slot, and all slots share one editor", () => {
  expect(slots.map((s) => s.section).filter((s, i, a) => a.indexOf(s) === i)).toEqual([
    "Hero",
    "About",
    "Properties",
    "Domains",
    "Gallery",
    "Branding",
  ]);
  expect(new Set(slots.map((s) => s.id)).size).toBe(slots.length);
});

it("leaves no half-written files", async () => {
  const all = await readdir(dir, { recursive: true });
  expect(all.filter((f) => f.endsWith(".tmp"))).toEqual([]);
});
