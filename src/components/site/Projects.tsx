import { useState } from "react";
import { ArrowRight, ArrowUpRight, Check, MapPin } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { SiteProject } from "@/lib/cms/catalog";
import { mapSearch } from "@/lib/cms/embeds";
import { fill, nn, useSite } from "@/lib/cms/site";
import { ctaStyles, Eyebrow, Illustrative, Picture } from "./ui";

type OpenProps = { onOpen: (id: string) => void };

export function Projects({ onOpen }: OpenProps) {
  const { docs, projects, filters } = useSite();
  const copy = docs.projects;
  const [filter, setFilter] = useState("");
  const featured = projects.filter((p) => p.featured).slice(0, copy.limit ?? undefined);
  const visible = filter === "" ? featured : featured.filter((p) => p.status === filter);
  if (featured.length === 0) return null;

  return (
    <section id="projects" className="bg-primary py-24 text-primary-foreground lg:py-36">
      <div className="mx-auto max-w-[1500px] px-5 sm:px-8 lg:px-12">
        <div className="reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Eyebrow className="text-crimson-soft">{copy.eyebrow}</Eyebrow>
            <h2 className="mt-6 text-5xl sm:text-7xl">
              {copy.heading} <em className="font-normal text-crimson-soft">{copy.emphasis}</em>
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
                  "min-h-11 cursor-pointer border px-5 text-[0.7rem] font-semibold uppercase tracking-[0.2em] transition-colors duration-300",
                  filter === f ? "border-cta bg-cta text-cta-foreground" : "border-paper/35 text-paper/80 hover:border-paper hover:text-paper",
                )}
              >
                {f || copy.allLabel}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-16 space-y-20 lg:mt-24 lg:space-y-32">
          {visible.map((p, i) => (
            <article
              key={p.id}
              id={p.id}
              className={cn("reveal grid items-end gap-8 lg:grid-cols-12 lg:gap-12")}
            >
              <button
                type="button"
                onClick={() => onOpen(p.id)}
                aria-label={`Explore ${p.name}`}
                className={cn(
                  "group relative block cursor-pointer overflow-hidden text-left",
                  i % 3 === 0 && "aspect-[4/3] lg:col-span-8 lg:aspect-[16/10]",
                  i % 3 === 1 && "aspect-[4/3] lg:col-span-6 lg:col-start-7 lg:row-start-1 lg:aspect-[4/5]",
                  i % 3 === 2 && "aspect-[4/3] lg:col-span-7 lg:col-start-2 lg:aspect-[3/2]",
                )}
              >
                <Picture photo={p.cover} sizes="(min-width: 1024px) 60vw, 100vw" className="img-zoom" />
                <Illustrative photo={p.cover} />
              </button>

              <div className={cn("lg:pb-6", i % 3 === 0 && "lg:col-span-4", i % 3 === 1 && "lg:col-span-5 lg:col-start-1 lg:row-start-1", i % 3 === 2 && "lg:col-span-4")}>
                <p className="flex items-center gap-3 font-display text-2xl text-crimson-soft">
                  {nn(i + 1)}
                  <span className="eyebrow border-l border-paper/25 pl-3 font-sans text-paper/80">{p.status}</span>
                </p>
                <h3 className="mt-3 text-5xl sm:text-6xl">{p.name}</h3>
                {p.subtitle && <p className="mt-1 font-display text-2xl italic text-paper/80">{p.subtitle}</p>}
                <p className="mt-4 flex items-center gap-2 text-sm text-paper/75">
                  <MapPin className="size-4 text-crimson-soft" strokeWidth={1.5} /> {p.place}
                  <span aria-hidden className="mx-1 h-3 w-px bg-paper/30" />
                  {p.type}
                </p>
                <dl className="mt-8 grid grid-cols-2 gap-x-6 border-t border-paper/15">
                  {p.facts.slice(2, 4).map((f) => (
                    <div key={f.label} className="border-b border-paper/15 py-4">
                      <dt className="text-xs text-paper/55">{f.label}</dt>
                      <dd className="mt-1 text-sm">{f.value}</dd>
                    </div>
                  ))}
                </dl>
                <button type="button" onClick={() => onOpen(p.id)} className={cn(ctaStyles.lineLight, "mt-8")}>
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
  if (domains.length === 0) return null;
  return (
    <section id="categories" className="mx-auto max-w-[1500px] px-5 py-24 sm:px-8 lg:px-12 lg:py-36">
      <div className="reveal max-w-2xl">
        <Eyebrow>{copy.eyebrow}</Eyebrow>
        <h2 className="mt-6 text-5xl text-primary sm:text-6xl">{copy.heading}</h2>
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {domains.map((c, i) => {
          const photo = domainPhoto(c.id);
          const matching = projects.filter((p) => p.category === c.id);
          return (
            <div key={c.id} className={cn("reveal group relative flex min-h-[26rem] flex-col justify-end overflow-hidden bg-navy-deep p-7 text-paper lg:min-h-[34rem]", i % 2 === 1 && "lg:mt-12")}>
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
                      {project.amenities.map((a) => (
                        <li key={a} className="flex items-start gap-3 border-b border-border py-3 text-sm">
                          <Check className="mt-0.5 size-4 shrink-0 text-crimson-deep" strokeWidth={1.5} /> {a}
                        </li>
                      ))}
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
