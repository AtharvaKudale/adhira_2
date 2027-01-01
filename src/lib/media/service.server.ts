import { AdminError } from "./config.server";
import { cloudinaryUsage, publishToCloudinary, removeFromCloudinary } from "./cloudinary.server";
import { fetchImage, importHosts, type ImportDeps } from "./import-url.server";
import { processImage, sha256 } from "./pipeline.server";
import { slotFor } from "@/lib/cms/slots";
import type { State, Store } from "./store.server";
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

/** New content for some image places. `null` means the place goes back to its original photo. */
export type SlotPatch = Record<string, { items: Placement[]; photos: PublishedPhoto[] } | null>;

/** Puts prepared images live. Runs inside the same transaction as the text they belong to. */
export function applyPatch(
  now: State,
  patch: SlotPatch,
  by: string,
  syncDraft = true,
): Partial<State> {
  const live = { ...now.live };
  const draft = { ...now.draft };
  const published = { ...now.published };
  for (const [slot, value] of Object.entries(patch)) {
    if (value) {
      live[slot] = value.items;
      published[slot] = value.photos;
      if (syncDraft) draft[slot] = value.items;
    } else {
      delete live[slot];
      delete published[slot];
      if (syncDraft) delete draft[slot];
    }
  }
  if (JSON.stringify(live) === JSON.stringify(now.live)) return { draft, published };
  const revision = { id: crypto.randomUUID(), at: new Date().toISOString(), by, placements: live };
  return {
    draft,
    live,
    published,
    revisions: [revision, ...now.revisions].slice(0, KEEP_REVISIONS),
  };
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
      // The browser sends the file straight to storage, so its real size is only known here.
      const original = await this.store.get("private", asset.originalKey, MAX_UPLOAD_BYTES);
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
    if (
      use.live.length ||
      use.draft.length ||
      use.revisions ||
      (await this.store.usedElsewhere(id))
    )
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
    const slot = slotFor(slotId);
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
    await this.store.updateState(({ draft }) => {
      const next = { ...draft };
      if (placed) next[slotId] = placed;
      else delete next[slotId];
      return { draft: next };
    });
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
   * Stores every file publicly and works out what the page needs. Nothing changes for visitors
   * until the result is applied, so a failure part-way leaves the current images showing.
   */
  async prepare(slots: string[], from?: Placements): Promise<SlotPatch> {
    const state = await this.store.getState();
    const source = from ?? state.draft;
    const patch: SlotPatch = {};
    const done = new Map<string, MediaAsset>();
    for (const slot of slots) {
      const items = source[slot];
      if (!items) {
        patch[slot] = null;
        continue;
      }
      const photos: PublishedPhoto[] = [];
      for (const item of items) {
        const asset =
          done.get(item.mediaId) ?? (await this.makePublic(await this.must(item.mediaId)));
        done.set(item.mediaId, asset);
        photos.push(toPhoto(asset, item));
      }
      patch[slot] = { items, photos };
    }
    return patch;
  }

  /** Publishes image drafts: all of them, or only the places named. */
  async publish(only?: string[], from?: Placements) {
    const state = await this.store.getState();
    const source = from ?? state.draft;
    const changed = [...new Set([...Object.keys(source), ...Object.keys(state.live)])].filter(
      (slot) =>
        (!only || only.includes(slot)) &&
        (from !== undefined || JSON.stringify(source[slot]) !== JSON.stringify(state.live[slot])),
    );
    const patch = await this.prepare(changed, source);
    await this.store.updateState((now) => applyPatch(now, patch, this.actor));
    return changed;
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

  async restoreRevision(id: string): Promise<string[]> {
    if (id === "built-in") return this.publish(undefined, {});
    const revision = (await this.store.getState()).revisions.find((r) => r.id === id);
    if (!revision) throw new AdminError("That saved version no longer exists.", 404);
    // Images archived since then are needed again.
    const ids = new Set(
      Object.values(revision.placements).flatMap((items) => items.map((i) => i.mediaId)),
    );
    for (const mediaId of ids) await this.setArchived(mediaId, false);
    return this.publish(undefined, revision.placements);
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
