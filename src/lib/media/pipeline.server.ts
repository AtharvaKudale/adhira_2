import { createHash } from "node:crypto";
import type { Sharp, SharpOptions } from "sharp";
import { AdminError } from "./config.server";
import { MAX_PIXELS, MAX_UPLOAD_BYTES, PROFILES, type ProfileId } from "./types";

export type Encoded = { width: number; height: number; data: Buffer };
export type Processed = {
  hash: string;
  format: string;
  originalWidth: number;
  originalHeight: number;
  hasAlpha: boolean;
  animated: boolean;
  quality: number | null;
  psnr: number | null;
  /** Smallest first; the last one is the full-size image. */
  variants: Encoded[];
};

async function loadSharp() {
  try {
    return (await import("sharp")).default;
  } catch {
    throw new AdminError("Image processing is not available on this server.", 503);
  }
}

export const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");

/** Identifies a file from its first bytes. The name and declared type are never trusted. */
export function sniff(b: Buffer): string | null {
  const ascii = (from: number, to: number) => b.toString("latin1", from, to);
  if (b.length < 16) return null;
  if (b.readUInt32BE(0) === 0x89504e47) return "png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (ascii(0, 4) === "II*\0" || ascii(0, 4) === "MM\0*") return "tiff";
  if (ascii(4, 8) === "ftyp") {
    const brands = ascii(8, Math.min(b.readUInt32BE(0), 64));
    if (/avif|avis/.test(brands)) return "avif";
    if (/hei[cfxms]|hev[cx]|mif1|msf1/.test(brands)) return "heic";
  }
  if (ascii(0, 3) === "GIF") return "gif";
  if (ascii(0, 2) === "BM") return "bmp";
  return null;
}

const UNSUPPORTED: Record<string, string> = {
  heic: "HEIC photos can't be converted here. On iPhone, choose Settings, Camera, Formats, Most Compatible, or share the photo as JPEG.",
  gif: "GIF files aren't supported. Upload a WebP to keep an animation.",
  bmp: "BMP files aren't supported. Save the image as PNG first.",
};

/** Checks a file is a real, safe, decodable image and converts it to WebP at the useful widths. */
export async function processImage(input: Buffer, profileId: ProfileId): Promise<Processed> {
  if (input.length > MAX_UPLOAD_BYTES) throw new AdminError("The image is larger than 20 MB.", 413);
  const format = sniff(input);
  if (!format) throw new AdminError("This file is not a supported image.", 415);
  if (UNSUPPORTED[format]) throw new AdminError(UNSUPPORTED[format], 415);

  const sharp = await loadSharp();
  const options: SharpOptions = { limitInputPixels: MAX_PIXELS, failOn: "error" };
  const profile = PROFILES[profileId];

  let meta;
  try {
    meta = await sharp(input, { ...options, limitInputPixels: false }).metadata();
  } catch {
    throw new AdminError("The image is damaged and could not be read.", 422);
  }
  const animated = (meta.pages ?? 1) > 1 && format === "webp";
  const { width: w, height: h } = meta.autoOrient;
  if (w * h * (animated ? (meta.pages ?? 1) : 1) > MAX_PIXELS)
    throw new AdminError(
      `The image is too large (${w} × ${h} pixels). The limit is 60 megapixels.`,
      413,
    );

  const base = {
    hash: sha256(input),
    format,
    originalWidth: w,
    originalHeight: animated ? (meta.pageHeight ?? h) : h,
    hasAlpha: Boolean(meta.hasAlpha),
    animated,
  };

  // Output drops EXIF (including GPS) and converts to sRGB; autoOrient applies the rotation first.
  const source = (width: number): Sharp =>
    sharp(input, { ...options, animated })
      .autoOrient()
      .resize({ width, withoutEnlargement: true });

  try {
    if (animated) {
      const { data, info } = await source(profile.maxWidth)
        .webp({ quality: profile.quality.high, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      const height = info.pageHeight ?? info.height;
      return {
        ...base,
        quality: profile.quality.high,
        psnr: null,
        variants: [{ width: info.width, height, data }],
      };
    }

    const fullWidth = Math.min(w, profile.maxWidth);
    const encode = async (width: number, webp: Parameters<Sharp["webp"]>[0]): Promise<Encoded> => {
      const { data, info } = await source(width)
        .webp({ effort: 5, smartSubsample: true, ...webp })
        .toBuffer({ resolveWithObject: true });
      return { width: info.width, height: info.height, data };
    };

    let quality: number | null = profile.quality.high;
    let full: Encoded | null = null;
    const alreadyOptimized =
      format === "webp" &&
      w <= profile.maxWidth &&
      input.length <= profile.targetBytes * 1.5 &&
      !meta.exif &&
      !meta.xmp &&
      !meta.icc;
    if (alreadyOptimized) {
      // Re-encoding would only lose quality. Decode fully first so a damaged file still fails.
      await sharp(input, options).stats();
      full = { width: w, height: h, data: input };
      quality = null;
    } else if (profile.lossless) {
      const lossless = await encode(fullWidth, { lossless: true });
      if (profile.lossless === "always" || lossless.data.length <= profile.targetBytes) {
        full = lossless;
        quality = 100;
      }
    }
    if (!full) {
      for (quality = profile.quality.high; ; quality = Math.max(quality - 3, profile.quality.low)) {
        full = await encode(fullWidth, { quality });
        if (full.data.length <= profile.targetBytes || quality <= profile.quality.low) break;
      }
    }

    const smallerQuality = quality ?? profile.quality.high;
    const smaller = await Promise.all(
      profile.widths
        .filter((x) => x < fullWidth * 0.9)
        .map((x) => encode(x, quality === 100 ? { lossless: true } : { quality: smallerQuality })),
    );

    // Compare at one size, over the pixels a visitor sees.
    const pixels = (b: Buffer) =>
      sharp(b, options)
        .autoOrient()
        .flatten({ background: "#fff" })
        .toColourspace("srgb")
        .resize(512, 512, { fit: "fill" })
        .raw()
        .toBuffer();
    const [a, b] = await Promise.all([pixels(input), pixels(full.data)]);
    let sum = 0;
    for (let i = 0; i < a.length; i++) sum += ((a[i] ?? 0) - (b[i] ?? 0)) ** 2;
    const mse = sum / a.length;
    const psnr = mse === 0 ? 99 : Math.round(10 * Math.log10(65025 / mse) * 10) / 10;
    if (psnr < 28)
      throw new AdminError("The converted image does not match the original closely enough.", 422);

    const variants = [...smaller, full];
    for (const v of variants) {
      if (sniff(v.data) !== "webp") throw new AdminError("Conversion to WebP failed.", 500);
      if (Math.abs(v.width / v.height - w / h) > 0.02 * (w / h) && v.height > 50)
        throw new AdminError("The converted image changed shape.", 500);
    }
    return { ...base, quality, psnr, variants };
  } catch (error) {
    if (error instanceof AdminError) throw error;
    console.error(error);
    throw new AdminError("The image is damaged and could not be converted.", 422);
  }
}
