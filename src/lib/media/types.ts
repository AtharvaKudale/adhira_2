/** Shared by the admin panel and the server. Nothing here may import server code. */

export type ProfileId =
  "hero" | "cover" | "gallery" | "thumbnail" | "team" | "testimonial" | "logo" | "floorplan";

export type Profile = {
  label: string;
  maxWidth: number;
  /** Encoder quality: starts at `high` and never drops below `low` to hit a size target. */
  quality: { high: number; low: number };
  /** Size the encoder aims for. A target, not a hard limit. */
  targetBytes: number;
  /** Widths worth generating for the places this profile is used. */
  widths: number[];
  lossless?: "always" | "when-small";
};

const KB = 1024;

export const PROFILES: Record<ProfileId, Profile> = {
  hero: {
    label: "Hero",
    maxWidth: 1920,
    quality: { high: 90, low: 85 },
    targetBytes: 400 * KB,
    widths: [640, 1024, 1600, 1920],
  },
  cover: {
    label: "Property cover",
    maxWidth: 1600,
    quality: { high: 88, low: 80 },
    targetBytes: 300 * KB,
    widths: [480, 768, 1280, 1600],
  },
  gallery: {
    label: "Gallery",
    maxWidth: 1920,
    quality: { high: 90, low: 82 },
    targetBytes: 350 * KB,
    widths: [480, 768, 1280, 1920],
  },
  thumbnail: {
    label: "Thumbnail",
    maxWidth: 640,
    quality: { high: 85, low: 75 },
    targetBytes: 100 * KB,
    widths: [320, 640],
  },
  team: {
    label: "Team",
    maxWidth: 800,
    quality: { high: 88, low: 78 },
    targetBytes: 120 * KB,
    widths: [320, 480, 800],
  },
  testimonial: {
    label: "Testimonial",
    maxWidth: 400,
    quality: { high: 86, low: 78 },
    targetBytes: 60 * KB,
    widths: [320, 400],
  },
  logo: {
    label: "Logo",
    maxWidth: 1920,
    quality: { high: 100, low: 95 },
    targetBytes: 200 * KB,
    widths: [],
    lossless: "always",
  },
  floorplan: {
    label: "Floor plan or map",
    maxWidth: 2560,
    quality: { high: 95, low: 90 },
    targetBytes: 600 * KB,
    widths: [768, 1280],
    lossless: "when-small",
  },
};

export const PROFILE_IDS = Object.keys(PROFILES) as ProfileId[];

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export const MAX_PIXELS = 60_000_000;
export const ACCEPTED_LABEL = "PNG, JPG, WebP, AVIF or TIFF, up to 20 MB";
export const ACCEPT_ATTR = "image/png,image/jpeg,image/webp,image/avif,image/tiff";

export type MediaStatus =
  "pending" | "validating" | "processing" | "optimized" | "ready" | "failed" | "archived";

export type Variant = { width: number; height: number; size: number; key: string };

export type MediaAsset = {
  id: string;
  fileName: string;
  status: MediaStatus;
  error: string | null;
  profile: ProfileId;
  source: "upload" | "url";
  sourceUrl: string | null;
  /** SHA-256 of the original bytes; used to detect duplicates. */
  hash: string | null;
  originalKey: string;
  originalFormat: string | null;
  originalSize: number;
  originalWidth: number | null;
  originalHeight: number | null;
  /** The largest generated WebP. */
  width: number | null;
  height: number | null;
  size: number | null;
  quality: number | null;
  /** Similarity to the source in dB. Above about 35 is visually indistinguishable. */
  psnr: number | null;
  animated: boolean;
  hasAlpha: boolean;
  variants: Variant[];
  /** Public URL by variant width, present once the image has been published. */
  publicUrls: Record<string, string>;
  cloudinary: {
    publicId: string;
    assetId: string;
    version: number;
    secureUrl: string;
    folder: string;
  } | null;
  alt: string;
  caption: string;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
};

/** One image placed in a website section. */
export type Placement = { mediaId: string; alt: string; caption: string; sitePhoto: boolean };
export type Placements = Record<string, Placement[]>;

/** A published placement with everything the public page needs to render it. */
export type PublishedPhoto = {
  mediaId: string;
  src: string;
  srcSet: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  sitePhoto: boolean;
};
export type PublishedImages = Record<string, PublishedPhoto[]>;

export type Revision = { id: string; at: string; by: string; placements: Placements };

export type Library = {
  assets: MediaAsset[];
  draft: Placements;
  live: Placements;
  revisions: Revision[];
  usage: Usage;
  importHosts: string[];
};

export type Usage = {
  storage: string;
  originalBytes: number;
  optimizedBytes: number;
  cloudinary:
    | { state: "off" }
    | { state: "error"; message: string }
    | {
        state: "ok" | "limit";
        usedPercent: number;
        storageBytes: number;
        bandwidthBytes: number;
        transformations: number;
      };
};

export type Session = {
  /** Whether "Sign in with Google" is set up. */
  google: boolean;
  mode: "local" | "database" | "disabled";
  user: {
    id: string;
    name: string;
    email: string;
    roles: string[];
    isSuper: boolean;
    permissions: string[];
  } | null;
  /** Local test mode only: shown on the login page so the panel can be tried. */
  sample: { email: string; password: string } | null;
};

/** Percentage saved. Negative when the WebP came out larger than the source. */
export function compressionPercent(original: number, optimized: number): number {
  return original > 0 ? Math.round((1 - optimized / original) * 1000) / 10 : 0;
}

export function usageOf(id: string, lib: Pick<Library, "draft" | "live" | "revisions">) {
  const slots = (p: Placements) =>
    Object.keys(p).filter((k) => p[k]?.some((x) => x.mediaId === id));
  return {
    live: slots(lib.live),
    draft: slots(lib.draft),
    revisions: lib.revisions.filter((r) => slots(r.placements).length > 0).length,
  };
}
