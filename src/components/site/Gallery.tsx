import { useState, type KeyboardEvent, type TouchEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { on, useSite } from "@/lib/cms/site";
import { Eyebrow, Picture } from "./ui";

/** Grid cells of the first six photos. More photos repeat the pattern. */
const spans = [
  "col-span-2 row-span-2 md:col-span-7",
  "md:col-span-5",
  "md:col-span-5",
  "md:col-span-4",
  "md:col-span-8 md:row-span-2",
  "col-span-2 md:col-span-4",
];

export function Gallery() {
  const site = useSite();
  const copy = site.docs.gallery;
  const items = on(copy.photos)
    .flatMap((p) => site.photo(`gallery.${p.id}`) ?? [])
    .map((photo, i) => ({ photo, span: spans[i % spans.length] }));
  const [index, setIndex] = useState<number | null>(null);
  const [touchX, setTouchX] = useState<number | null>(null);
  const current = index === null ? undefined : items[index]?.photo;

  const step = (d: number) => setIndex((i) => (i === null ? i : (i + d + items.length) % items.length));
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
  };
  const onTouchEnd = (e: TouchEvent) => {
    const end = e.changedTouches[0]?.clientX;
    if (touchX !== null && end !== undefined && Math.abs(end - touchX) > 50) step(end < touchX ? 1 : -1);
    setTouchX(null);
  };

  if (items.length === 0) return null;
  return (
    <section id="gallery" className="bg-secondary py-24 lg:py-36">
      <div className="mx-auto max-w-[1500px] px-5 sm:px-8 lg:px-12">
        <div className="reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Eyebrow>{copy.eyebrow}</Eyebrow>
            <h2 className="mt-6 text-5xl text-primary sm:text-6xl">{copy.heading}</h2>
          </div>
          <p className="max-w-sm text-sm text-muted-foreground">
            {copy.note}
          </p>
        </div>

        <ul className="mt-14 grid auto-rows-[9rem] grid-cols-2 gap-3 sm:auto-rows-[13rem] md:grid-cols-12 lg:auto-rows-[17rem] lg:gap-4">
          {items.map((it, i) => (
            <li key={i} className={cn("reveal", it.span)}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`View photograph: ${it.photo.caption}`}
                className="group relative block h-full w-full cursor-zoom-in overflow-hidden"
              >
                <Picture photo={it.photo} sizes="(min-width: 768px) 50vw, 100vw" className="img-zoom" />
                <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-photo-overlay/80 to-transparent p-4 pt-10 text-left text-xs text-paper opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100">
                  {it.photo.caption}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <Dialog open={index !== null} onOpenChange={(o) => !o && setIndex(null)}>
        <DialogContent
          onKeyDown={onKey}
          onTouchStart={(e) => setTouchX(e.touches[0]?.clientX ?? null)}
          onTouchEnd={onTouchEnd}
          className="flex h-dvh w-screen max-w-none flex-col items-center justify-center gap-4 border-0 bg-navy-deep p-4 text-paper sm:rounded-none sm:p-16"
        >
          <DialogTitle className="sr-only">Photograph viewer</DialogTitle>
          {current && (
            <>
              <img src={current.src} alt={current.alt} width={current.width} height={current.height} className="max-h-[78dvh] w-auto max-w-full object-contain" />
              <DialogDescription className="text-center text-sm text-paper/75">
                {current.caption}
                {!current.sitePhoto && " · Representative image"}
                <span className="ml-3 text-paper/50">
                  {(index ?? 0) + 1} / {items.length}
                </span>
              </DialogDescription>
            </>
          )}
          <button type="button" onClick={() => step(-1)} aria-label="Previous photograph" className="absolute bottom-4 left-4 grid size-12 cursor-pointer place-items-center border border-paper/30 hover:bg-paper hover:text-navy-deep sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2">
            <ChevronLeft className="size-5" strokeWidth={1.5} />
          </button>
          <button type="button" onClick={() => step(1)} aria-label="Next photograph" className="absolute bottom-4 right-4 grid size-12 cursor-pointer place-items-center border border-paper/30 hover:bg-paper hover:text-navy-deep sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2">
            <ChevronRight className="size-5" strokeWidth={1.5} />
          </button>
        </DialogContent>
      </Dialog>
    </section>
  );
}
