import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Blocks,
  CircleCheck,
  Droplets,
  Dumbbell,
  Fence,
  FileCheck,
  Footprints,
  Gamepad2,
  House,
  Lamp,
  Landmark,
  MapPin,
  Mountain,
  Route,
  ShieldCheck,
  Signpost,
  Trees,
  WavesLadder,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { SiteProject } from "@/lib/cms/catalog";
import { mapSearch } from "@/lib/cms/embeds";
import { fill, nn, projectsForSection, useSite } from "@/lib/cms/site";
import { ctaStyles, Eyebrow, Illustrative, Picture } from "./ui";

type OpenProps = { onOpen: (id: string) => void };

export function Projects({ onOpen }: OpenProps) {
  const { docs, projects, filters } = useSite();
  const copy = docs.projects;
  const [filter, setFilter] = useState("");
  const featured = projectsForSection({ docs, projects });
  const visible = filter === "" ? featured : featured.filter((p) => p.status === filter);
  if (featured.length === 0) return null;

  return (
    <section id="projects" className="landing-section-space bg-project-surface text-paper">
      <div className="mx-auto max-w-[1500px] px-5 sm:px-8 lg:px-12">
        <div className="reveal flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Eyebrow className="text-project-accent">{copy.eyebrow}</Eyebrow>
            <h2 className="mt-3 text-4xl sm:text-5xl lg:text-6xl">
              {copy.heading} <em className="font-normal text-project-accent">{copy.emphasis}</em>
            </h2>
          </div>
          <div role="group" aria-label="Filter projects by status" className="flex flex-wrap gap-2">
            {["", ...filters].map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={cn(
                  "min-h-11 cursor-pointer border px-3 text-[0.7rem] font-semibold uppercase tracking-[0.15em] transition-colors duration-300 sm:px-5 sm:tracking-[0.2em]",
                  filter === f ? "border-cta bg-cta text-cta-foreground" : "border-paper/35 text-paper/90 hover:border-paper hover:text-paper",
                )}
              >
                {f || copy.allLabel}
              </button>
            ))}
          </div>
        </div>

        <div className={cn("mt-6 grid gap-10 md:mt-8 md:gap-14", visible.length > 1 && "featured-project-stack")}>
          {visible.map((p, i) => (
            <article
              key={p.id}
              id={p.id}
              className="featured-project-card reveal grid items-center gap-4 md:grid-cols-2 md:gap-8 lg:gap-10"
            >
              <button
                type="button"
                onClick={() => onOpen(p.id)}
                aria-label={`Explore ${p.name}`}
                className={cn(
                  "group relative block aspect-[16/10] w-full min-w-0 cursor-pointer overflow-hidden text-left",
                  i % 2 === 1 && "md:col-start-2 md:row-start-1",
                )}
              >
                <Picture photo={p.cover} sizes="(min-width: 1500px) 43rem, (min-width: 768px) 46vw, 100vw" className="img-zoom absolute inset-0" />
                <Illustrative photo={p.cover} />
              </button>

              <div className={cn("min-w-0 wrap-anywhere", i % 2 === 1 && "md:col-start-1 md:row-start-1")}>
                <p className="flex items-center gap-3 font-display text-2xl text-project-accent">
                  {nn(i + 1)}
                  <span className="eyebrow border-l border-paper/25 pl-3 font-sans text-paper/90">{p.status}</span>
                </p>
                <h3 className="mt-2 text-4xl lg:text-5xl">{p.name}</h3>
                {p.subtitle && <p className="mt-1 font-display text-2xl italic text-paper/80">{p.subtitle}</p>}
                <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-paper/90">
                  <MapPin className="size-4 shrink-0 text-project-accent" strokeWidth={1.5} /> {p.place}
                  <span aria-hidden className="mx-1 h-3 w-px bg-paper/30" />
                  {p.type}
                </p>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 border-t border-paper/15">
                  {p.facts.slice(2, 4).map((f) => (
                    <div key={f.label} className="min-w-0 border-b border-paper/15 py-2.5">
                      <dt className="text-xs text-paper/85">{f.label}</dt>
                      <dd className="mt-1 text-sm">{f.value}</dd>
                    </div>
                  ))}
                </dl>
                <button type="button" onClick={() => onOpen(p.id)} className={cn(ctaStyles.lineLight, "mt-4 max-w-full text-center")}>
                  {copy.buttonLabel} <ArrowRight className="size-4" strokeWidth={1.5} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Categories({ onOpen }: OpenProps) {
  const { docs, projects, domains, domainPhoto } = useSite();
  const copy = docs.domains;
  const featured = projectsForSection({ docs, projects });
  if (domains.length === 0) return null;
  return (
    <section id="categories" className="landing-section-space mx-auto max-w-[1500px] px-5 sm:px-8 lg:px-12">
      <div className="reveal max-w-2xl">
        <Eyebrow>{copy.eyebrow}</Eyebrow>
        <h2 className="mt-6 text-5xl text-primary sm:text-6xl">{copy.heading}</h2>
      </div>

      <div className="mt-7 grid gap-4 sm:mt-9 sm:grid-cols-2 lg:auto-rows-fr lg:grid-cols-4">
        {domains.map((c) => {
          const photo = domainPhoto(c.id);
          const matching = featured.filter((p) => p.category === c.id);
          return (
            <div key={c.id} className="reveal group relative flex min-h-[20rem] flex-col justify-end overflow-hidden bg-navy-deep p-6 text-paper lg:min-h-[25rem]">
              {photo && <Picture photo={photo} sizes="(min-width: 768px) 33vw, 100vw" className="img-zoom absolute inset-0" />}
              <div aria-hidden className="absolute inset-0 bg-linear-to-t from-photo-overlay via-photo-overlay/55 to-transparent" />
              <div className="relative">
                <h3 className="text-4xl">{c.name}</h3>
                <ul className="mt-6 border-t border-paper/25">
                  {matching.map((p) => (
                    <li key={p.id} className="border-b border-paper/25">
                      <button type="button" onClick={() => onOpen(p.id)} className="flex min-h-12 w-full cursor-pointer items-center justify-between text-left text-sm transition-colors hover:text-crimson-soft">
                        <span>
                          {p.name} <span className="text-paper/60">· {p.place}</span>
                        </span>
                        <ArrowUpRight className="size-4 shrink-0" strokeWidth={1.5} />
                      </button>
                    </li>
                  ))}
                  {matching.length === 0 && (
                    <li className="border-b border-paper/25">
                      <a href="#visit" className="flex min-h-12 items-center justify-between text-sm transition-colors hover:text-crimson-soft">
                        {fill(copy.enquireLabel, { domain: c.name.toLowerCase() })} <ArrowUpRight className="size-4 shrink-0" strokeWidth={1.5} />
                      </a>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-6 text-xs text-muted-foreground">{copy.note}</p>
    </section>
  );
}

type DialogProps = {
  project: SiteProject | null;
  onClose: () => void;
  onBook: (name: string) => void;
};

const amenityIcons: readonly [RegExp, LucideIcon][] = [
  [/\b(?:cctv|security|surveillance)\b/i, ShieldCheck],
  [/\b(?:pool|swimming)\b/i, WavesLadder],
  [/\b(?:jogging|walking|running)\b/i, Footprints],
  [/\b(?:trekking|hiking|trails?)\b/i, Mountain],
  [/\b(?:temple|shrine)\b/i, Landmark],
  [/\bclub\s*house\b/i, House],
  [/\b(?:gym|fitness)\b/i, Dumbbell],
  [/\bplay\s*(?:area|ground)\b/i, Blocks],
  [/\bgames\b/i, Gamepad2],
  [/\b(?:trees?|plantation|gardens?|landscaping)\b/i, Trees],
  [/\b(?:fences?|fencing|gates?)\b/i, Fence],
  [/\b(?:street\s*lights?|lighting)\b/i, Lamp],
  [/\b(?:name\s*boards?|signage)\b/i, Signpost],
  [/\b(?:title|approval)\b/i, FileCheck],
  [/\b(?:roads?|driveways?)\b/i, Route],
  [/\bwater\b/i, Droplets],
  [/\b(?:electricity|power|solar)\b/i, Zap],
];

export function ProjectDialog({ project, onClose, onBook }: DialogProps) {
  const copy = useSite().docs.projects;
  const cover = project?.cover;
  const extras = project?.extras ?? [];
  return (
    <Dialog open={project !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="h-dvh max-h-dvh w-screen max-w-none gap-0 overflow-y-auto border-0 p-0 sm:rounded-none lg:h-auto lg:max-h-[92dvh] lg:w-[min(72rem,94vw)]">
        {project && cover && (
          <div>
            <div className="relative aspect-[16/10] bg-navy-deep sm:aspect-[21/9]">
              <Picture photo={cover} sizes="(min-width: 1024px) 72rem, 100vw" eager />
              <Illustrative photo={cover} />
            </div>
            <div className="grid gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:gap-14 lg:p-14">
              <div className="lg:col-span-7">
                <p className="eyebrow text-crimson-deep">{project.type} · {project.status}</p>
                <DialogTitle className="mt-4 font-display text-5xl font-medium leading-none tracking-normal text-primary sm:text-6xl">
                  {project.name}{project.subtitle ? ` — ${project.subtitle}` : ""}
                </DialogTitle>
                <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                  <MapPin className="size-4 text-crimson-deep" strokeWidth={1.5} /> {project.place}
                </p>
                <DialogDescription className="mt-8 text-base leading-relaxed text-foreground/85">{project.summary}</DialogDescription>

                {project.amenities.length > 0 && (
                  <>
                    <h4 className="eyebrow mt-12 text-muted-foreground">{copy.amenitiesLabel}</h4>
                    <ul className="mt-5 grid gap-x-8 sm:grid-cols-2">
                      {project.amenities.map((amenity) => {
                        const Icon = amenityIcons.find(([pattern]) => pattern.test(amenity))?.[1] ?? CircleCheck;
                        return (
                          <li key={amenity} className="flex min-w-0 items-center gap-3 border-b border-border py-3 text-sm">
                            <span className="grid size-8 shrink-0 place-items-center rounded-md bg-secondary text-primary">
                              <Icon aria-hidden className="size-[1.125rem]" strokeWidth={1.6} />
                            </span>
                            <span className="min-w-0 wrap-anywhere">{amenity}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                )}
              </div>

              <aside className="lg:col-span-5">
                <dl className="border-t border-border">
                  {project.facts.map((f) => (
                    <div key={f.label} className="flex justify-between gap-6 border-b border-border py-4 text-sm">
                      <dt className="text-muted-foreground">{f.label}</dt>
                      <dd className="text-right font-medium">{f.value}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between gap-6 border-b border-border py-4 text-sm">
                    <dt className="text-muted-foreground">{copy.priceLabel}</dt>
                    <dd className="text-right font-medium">{project.price}</dd>
                  </div>
                </dl>
                <div className="mt-8 flex flex-col gap-3">
                  <button type="button" onClick={() => onBook(project.name)} className={ctaStyles.navy}>
                    {copy.bookLabel}
                  </button>
                  <a
                    href={mapSearch(project.mapQuery, project.mapUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className={ctaStyles.lineDark}
                  >
                    {copy.directionsLabel} <ArrowUpRight className="size-4" strokeWidth={1.5} />
                  </a>
                </div>
              </aside>

              {extras.length > 0 && (
                <div className="grid gap-6 lg:col-span-12 lg:grid-cols-2">
                  {extras.map((e) => (
                    <figure key={e.src}>
                      <a href={e.src} target="_blank" rel="noreferrer" className="block border border-border bg-card">
                        <Picture photo={e} sizes="(min-width: 1024px) 36rem, 100vw" className="aspect-[3/2] object-contain" />
                      </a>
                      <figcaption className="mt-3 text-xs text-muted-foreground">{e.caption} · {copy.fullSizeNote}</figcaption>
                    </figure>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
