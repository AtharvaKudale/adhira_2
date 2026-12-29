import { useMemo, useState } from "react";
import { Copy, Link as LinkIcon, Upload } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { slotFor } from "@/lib/cms/slots";
import { slots } from "@/lib/media/slots";
import {
  ACCEPTED_LABEL,
  compressionPercent,
  PROFILE_IDS,
  usageOf,
  type Library,
  type MediaAsset,
  type MediaStatus,
  type ProfileId,
} from "@/lib/media/types";
import { UploadPanel, UrlPanel } from "./AddImages";
import { api, fileUrl, formatBytes, profileLabel, uploadImage, type Result } from "./api";
import { Btn, fieldClass, labelClass, Notice, panel, useAction, useReturnFocus } from "./ui";

const STATUS: Record<MediaStatus, string> = {
  pending: "Pending",
  validating: "Validating",
  processing: "Processing",
  optimized: "Optimized",
  ready: "Ready",
  failed: "Failed",
  archived: "Archived",
};

const slotName = (id: string) => {
  const s = slotFor(id);
  return s ? `${s.section}: ${s.label}` : id;
};

type GridProps = {
  library: Library;
  selected: string[];
  onSelect: (asset: MediaAsset) => void;
  readyOnly?: boolean;
};

/** Searchable, filterable list of every image. Newest first. */
export function MediaGrid({ library, selected, onSelect, readyOnly = false }: GridProps) {
  const [query, setQuery] = useState("");
  const [profile, setProfile] = useState<ProfileId | "">("");
  const [status, setStatus] = useState<MediaStatus | "">("");
  const [use, setUse] = useState<"" | "live" | "unused">("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return library.assets.filter((a) => {
      if (readyOnly ? a.status !== "ready" : status ? a.status !== status : a.status === "archived")
        return false;
      if (profile && a.profile !== profile) return false;
      if (use) {
        const u = usageOf(a.id, library);
        if (use === "live" ? !u.live.length : u.live.length + u.draft.length > 0) return false;
      }
      return !q || `${a.fileName} ${a.alt} ${a.caption}`.toLowerCase().includes(q);
    });
  }, [library, query, profile, status, use, readyOnly]);

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-4">
        <input
          type="search"
          aria-label="Search images"
          placeholder="Search images"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={fieldClass}
        />
        <select
          aria-label="Category"
          value={profile}
          onChange={(e) => setProfile(e.target.value as ProfileId | "")}
          className={fieldClass}
        >
          <option value="">All categories</option>
          {PROFILE_IDS.map((p) => (
            <option key={p} value={p}>
              {profileLabel(p)}
            </option>
          ))}
        </select>
        {!readyOnly && (
          <select
            aria-label="Status"
            value={status}
            onChange={(e) => setStatus(e.target.value as MediaStatus | "")}
            className={fieldClass}
          >
            <option value="">All except archived</option>
            {Object.entries(STATUS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Usage"
          value={use}
          onChange={(e) => setUse(e.target.value as typeof use)}
          className={fieldClass}
        >
          <option value="">Used or unused</option>
          <option value="live">On the website</option>
          <option value="unused">Not used</option>
        </select>
      </div>
      {shown.length === 0 ? (
        <p className="mt-5 rounded-lg border border-dashed border-slate-300 bg-card px-4 py-10 text-center text-sm text-muted-foreground">
          {library.assets.length === 0
            ? "No images yet. Upload one to get started."
            : "No images match."}
        </p>
      ) : (
        <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                onClick={() => onSelect(a)}
                aria-pressed={selected.includes(a.id)}
                className={cn(
                  "block w-full cursor-pointer overflow-hidden rounded-lg border border-border bg-card text-left hover:border-primary/50",
                  selected.includes(a.id) && "outline-2 outline-primary",
                )}
              >
                <span className="block aspect-[4/3] bg-secondary">
                  {a.variants.length > 0 && (
                    <img
                      src={fileUrl(a)}
                      alt={a.alt}
                      loading="lazy"
                      className="h-full w-full object-contain"
                    />
                  )}
                </span>
                <span className="block truncate px-3 pt-2.5 text-sm font-medium">{a.fileName}</span>
                <span
                  className={cn(
                    "block px-3 pb-2.5 text-xs text-muted-foreground",
                    a.status === "failed" && "text-destructive",
                  )}
                >
                  {STATUS[a.status]}
                  {a.size ? ` · ${a.width} × ${a.height} · ${formatBytes(a.size)}` : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MediaLibrary({
  library,
  reload,
  canAdd,
}: {
  library: Library;
  reload: () => Promise<void>;
  canAdd: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<"" | "upload" | "url">("");
  const [profile, setProfile] = useState<ProfileId>("gallery");
  const [progress, setProgress] = useState("");
  const { busy, error, run } = useAction();
  const focus = useReturnFocus();
  const open = library.assets.find((a) => a.id === openId);
  const unfinished = library.assets.filter((a) => a.status !== "ready" && a.status !== "archived");

  const convertAll = () =>
    run(async () => {
      let failed = 0;
      for (const [i, a] of unfinished.entries()) {
        setProgress(`Converting ${i + 1} of ${unfinished.length}`);
        await api<Result>(`uploads/${a.id}/process`, "POST").catch(() => failed++);
      }
      setProgress("");
      await reload();
      if (failed)
        throw new Error(
          `${failed} of ${unfinished.length} could not be converted. Open each one to see why.`,
        );
    });

  /** Copies the photos built into the site here, byte for byte when they already are optimized WebP. */
  const addBuiltIn = () =>
    run(async () => {
      const unique = [
        ...new Map(
          slots.flatMap((s) =>
            s.builtIn.map((p) => [
              p.src,
              {
                p,
                profile:
                  s.profile === "hero" || s.profile === "cover" ? ("gallery" as const) : s.profile,
              },
            ]),
          ),
        ).values(),
      ];
      for (const [i, { p, profile: as }] of unique.entries()) {
        setProgress(`Copying ${i + 1} of ${unique.length}`);
        const file = await (await fetch(p.src)).blob();
        await uploadImage(file, p.src.split("/").pop() ?? "image.webp", as, undefined, {
          alt: p.alt,
          caption: p.caption,
        });
      }
      setProgress("");
      await reload();
    });

  return (
    <div className="space-y-6">
      <section className={cn(panel, "space-y-4 p-6", !canAdd && "hidden")}>
        <div>
          <h2 className="font-semibold text-primary">Add Images</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {ACCEPTED_LABEL}. Converted to WebP automatically.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto]">
          <select
            aria-label="What are these images for?"
            value={profile}
            onChange={(e) => setProfile(e.target.value as ProfileId)}
            className={fieldClass}
          >
            {PROFILE_IDS.map((p) => (
              <option key={p} value={p}>
                {profileLabel(p)}
              </option>
            ))}
          </select>
          <Btn
            kind="primary"
            aria-expanded={adding === "upload"}
            onClick={() => setAdding(adding === "upload" ? "" : "upload")}
          >
            <Upload className="size-4" aria-hidden />
            Upload images
          </Btn>
          <Btn
            aria-expanded={adding === "url"}
            onClick={() => setAdding(adding === "url" ? "" : "url")}
          >
            <LinkIcon className="size-4" aria-hidden />
            Import from address
          </Btn>
          <Btn disabled={busy} onClick={addBuiltIn}>
            <Copy className="size-4" aria-hidden />
            Copy current website photos here
          </Btn>
        </div>
        {adding === "upload" && (
          <UploadPanel key={profile} profile={profile} multiple onAdded={() => void reload()} />
        )}
        {adding === "url" && (
          <UrlPanel profile={profile} hosts={library.importHosts} onAdded={() => void reload()} />
        )}
        {unfinished.length > 0 && (
          <Btn disabled={busy} onClick={convertAll}>
            Convert unfinished ({unfinished.length})
          </Btn>
        )}
        {progress && <Notice>{progress}</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
      </section>
      <Dialog open={open !== undefined} onOpenChange={(o) => !o && setOpenId(null)}>
        <DialogContent {...focus} className="max-h-[92dvh] max-w-3xl overflow-y-auto">
          {open && (
            <AssetDetails
              key={open.id}
              asset={open}
              library={library}
              reload={reload}
              onClose={() => setOpenId(null)}
              onReplaced={setOpenId}
            />
          )}
        </DialogContent>
      </Dialog>
      <MediaGrid
        library={library}
        selected={openId ? [openId] : []}
        onSelect={(a) => setOpenId(a.id)}
      />
      <UsagePanel library={library} />
    </div>
  );
}

function AssetDetails({
  asset: a,
  library,
  reload,
  onClose,
  onReplaced,
}: {
  asset: MediaAsset;
  library: Library;
  reload: () => Promise<void>;
  onClose: () => void;
  onReplaced: (id: string) => void;
}) {
  const [alt, setAlt] = useState(a.alt);
  const [caption, setCaption] = useState(a.caption);
  const [confirm, setConfirm] = useState("");
  const [replacing, setReplacing] = useState(false);
  const [note, setNote] = useState("");
  const { busy, error, run } = useAction();
  const use = usageOf(a.id, library);
  const url = a.width ? a.publicUrls[a.width] : undefined;
  const act = (f: () => Promise<unknown>, message = "") =>
    run(async () => {
      setNote("");
      await f();
      await reload();
      setNote(message);
    });

  return (
    <section aria-label="Image details" className="min-w-0 space-y-5">
      <div className="pr-8">
        <DialogTitle className="text-lg font-semibold break-all text-primary">
          {a.fileName}
        </DialogTitle>
        <DialogDescription className="mt-1 text-xs">
          {profileLabel(a.profile)}. {STATUS[a.status]}.
        </DialogDescription>
      </div>
      {a.error && <Notice tone="error">{a.error}</Notice>}
      {a.status === "ready" || a.status === "archived" ? (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {(["original", "full"] as const).map((w) => (
              <figure key={w}>
                <img
                  src={fileUrl(a, w)}
                  alt={`${w === "full" ? "Optimized" : "Original"} version`}
                  className="aspect-[4/3] w-full rounded-md bg-secondary object-contain"
                />
                <figcaption className="mt-2 text-sm">
                  {w === "full" ? (
                    <>
                      <strong>Optimized</strong> · WebP · {a.width} × {a.height} ·{" "}
                      {formatBytes(a.size ?? 0)}
                    </>
                  ) : (
                    <>
                      <strong>Original</strong> · {a.originalFormat?.toUpperCase()} ·{" "}
                      {a.originalWidth} × {a.originalHeight} · {formatBytes(a.originalSize)}
                    </>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="text-sm">
            {a.quality === null
              ? "Already an optimized WebP, so it was kept as it is."
              : `${compressionPercent(a.originalSize, a.size ?? 0)}% smaller${a.quality === 100 ? ", with no quality loss" : `, at quality ${a.quality}`}.`}
            {` Sizes: ${a.variants.map((v) => `${v.width}px`).join(", ")}. `}
            {use.live.length
              ? `On the website in ${use.live.map(slotName).join("; ")}.`
              : "Not on the website."}
            {use.draft.some((s) => !use.live.includes(s)) &&
              ` In the draft for ${use.draft.map(slotName).join("; ")}.`}
          </p>
        </>
      ) : (
        <Btn disabled={busy} onClick={() => act(() => api(`uploads/${a.id}/process`, "POST"))}>
          {busy ? "Converting…" : "Retry conversion"}
        </Btn>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <label className={labelClass}>
          Description for visitors who can't see it
          <input
            value={alt}
            maxLength={300}
            onChange={(e) => setAlt(e.target.value)}
            className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
          />
        </label>
        <label className={labelClass}>
          Caption
          <input
            value={caption}
            maxLength={300}
            onChange={(e) => setCaption(e.target.value)}
            className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <Btn
          kind="primary"
          disabled={busy || (alt === a.alt && caption === a.caption)}
          onClick={() => act(() => api(`assets/${a.id}`, "PATCH", { alt, caption }), "Saved.")}
        >
          Save text
        </Btn>
        {a.status === "ready" && (
          <>
            <Btn
              disabled={!url}
              title={url ? undefined : "Available after the image is published"}
              onClick={() =>
                act(
                  () => navigator.clipboard.writeText(new URL(url!, location.href).href),
                  "Address copied.",
                )
              }
            >
              Copy WebP address
            </Btn>
            <Btn
              onClick={() =>
                act(
                  () =>
                    navigator.clipboard.writeText(
                      new URL(fileUrl(a, "original"), location.href).href,
                    ),
                  "Address copied. It only opens for signed-in staff.",
                )
              }
            >
              Copy original address
            </Btn>
            <a
              href={`${fileUrl(a, "full")}?download`}
              className="inline-flex min-h-10 items-center rounded-md border border-primary/25 px-4 text-sm font-medium text-primary hover:border-primary hover:bg-primary/5"
            >
              Download WebP
            </a>
            <Btn
              disabled={use.draft.length === 0}
              title={use.draft.length ? undefined : "This image isn't used in any section"}
              onClick={() => setReplacing(!replacing)}
            >
              Replace image
            </Btn>
            <Btn
              disabled={busy || use.live.length + use.draft.length > 0}
              onClick={() => act(() => api(`assets/${a.id}/archive`, "POST"))}
            >
              Archive
            </Btn>
          </>
        )}
        {a.status === "archived" && (
          <Btn onClick={() => act(() => api(`assets/${a.id}/restore`, "POST"))}>Restore</Btn>
        )}
      </div>
      {replacing && (
        <div className="space-y-3 border-t border-border pt-5">
          <p className="text-sm">
            The new image takes this one's place in every section, as a draft. Visitors see it after
            you publish.
          </p>
          <UploadPanel
            profile={a.profile}
            multiple={false}
            onAdded={([next]) =>
              next &&
              void act(async () => {
                await api(`assets/${a.id}/replace`, "POST", { newId: next.id });
                await reload();
                onReplaced(next.id);
              })
            }
          />
        </div>
      )}
      {a.status !== "ready" && (
        <div className="flex flex-wrap items-end gap-3 border-t border-border pt-5">
          <label className={cn(labelClass, "min-w-60 flex-1")}>
            To delete permanently, type the file name
            <input
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
            />
          </label>
          <Btn
            kind="danger"
            disabled={busy || confirm !== a.fileName}
            onClick={() =>
              void act(async () => {
                await api(`assets/${a.id}`, "DELETE", { confirm });
                onClose();
              })
            }
          >
            Delete permanently
          </Btn>
        </div>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {note && <Notice>{note}</Notice>}
    </section>
  );
}

function UsagePanel({ library: { usage, assets } }: { library: Library }) {
  const c = usage.cloudinary;
  return (
    <section aria-label="Storage" className={cn(panel, "space-y-2 p-5 text-sm")}>
      <p>
        <strong>Storage:</strong> {usage.storage}. {assets.length} images,{" "}
        {formatBytes(usage.originalBytes)} of originals and {formatBytes(usage.optimizedBytes)} of
        WebP files.
      </p>
      {c.state === "off" && (
        <p className="text-muted-foreground">
          Cloudinary is not connected. Images are converted and stored without it.
        </p>
      )}
      {c.state === "error" && <Notice tone="error">{c.message}</Notice>}
      {(c.state === "ok" || c.state === "limit") && (
        <p>
          <strong>Cloudinary:</strong> {Math.round(c.usedPercent)}% of the plan used,{" "}
          {formatBytes(c.storageBytes)} stored, {formatBytes(c.bandwidthBytes)} delivered,{" "}
          {c.transformations} transformations.
        </p>
      )}
      {c.state === "limit" && (
        <Notice tone="error">
          Cloudinary is close to its plan limit. New images use the main storage instead, so there
          is no extra charge.
        </Notice>
      )}
    </section>
  );
}
