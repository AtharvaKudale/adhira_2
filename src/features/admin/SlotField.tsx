import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { slotFor } from "@/lib/cms/slots";
import type { Slot } from "@/lib/media/slots";
import type { Library, MediaAsset, Placement } from "@/lib/media/types";
import { cn } from "@/lib/utils";
import { UploadPanel, UrlPanel } from "./AddImages";
import { fileUrl, savePlacements } from "./api";
import { useAdmin } from "./context";
import { MediaGrid } from "./MediaLibrary";
import { changedSlots } from "./sections";
import {
  Badge,
  Btn,
  fieldClass,
  labelClass,
  Notice,
  panel,
  Tabs,
  useAction,
  useReturnFocus,
} from "./ui";

type Props = { library: Library; reload: () => Promise<void> };

/** What a place on the website will show after the next publish. */
export function slotView(slot: Slot, library: Library) {
  const placed = library.draft[slot.id];
  return {
    images: placed
      ? placed.flatMap((p) => {
          const a = library.assets.find((x) => x.id === p.mediaId);
          return a ? [{ src: fileUrl(a), alt: p.alt }] : [];
        })
      : slot.builtIn.map((p) => ({ src: p.src, alt: p.alt })),
    state: changedSlots(library).includes(slot.id) ? "draft" : placed ? "published" : "original",
  } as const;
}

/** One image place inside a form: what it shows, and a way to change it. */
export function SlotField({
  slot: id,
  label,
  disabled = false,
  onSaved,
}: {
  slot: string;
  label?: string | undefined;
  disabled?: boolean;
  onSaved?: (() => void) | undefined;
}) {
  const { library, reloadLibrary } = useAdmin();
  const [editing, setEditing] = useState(false);
  const focus = useReturnFocus();
  const slot = slotFor(id);
  if (!slot) return null;
  const name = label ?? slot.label;
  if (!library)
    return (
      <p className="text-sm text-muted-foreground">
        {name}: your role can't see the media library.
      </p>
    );
  const { images, state } = slotView(slot, library);
  return (
    <div className={cn(panel, "p-4")}>
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
          {images.slice(0, 6).map((i) => (
            <img
              key={i.src}
              src={i.src}
              alt={i.alt}
              loading="lazy"
              className={cn(
                "h-20 w-28 rounded-md bg-secondary",
                slot.profile === "logo" ? "object-contain p-2" : "object-cover",
              )}
            />
          ))}
          {images.length > 6 && <span className="text-sm">and {images.length - 6} more</span>}
          <div className="min-w-0 space-y-1.5">
            <p className="text-sm font-semibold text-primary">{name}</p>
            {images.length === 0 ? (
              <Badge tone="grey">No image</Badge>
            ) : state === "draft" ? (
              <Badge tone="amber">Not published</Badge>
            ) : (
              <Badge tone={state === "published" ? "green" : "grey"}>
                {state === "published" ? "Published" : "Original"}
              </Badge>
            )}
          </div>
        </div>
        {!disabled && (
          <Btn onClick={() => setEditing(true)} aria-label={`Change ${name}`}>
            {images.length ? "Change" : "Add"}
          </Btn>
        )}
      </div>
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent {...focus} className="max-h-[92dvh] max-w-4xl overflow-y-auto">
          <SlotEditor
            slot={{ ...slot, label: name }}
            library={library}
            reload={reloadLibrary}
            onDone={() => {
              setEditing(false);
              onSaved?.();
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

const TABS = [
  ["upload", "Upload"],
  ["url", "From address"],
  ["library", "Media Library"],
] as const;

function SlotEditor({ slot, library, reload, onDone }: Props & { slot: Slot; onDone: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("upload");
  const [items, setItems] = useState<Placement[]>(library.draft[slot.id] ?? []);
  // Images added in this window, before the library reloads.
  const [fresh, setFresh] = useState<MediaAsset[]>([]);
  const { busy, error, run } = useAction();
  const find = (id: string) =>
    fresh.find((a) => a.id === id) ?? library.assets.find((a) => a.id === id);

  const add = (assets: MediaAsset[]) => {
    setFresh((f) => [...f, ...assets]);
    setItems((now) => {
      const next = assets
        .filter((a) => !now.some((i) => i.mediaId === a.id))
        .map((a): Placement => ({
          mediaId: a.id,
          alt: a.alt,
          caption: a.caption,
          sitePhoto: slot.profile === "logo",
        }));
      return slot.many ? [...now, ...next] : next.length ? next.slice(0, 1) : now;
    });
    void reload();
  };
  const patch = (id: string, p: Partial<Placement>) =>
    setItems((now) => now.map((i) => (i.mediaId === id ? { ...i, ...p } : i)));
  const move = (index: number, by: number) =>
    setItems((now) => {
      const next = [...now];
      const [item] = next.splice(index, 1);
      if (item) next.splice(index + by, 0, item);
      return next;
    });
  const save = (value: Placement[] | null) =>
    run(async () => {
      await savePlacements(slot.id, value);
      await reload();
      onDone();
    });

  return (
    <div className="min-w-0 space-y-6">
      <div className="pr-8">
        <DialogTitle className="text-lg font-semibold text-primary">
          {slot.section}: {slot.label}
        </DialogTitle>
        <DialogDescription className="mt-1 text-sm">
          {slot.many ? "Add one or more images." : "Choose one image."} Nothing changes on the
          website until you publish.
          {slot.many &&
            slot.builtIn.length > 0 &&
            !library.draft[slot.id] &&
            " Saving here replaces the original images in this section."}
        </DialogDescription>
      </div>
      <Tabs label="Where to get the image" tabs={TABS} value={tab} onChange={setTab} />
      <div role="tabpanel">
        {tab === "upload" && (
          <UploadPanel profile={slot.profile} multiple={slot.many} onAdded={add} />
        )}
        {tab === "url" && (
          <UrlPanel profile={slot.profile} hosts={library.importHosts} onAdded={add} />
        )}
        {tab === "library" && (
          <MediaGrid
            library={library}
            readyOnly
            selected={items.map((i) => i.mediaId)}
            onSelect={(a) => add([a])}
          />
        )}
      </div>
      {items.length > 0 && (
        <ul className="space-y-4 border-t border-border pt-6" aria-label="Chosen images">
          {items.map((item, i) => {
            const a = find(item.mediaId);
            return (
              <li key={item.mediaId} className="grid gap-4 sm:grid-cols-[10rem_1fr]">
                <div>
                  {a && (
                    <img
                      src={fileUrl(a)}
                      alt="Preview"
                      className="aspect-[4/3] w-full rounded-md bg-secondary object-contain"
                    />
                  )}
                </div>
                <div className="space-y-3">
                  <label className={labelClass}>
                    Description for visitors who can't see it (required)
                    <input
                      value={item.alt}
                      maxLength={300}
                      onChange={(e) => patch(item.mediaId, { alt: e.target.value })}
                      className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
                    />
                  </label>
                  {slot.profile !== "logo" && (
                    <>
                      <label className={labelClass}>
                        Caption
                        <input
                          value={item.caption}
                          maxLength={300}
                          onChange={(e) => patch(item.mediaId, { caption: e.target.value })}
                          className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
                        />
                      </label>
                      <label className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={item.sitePhoto}
                          onChange={(e) => patch(item.mediaId, { sitePhoto: e.target.checked })}
                          className="mt-1"
                        />
                        This is a real photo or plan of the property. Leave unticked to keep the
                        “Representative image” label.
                      </label>
                    </>
                  )}
                  {slot.many && (
                    <div className="flex gap-2">
                      <Btn disabled={i === 0} onClick={() => move(i, -1)}>
                        Move up
                      </Btn>
                      <Btn disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                        Move down
                      </Btn>
                      <Btn
                        onClick={() =>
                          setItems((now) => now.filter((x) => x.mediaId !== item.mediaId))
                        }
                      >
                        Remove
                      </Btn>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-3 border-t border-border pt-5">
        <Btn
          kind="primary"
          disabled={busy || (items.length === 0 && !slot.many) || items.some((i) => !i.alt.trim())}
          onClick={() => void save(items)}
        >
          {busy ? "Saving…" : "Save as draft"}
        </Btn>
        {library.draft[slot.id] && (
          <Btn disabled={busy} onClick={() => void save(null)}>
            Go back to the original {slot.many ? "images" : "photo"}
          </Btn>
        )}
      </div>
    </div>
  );
}
