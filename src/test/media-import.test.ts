// @vitest-environment node
import sharp, { type Sharp } from "sharp";
import { describe, expect, it } from "vitest";
import { checkImportUrl, fetchImage, isPublicAddress } from "@/lib/media/import-url.server";
import { processImage } from "@/lib/media/pipeline.server";
import { MediaService } from "@/lib/media/service.server";
import { db } from "@/lib/cms/db.server";
import { DbStore } from "@/lib/cms/media-store.server";
import { compressionPercent, type MediaAsset } from "@/lib/media/types";
import { call, library, ok, picture, upload, uploaded } from "./media-helper";

describe("conversion", () => {
  it.each([
    ["66 PNG", (s: Sharp) => s.png(), "a.png"],
    ["67 JPG", (s: Sharp) => s.jpeg(), "a.jpg"],
    ["68 JPEG", (s: Sharp) => s.jpeg({ progressive: true }), "a.jpeg"],
    ["69 WebP", (s: Sharp) => s.webp(), "a.webp"],
    ["AVIF", (s: Sharp) => s.avif({ effort: 0 }), "a.avif"],
    ["TIFF", (s: Sharp) => s.tiff(), "a.tiff"],
  ])(
    "%s becomes real WebP, with sizes and shape recorded (79, 89, 90, 92)",
    async (_n, encode, name) => {
      const data = await encode(picture()).toBuffer();
      const { asset } = await uploaded(data, name);
      expect(asset).toMatchObject({
        status: "ready",
        originalWidth: 1800,
        originalHeight: 1200,
        originalSize: data.length,
        width: 1600,
      });
      expect(asset.variants.map((v) => v.width)).toEqual([480, 768, 1280, 1600]);
      for (const v of asset.variants) {
        const file = Buffer.from(await (await call(`file/${asset.id}/${v.width}`)).arrayBuffer());
        const meta = await sharp(file).metadata();
        expect(meta).toMatchObject({ format: "webp", width: v.width, height: v.height });
        expect(file.length).toBe(v.size);
        expect(v.width / v.height).toBeCloseTo(1.5, 1);
      }
      expect(asset.psnr).toBeGreaterThan(35);
    },
  );

  it("keeps an optimized WebP byte for byte and never enlarges a small image", async () => {
    const data = await picture(700, 500).webp({ quality: 80 }).toBuffer();
    const p = await processImage(data, "hero");
    expect(p.variants.at(-1)?.data.equals(data)).toBe(true);
    expect(p.variants.map((v) => v.width)).toEqual([700]);
  });

  it("80 keeps transparency, lossless for logos", async () => {
    const png = await picture(885, 243, true).png().toBuffer();
    const p = await processImage(png, "logo");
    const [a, b] = await Promise.all(
      [png, p.variants[0]!.data].map((x) => sharp(x).ensureAlpha().raw().toBuffer()),
    );
    expect(p).toMatchObject({ hasAlpha: true, quality: 100 });
    let worst = 0;
    // Colour under fully transparent pixels is invisible and may be dropped.
    for (let i = 0; i < a!.length; i += 4)
      for (let c = 0; c < 4; c++)
        if (c === 3 || a![i + 3]! > 0) worst = Math.max(worst, Math.abs(a![i + c]! - b![i + c]!));
    expect(worst).toBe(0);
  });

  it("81 applies the camera rotation and removes GPS and other EXIF", async () => {
    const data = await picture(1200, 800)
      .jpeg()
      .withExif({
        IFD0: { Copyright: "x" },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "18/1 31/1 0/1" },
      })
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect((await sharp(data).metadata()).exif).toBeDefined();
    const p = await processImage(data, "gallery");
    const meta = await sharp(p.variants.at(-1)!.data).metadata();
    expect([meta.width, meta.height, meta.orientation, meta.exif]).toEqual([
      800,
      1200,
      undefined,
      undefined,
    ]);
    const upright = await sharp(data).autoOrient().resize(80, 120).raw().toBuffer();
    const result = await sharp(p.variants.at(-1)!.data).resize(80, 120).raw().toBuffer();
    const off = upright.reduce((n, v, i) => n + Math.abs(v - result[i]!), 0) / upright.length;
    expect(off).toBeLessThan(4);
  });

  it("keeps an animation moving", async () => {
    const frames = await Promise.all([1, 2, 3].map(() => picture(300, 200).png().toBuffer()));
    const webp = await sharp(frames, { join: { animated: true } })
      .webp({ loop: 0, delay: [100, 100, 100] })
      .toBuffer();
    const p = await processImage(webp, "gallery");
    expect(p).toMatchObject({ animated: true, originalHeight: 200 });
    expect((await sharp(p.variants[0]!.data).metadata()).pages).toBe(3);
  });

  it("91 calculates compression", () => {
    expect(compressionPercent(1000, 250)).toBe(75);
    expect(compressionPercent(1000, 1100)).toBe(-10);
    expect(compressionPercent(0, 10)).toBe(0);
  });
});

describe("rejected files", () => {
  const svg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
  );
  it.each([
    ["74 text", Buffer.from("just some text, long enough to read"), 415],
    ["74 PDF", Buffer.from("%PDF-1.7 not an image at all........"), 415],
    ["75 script named .png", Buffer.from("<script>alert(document.cookie)</script>"), 415],
    ["75 SVG with script", svg, 415],
    ["75 Windows program", Buffer.concat([Buffer.from("MZ"), Buffer.alloc(200)]), 415],
    [
      "75 PNG header with junk",
      Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(500, 7)]),
      422,
    ],
    ["GIF", Buffer.from("GIF89a..............................."), 415],
    [
      "HEIC",
      Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypheic\0\0\0\0mif1heic")]),
      415,
    ],
  ])("%s", async (_n, data, status) => {
    const res = await upload(data, "photo.png");
    expect(res.status).toBe(status);
    expect(((await res.json()) as { error: string }).error).toMatch(/\w{4}/);
  });

  it("75 a file cut short is refused, and hidden trailing code is dropped", async () => {
    const jpg = await picture().jpeg().toBuffer();
    expect((await upload(jpg.subarray(0, jpg.length / 2))).status).toBe(422);
    const { asset } = await uploaded(
      Buffer.concat([jpg, Buffer.from("<?php system($_GET[1]); ?>")]),
    );
    const out = Buffer.from(await (await call(`file/${asset.id}/full`)).arrayBuffer());
    expect(out.includes("<?php")).toBe(false);
  });

  it("78 oversized uploads and decompression bombs are refused", async () => {
    expect(
      (
        await call("uploads", "POST", {
          fileName: "a.jpg",
          size: 21 * 1024 * 1024,
          profile: "cover",
          alt: "",
          caption: "",
        })
      ).status,
    ).toBe(413);
    // Lies about its size, then sends more than the limit.
    const { asset } = await ok<{ asset: MediaAsset }>(
      await call("uploads", "POST", {
        fileName: "a.jpg",
        size: 10,
        profile: "cover",
        alt: "",
        caption: "",
      }),
    );
    expect(
      (await call(`uploads/${asset.id}/bytes`, "PUT", Buffer.alloc(21 * 1024 * 1024))).status,
    ).toBe(413);
    const bomb = await sharp({
      create: { width: 12000, height: 12000, channels: 3, background: "#fff" },
    })
      .png()
      .toBuffer();
    expect(bomb.length).toBeLessThan(2_000_000);
    expect((await upload(bomb, "bomb.png")).status).toBe(413);
  });
});

describe("import from address", () => {
  const pub = async () => [{ address: "93.184.215.14", family: 4 }];
  const reply =
    (body: Buffer, type = "image/jpeg", status = 200, location?: string) =>
    async () => ({ status, location, type, body });

  it.each([
    ["72 not an address", "hello"],
    ["72 http", "http://res.cloudinary.com/x.jpg"],
    ["72 other site", "https://example.com/x.jpg"],
    ["72 lookalike site", "https://res.cloudinary.com.evil.com/x.jpg"],
    ["72 login in address", "https://a:b@res.cloudinary.com/x.jpg"],
    ["72 port", "https://res.cloudinary.com:8443/x.jpg"],
    ["73 blob", "blob:https://res.cloudinary.com/123"],
    ["73 data", "data:image/png;base64,AAAA"],
    ["73 expiring", "https://res.cloudinary.com/x.jpg?X-Amz-Expires=300&X-Amz-Signature=abc"],
    ["73 token", "https://images.pexels.com/x.jpg?token=abc"],
    ["76 localhost", "https://localhost/x.jpg"],
    ["76 private address", "https://192.168.1.1/x.jpg"],
    ["77 metadata", "https://169.254.169.254/latest/meta-data/"],
    ["77 metadata name", "https://metadata.google.internal/x.jpg"],
  ])("%s is rejected through the API", async (_n, url) => {
    const res = await call("import", "POST", { url, profile: "cover" });
    expect(res.status).toBe(400);
  });

  it("76, 77 private, loopback, metadata and tunnelled addresses are not public", () => {
    for (const ip of [
      "127.0.0.1",
      "10.1.2.3",
      "172.20.0.1",
      "192.168.0.9",
      "169.254.169.254",
      "100.100.100.200",
      "0.0.0.0",
      "224.0.0.1",
      "255.255.255.255",
      "::1",
      "::",
      "fd00:ec2::254",
      "fe80::1",
      "::ffff:127.0.0.1",
      "::ffff:a9fe:a9fe",
      "64:ff9b::7f00:1",
      "2002:7f00:1::",
      "2001:db8::1",
      "not-an-ip",
    ])
      expect(isPublicAddress(ip), ip).toBe(false);
    for (const ip of ["93.184.215.14", "8.8.8.8", "2606:4700::6810:1"])
      expect(isPublicAddress(ip), ip).toBe(true);
  });

  it("76 an approved name that resolves to a private address is blocked before connecting", async () => {
    let connected = false;
    const get = async () => (
      (connected = true),
      { status: 200, location: undefined, type: "", body: Buffer.alloc(0) }
    );
    const mixed = async () => [
      { address: "93.184.215.14", family: 4 },
      { address: "10.0.0.5", family: 4 },
    ];
    await expect(
      fetchImage("https://res.cloudinary.com/x.jpg", { resolve: mixed, get }),
    ).rejects.toThrow(/private network/);
    expect(connected).toBe(false);
  });

  it("checks every redirect again and connects only to the address it checked", async () => {
    const go = (to: string) =>
      fetchImage("https://res.cloudinary.com/x.jpg", {
        resolve: pub,
        get: reply(Buffer.alloc(0), "", 302, to),
      });
    await expect(go("https://169.254.169.254/")).rejects.toThrow(/can't be imported/);
    await expect(go("http://res.cloudinary.com/x.jpg")).rejects.toThrow(/https/);
    await expect(go("/again.jpg")).rejects.toThrow(/too many/);
    // DNS answers change between lookups: the connection still uses the first, checked answer.
    let n = 0;
    const seen: string[] = [];
    const rebinding = async () => [{ address: n++ ? "127.0.0.1" : "93.184.215.14", family: 4 }];
    await fetchImage("https://res.cloudinary.com/x.jpg", {
      resolve: rebinding,
      get: async (_u, a) => (
        seen.push(a.address),
        { status: 200, location: undefined, type: "image/png", body: Buffer.from("x") }
      ),
    });
    expect([seen, n]).toEqual([["93.184.215.14"], 1]);
  });

  it("72 a web page is not accepted as an image", async () => {
    await expect(
      fetchImage("https://res.cloudinary.com/page", {
        resolve: pub,
        get: reply(Buffer.from("<html>"), "text/html"),
      }),
    ).rejects.toThrow(/web page/);
  });

  it("71 a valid image is imported, converted and saved; a failed one leaves nothing behind", async () => {
    const service = new MediaService(new DbStore(await db()), "tester");
    const jpg = await picture().jpeg().toBuffer();
    const { asset } = await service.importUrl(
      "https://images.pexels.com/photos/1/land.jpg",
      "cover",
      { resolve: pub, get: reply(jpg) },
    );
    expect(asset).toMatchObject({
      status: "ready",
      source: "url",
      sourceUrl: "https://images.pexels.com/photos/1/land.jpg",
      fileName: "land.jpg",
    });
    const before = (await library()).assets.length;
    await expect(
      service.importUrl("https://images.pexels.com/x", "cover", {
        resolve: pub,
        get: reply(Buffer.from("not an image, sorry about that")),
      }),
    ).rejects.toThrow();
    expect((await library()).assets.length).toBe(before);
  });

  it("accepts the documented Cloudinary delivery address", () => {
    expect(
      checkImportUrl("https://res.cloudinary.com/demo/image/upload/f_webp,q_auto/sample").hostname,
    ).toBe("res.cloudinary.com");
  });
});
