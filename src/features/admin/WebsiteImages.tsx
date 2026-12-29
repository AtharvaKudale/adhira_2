import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { projects } from "@/lib/content";
import { cn } from "@/lib/utils";
import { slotById, slots, type Slot } from "@/lib/media/slots";
import type { Library, MediaAsset, Placement } from "@/lib/media/types";
import { UploadPanel, UrlPanel } from "./AddImages";
import { fileUrl, savePlacements } from "./api";
import { MediaGrid } from "./MediaLibrary";
import { changedSlots } from "./sections";
import { Badge, Btn, fieldClass, labelClass, Notice, panel, useAction, useReturnFocus } from "./ui";

type Props = { library: Library; reload: () => Promise<void> };

/** What a place on the website will show after the next publish. */
function slotView(slot: Slot, library: Library) {
  const placed = library.draft[slot.id];
  const first = placed?.[0] && library.assets.find((a) => a.id === placed[0]?.mediaId);
  return {
    src: first ? fileUrl(first) : placed ? undefined : slot.builtIn[0]?.src,
    count: placed?.length ?? slot.builtIn.length,
    state: changedSlots(library).includes(slot) ? "draft" : placed ? "published" : "original",
  } as const;
}

function StateBadge({ state }: { state: ReturnType<typeof slotView>["state"] }) {
  if (state === "draft") return <Badge tone="amber">Not published</Badge>;
  if (state === "published") return <Badge tone="green">Published</Badge>;
  return <Badge tone="grey">Original</Badge>;
}

function EditDialog({
  slot,
  onClose,
  ...rest
}: Props & { slot: Slot | null; onClose: () => void }) {
  const focus = useReturnFocus();
  return (
    <Dialog open={slot !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent {...focus} className="max-h-[92dvh] max-w-4xl overflow-y-auto">
        {slot && <SlotEditor key={slot.id} slot={slot} onDone={onClose} {...rest} />}
      </DialogContent>
    </Dialog>
  );
}

/** Image cards for one or more website sections. */
export function SectionImages({ sections, ...props }: Props & { sections: string[] }) {
  const [editing, setEditing] = useState<Slot | null>(null);
  return (
    <>
      {sections.map((section) => {
        const list = slots.filter((s) => s.section === section);
        return (
          <section key={section} aria-label={section}>
            {sections.length > 1 && <h2 className="mb-4 font-semibold text-primary">{section}</h2>}
            <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {list.map((s) => {
                const { src, state } = slotView(s, props.library);
                return (
                  <li key={s.id} className={cn(panel, "overflow-hidden")}>
                    <div className="aspect-[16/9] bg-secondary">
                      {src && (
                        <img
                          src={src}
                          alt=""
                          loading="lazy"
                          className={cn(
                            "h-full w-full",
                            s.profile === "logo" ? "object-contain p-6" : "object-cover",
                          )}
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-3 p-4">
                      <div className="min-w-0 space-y-1.5">
                        <h3 className="truncate text-sm font-semibold text-primary">{s.label}</h3>
                        <StateBadge state={state} />
                      </div>
                      <Btn onClick={() => setEditing(s)} aria-label={`Change ${s.label}`}>
                        Change
                      </Btn>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <EditDialog slot={editing} onClose={() => setEditing(null)} {...props} />
    </>
  );
}

export function ProjectImages(props: Props) {
  const [editing, setEditing] = useState<Slot | null>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = projects.filter((p) => `${p.name} ${p.place}`.toLowerCase().includes(q));
  const cell = "px-4 py-3 align-middle";
  return (
    <>
      <input
        type="search"
        aria-label="Search projects"
        placeholder="Search projects by name or location"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className={cn(fieldClass, "max-w-sm")}
      />
      <div className={cn(panel, "overflow-hidden")}>
        <table className="w-full text-left text-sm">
          <thead className="hidden border-b border-border bg-muted text-xs text-muted-foreground md:table-header-group">
            <tr>
              {["Project", "Location", "Stage", "Cover photo", "Plans and gallery"].map((h) => (
                <th key={h} scope="col" className="px-4 py-3 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((p) => {
              const cover = slotById.get(`project.${p.id}.cover`);
              const extras = slotById.get(`project.${p.id}.extras`);
              if (!cover || !extras) return null;
              const c = slotView(cover, props.library);
              const e = slotView(extras, props.library);
              return (
                <tr key={p.id} className="block py-3 md:table-row md:py-0">
                  <th scope="row" className={cn(cell, "block font-medium md:table-cell")}>
                    <span className="flex items-center gap-3 text-primary">
                      <img
                        src={c.src}
                        alt=""
                        loading="lazy"
                        className="h-11 w-16 shrink-0 rounded-md bg-secondary object-cover"
                      />
                      <span>
                        {p.name}
                        <span className="block text-xs font-normal text-muted-foreground md:hidden">
                          {p.place}, {p.status}
                        </span>
                      </span>
                    </span>
                  </th>
                  <td className={cn(cell, "hidden text-muted-foreground md:table-cell")}>
                    {p.place}
                  </td>
                  <td className={cn(cell, "hidden md:table-cell")}>
                    <Badge tone={p.status === "Ongoing" ? "blue" : "grey"}>{p.status}</Badge>
                  </td>
                  <td className={cn(cell, "block md:table-cell")}>
                    <span className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2">
                        <span className="text-muted-foreground md:hidden">Cover</span>
                        <StateBadge state={c.state} />
                      </span>
                      <Btn onClick={() => setEditing(cover)} aria-label={`Change ${cover.label}`}>
                        Change
                      </Btn>
                    </span>
                  </td>
                  <td className={cn(cell, "block md:table-cell")}>
                    <span className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        {e.count} {e.count === 1 ? "image" : "images"}
                        {(e.count > 0 || e.state !== "original") && <StateBadge state={e.state} />}
                      </span>
                      <Btn onClick={() => setEditing(extras)} aria-label={`Change ${extras.label}`}>
                        {e.count ? "Change" : "Add"}
                      </Btn>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            No projects match that search.
          </p>
        )}
      </div>
      <EditDialog slot={editing} onClose={() => setEditing(null)} {...props} />
    </>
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
      <div
        className="flex border-b border-border"
        role="tablist"
        aria-label="Where to get the image"
      >
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cn(
              "-mb-px min-h-11 cursor-pointer border-b-2 px-4 text-sm font-medium",
              tab === id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>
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
