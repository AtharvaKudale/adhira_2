import { AdminError, adminMode } from "./config.server";
import { cloudinaryUsage, publishToCloudinary, removeFromCloudinary } from "./cloudinary.server";
import { fetchImage, importHosts, type ImportDeps } from "./import-url.server";
import { processImage, sha256 } from "./pipeline.server";
import { slotById } from "./slots";
import { LocalStore, SupabaseStore, type Store } from "./store.server";
import {
  MAX_UPLOAD_BYTES,
  PROFILES,
  usageOf,
  type Library,
  type MediaAsset,
  type Placement,
  type Placements,
  type ProfileId,
  type PublishedImages,
  type PublishedPhoto,
} from "./types";

const KEEP_REVISIONS = 20;

let cache: { at: number; value: PublishedImages } | null = null;
const CACHE_MS = 30_000;

/** Never throws and never blocks the page for long: visitors fall back to the last or built-in photos. */
export async function publishedImages(): Promise<PublishedImages> {
  const mode = adminMode();
  if (mode === "disabled") return {};
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.value;
  try {
    const value =
      mode === "local"
        ? (await new LocalStore().getState()).published
        : await new SupabaseStore(null).published();
    cache = { at: Date.now(), value };
  } catch (error) {
    console.error(
      "Published images unavailable; showing the last known photos.",
      error instanceof Error ? error.message : "",
    );
    cache = { at: Date.now(), value: cache?.value ?? {} };
  }
  return cache.value;
}

export class MediaService {
  constructor(
    private readonly store: Store,
    private readonly actor: string,
  ) {}

  async library(): Promise<Library> {
    const [assets, state, cloudinary] = await Promise.all([
      this.store.listAssets(),
      this.store.getState(),
      cloudinaryUsage(),
    ]);
    const sum = (f: (a: MediaAsset) => number) => assets.reduce((n, a) => n + f(a), 0);
    return {
      assets,
      draft: state.draft,
      live: state.live,
      revisions: state.revisions,
      importHosts: importHosts(),
      usage: {
        storage: this.store.name,
        originalBytes: sum((a) => a.originalSize),
        optimizedBytes: sum((a) => a.variants.reduce((n, v) => n + v.size, 0)),
        cloudinary,
      },
    };
  }

  private async must(id: string) {
    const asset = await this.store.getAsset(id);
    if (!asset) throw new AdminError("That image no longer exists.", 404);
    return asset;
  }

  private newAsset(
    fileName: string,
    size: number,
    profile: ProfileId,
    more: Partial<MediaAsset> = {},
  ): MediaAsset {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    return {
      id,
      fileName: fileName.replace(/[\p{Cc}<>]/gu, "").slice(-120) || "image",
      status: "pending",
      error: null,
      profile,
      source: "upload",
      sourceUrl: null,
      hash: null,
      originalKey: `originals/${id}`,
      originalFormat: null,
      originalSize: size,
      originalWidth: null,
      originalHeight: null,
      width: null,
      height: null,
      size: null,
      quality: null,
      psnr: null,
      animated: false,
      hasAlpha: false,
      variants: [],
      publicUrls: {},
      cloudinary: null,
      alt: "",
      caption: "",
      createdAt: now,
      updatedAt: now,
      createdBy: this.actor,
      ...more,
    };
  }

  private async save(asset: MediaAsset, patch: Partial<MediaAsset>) {
    const next = { ...asset, ...patch, updatedAt: new Date().toISOString() };
    await this.store.saveAsset(next);
    return next;
  }

  /** Step 1 of an upload: record it and tell the browser where to send the file. */
  async startUpload(
    fileName: string,
    size: number,
    profile: ProfileId,
    text: { alt: string; caption: string },
  ) {
    if (size > MAX_UPLOAD_BYTES) throw new AdminError("The image is larger than 20 MB.", 413);
    const asset = this.newAsset(fileName, size, profile, text);
    const target = await this.store.uploadTarget(asset.id, asset.originalKey);
    await this.store.saveAsset(asset);
    return { asset, target };
  }

  /** Step 2 in local mode, where the browser sends the file to this server. */
  async receive(id: string, request: Request) {
    const asset = await this.must(id);
    if (asset.status !== "pending" && asset.status !== "failed")
      throw new AdminError("That upload is already complete.", 409);
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (request.body) {
      const reader = request.body.getReader();
      for (let r = await reader.read(); !r.done; r = await reader.read()) {
        size += r.value.length;
        if (size > MAX_UPLOAD_BYTES) {
          await reader.cancel();
          await this.save(asset, { status: "failed", error: "The image is larger than 20 MB." });
          throw new AdminError("The image is larger than 20 MB.", 413);
        }
        chunks.push(r.value);
      }
    }
    await this.store.put(
      "private",
      asset.originalKey,
      Buffer.concat(chunks),
      "application/octet-stream",
    );
  }

  /** Step 3: validate, convert and store. Also used to retry. Returns an existing image for a duplicate. */
  async process(id: string): Promise<{ asset: MediaAsset; duplicate: boolean }> {
    let asset = await this.must(id);
    if (asset.status === "ready") return { asset, duplicate: false };
    if (asset.status === "archived") throw new AdminError("Restore the image first.", 409);
    asset = await this.save(asset, { status: "validating", error: null });
    try {
      const original = await this.store.get("private", asset.originalKey);
      if (!original)
        throw new AdminError("The file did not finish uploading. Upload it again.", 409);
      const twin = await this.findTwin(sha256(original), asset.profile, asset.id);
      if (twin) {
        await this.store.remove("private", asset.originalKey);
        await this.store.removeAsset(asset.id);
        return {
          asset: twin.status === "archived" ? await this.save(twin, { status: "ready" }) : twin,
          duplicate: true,
        };
      }
      asset = await this.save(asset, { status: "processing" });
      const p = await processImage(original, asset.profile);
      // The name contains a hash of the contents, so a new image always gets a new address.
      const variants = p.variants.map((v) => ({
        width: v.width,
        height: v.height,
        size: v.data.length,
        key: `site/${sha256(v.data).slice(0, 16)}-${v.width}.webp`,
      }));
      asset = await this.save(asset, { status: "optimized" });
      await Promise.all(
        p.variants.map((v, i) => this.store.put("private", variants[i]!.key, v.data, "image/webp")),
      );
      const full = variants[variants.length - 1]!;
      asset = await this.save(asset, {
        status: "ready",
        hash: p.hash,
        originalFormat: p.format,
        originalSize: original.length,
        originalWidth: p.originalWidth,
        originalHeight: p.originalHeight,
        width: full.width,
        height: full.height,
        size: full.size,
        quality: p.quality,
        psnr: p.psnr,
        animated: p.animated,
        hasAlpha: p.hasAlpha,
        variants,
      });
      return { asset, duplicate: false };
    } catch (error) {
      const message =
        error instanceof AdminError ? error.message : "The image could not be processed.";
      await this.save(asset, { status: "failed", error: message }).catch(() => undefined);
      throw error;
    }
  }

  private async findTwin(hash: string, profile: ProfileId, notId: string) {
    return (
      (await this.store.listAssets()).find(
        (a) => a.hash === hash && a.profile === profile && a.id !== notId,
      ) ?? null
    );
  }

  async importUrl(raw: string, profile: ProfileId, deps?: ImportDeps) {
    const { data, fileName, url } = await fetchImage(raw, deps);
    const asset = this.newAsset(fileName, data.length, profile, { source: "url", sourceUrl: url });
    await this.store.put("private", asset.originalKey, data, "application/octet-stream");
    await this.store.saveAsset(asset);
    try {
      return await this.process(asset.id);
    } catch (error) {
      // Nothing useful to retry: the address did not hold a usable image.
      await this.store.remove("private", asset.originalKey);
      await this.store.removeAsset(asset.id);
      throw error;
    }
  }

  async describe(id: string, patch: { alt: string; caption: string }) {
    return this.save(await this.must(id), patch);
  }

  async setArchived(id: string, archived: boolean) {
    const asset = await this.must(id);
    if (archived) {
      const use = usageOf(id, await this.store.getState());
      if (use.live.length || use.draft.length)
        throw new AdminError("This image is in use on the website or in a draft.", 409);
      if (asset.status !== "ready")
        throw new AdminError("Only finished images can be archived.", 409);
      return this.save(asset, { status: "archived" });
    }
    return asset.status === "archived" ? this.save(asset, { status: "ready" }) : asset;
  }

  /** Permanent. Refused while anything, including an older published version, still refers to the image. */
  async remove(id: string, confirmName: string) {
    const asset = await this.must(id);
    const use = usageOf(id, await this.store.getState());
    if (use.live.length || use.draft.length || use.revisions)
      throw new AdminError(
        "This image can't be deleted: the website, a draft or a saved version still uses it.",
        409,
      );
    if (asset.status !== "archived" && asset.status !== "failed" && asset.status !== "pending")
      throw new AdminError("Archive the image before deleting it.", 409);
    if (confirmName !== asset.fileName) throw new AdminError("Type the file name to confirm.", 400);
    const others = new Set(
      (await this.store.listAssets())
        .filter((a) => a.id !== id)
        .flatMap((a) => a.variants.map((v) => v.key)),
    );
    if (asset.cloudinary) await removeFromCloudinary(asset.cloudinary.publicId);
    await this.store.removeAsset(id);
    await this.store.remove("private", asset.originalKey);
    for (const v of asset.variants.filter((v) => !others.has(v.key))) {
      await this.store.remove("private", v.key);
      await this.store.remove("public", v.key);
    }
  }

  /** Reads a stored file for a signed-in admin. Unpublished images are only reachable this way. */
  async file(id: string, which: string) {
    const asset = await this.must(id);
    if (which === "original") {
      const data = await this.store.get("private", asset.originalKey);
      return data && asset.originalFormat
        ? { data, type: `image/${asset.originalFormat}`, name: asset.fileName }
        : null;
    }
    const v =
      which === "full"
        ? asset.variants.at(-1)
        : asset.variants.find((x) => String(x.width) === which);
    const data = v ? await this.store.get("private", v.key) : null;
    return data
      ? { data, type: "image/webp", name: `${asset.fileName.replace(/\.\w+$/, "")}.webp` }
      : null;
  }

  /** If the image was prepared for a smaller use, prepares it again from the original. */
  private async fitProfile(asset: MediaAsset, profile: ProfileId): Promise<MediaAsset> {
    const wanted = Math.min(PROFILES[profile].maxWidth, asset.originalWidth ?? 0);
    if (asset.animated || (asset.width ?? 0) >= wanted) return asset;
    const twin = asset.hash ? await this.findTwin(asset.hash, profile, asset.id) : null;
    if (twin?.status === "ready") return twin;
    const original = await this.store.get("private", asset.originalKey);
    if (!original) return asset;
    const copy = this.newAsset(asset.fileName, original.length, profile, {
      alt: asset.alt,
      caption: asset.caption,
      source: asset.source,
      sourceUrl: asset.sourceUrl,
    });
    await this.store.put("private", copy.originalKey, original, "application/octet-stream");
    await this.store.saveAsset(copy);
    return (await this.process(copy.id)).asset;
  }

  /** Puts images in a website section as a draft. `null` goes back to the built-in photo. */
  async place(slotId: string, items: Placement[] | null) {
    const slot = slotById.get(slotId);
    if (!slot) throw new AdminError("That website section does not exist.", 404);
    if (items && !slot.many && items.length !== 1)
      throw new AdminError("This section holds exactly one image.");
    let placed: Placement[] | null = null;
    if (items) {
      placed = [];
      for (const item of items) {
        const asset = await this.must(item.mediaId);
        if (asset.status !== "ready")
          throw new AdminError(`"${asset.fileName}" is not ready to use.`, 409);
        if (!item.alt.trim())
          throw new AdminError("Describe the image first, for visitors who can't see it.");
        if (
          slot.ratio &&
          Math.abs((asset.width ?? 1) / (asset.height ?? 1) / slot.ratio - 1) > 0.02
        )
          throw new AdminError(
            `This image must have the same shape as the current one (${slot.ratio.toFixed(2)} times as wide as it is tall).`,
          );
        placed.push({ ...item, mediaId: (await this.fitProfile(asset, slot.profile)).id });
      }
      if (new Set(placed.map((p) => p.mediaId)).size !== placed.length)
        throw new AdminError("The same image is in the list twice.");
    }
    const { draft } = await this.store.getState();
    const next = { ...draft };
    if (placed) next[slotId] = placed;
    else delete next[slotId];
    await this.store.saveState({ draft: next });
  }

  /** Swaps one image for another everywhere it is used, as a draft. */
  async replace(oldId: string, newId: string) {
    const { draft } = await this.store.getState();
    const slots = usageOf(oldId, { draft, live: {}, revisions: [] }).draft;
    if (slots.length === 0) throw new AdminError("That image is not used in any section.", 409);
    for (const slot of slots)
      await this.place(
        slot,
        draft[slot]!.map((p) => (p.mediaId === oldId ? { ...p, mediaId: newId } : p)),
      );
    return slots;
  }

  /**
   * Makes the draft live. Every file is stored publicly before the site switches over, so a
   * failure part-way leaves the current images showing.
   */
  async publish(target?: Placements) {
    const state = await this.store.getState();
    const draft = target ?? state.draft;
    const published: PublishedImages = {};
    const done = new Map<string, MediaAsset>();
    for (const [slot, items] of Object.entries(draft)) {
      published[slot] = [];
      for (const item of items) {
        const asset =
          done.get(item.mediaId) ?? (await this.makePublic(await this.must(item.mediaId)));
        done.set(item.mediaId, asset);
        published[slot].push(toPhoto(asset, item));
      }
    }
    const revision = {
      id: crypto.randomUUID(),
      at: new Date().toISOString(),
      by: this.actor,
      placements: draft,
    };
    await this.store.saveState({
      draft,
      live: draft,
      published,
      revisions: [revision, ...state.revisions].slice(0, KEEP_REVISIONS),
    });
    cache = null;
  }

  private async makePublic(asset: MediaAsset) {
    if (asset.status !== "ready")
      throw new AdminError(`"${asset.fileName}" is not ready to publish.`, 409);
    if (asset.variants.every((v) => asset.publicUrls[v.width])) return asset;
    const files = await Promise.all(asset.variants.map((v) => this.store.get("private", v.key)));
    if (files.some((f) => !f))
      throw new AdminError(
        `"${asset.fileName}" is missing from storage. Nothing was changed.`,
        502,
      );
    // Main storage always gets a copy, so the site can move off Cloudinary at any time.
    await Promise.all(
      asset.variants.map((v, i) => this.store.put("public", v.key, files[i]!, "image/webp")),
    );
    const cloud = asset.animated ? null : await publishToCloudinary(asset, files.at(-1)!);
    const urls =
      cloud?.urls ??
      Object.fromEntries(asset.variants.map((v) => [v.width, this.store.publicUrl(v.key)]));
    return this.save(asset, { publicUrls: urls, cloudinary: cloud?.info ?? null });
  }

  async restoreRevision(id: string) {
    if (id === "built-in") return this.publish({});
    const revision = (await this.store.getState()).revisions.find((r) => r.id === id);
    if (!revision) throw new AdminError("That saved version no longer exists.", 404);
    // Images archived since then are needed again.
    const ids = new Set(
      Object.values(revision.placements).flatMap((items) => items.map((i) => i.mediaId)),
    );
    for (const mediaId of ids) await this.setArchived(mediaId, false);
    await this.publish(revision.placements);
  }
}

function toPhoto(asset: MediaAsset, item: Placement): PublishedPhoto {
  const url = (w: number) => asset.publicUrls[w] ?? "";
  const width = asset.width ?? 0;
  return {
    mediaId: asset.id,
    src: url(width),
    srcSet:
      asset.variants.length > 1
        ? asset.variants.map((v) => `${url(v.width)} ${v.width}w`).join(", ")
        : "",
    width,
    height: asset.height ?? 0,
    alt: item.alt,
    caption: item.caption,
    sitePhoto: item.sitePhoto,
  };
}
