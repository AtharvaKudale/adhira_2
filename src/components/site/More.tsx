import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, MapPin, Star } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { mapDirections, mapFrame } from "@/lib/cms/embeds";
import { fill, nn, on, projectsForSection, useSite } from "@/lib/cms/site";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./ui";

export function Why() {
  const copy = useSite().docs.why;
  const reasons = on(copy.reasons);
  if (reasons.length === 0) return null;
  return (
    <section id="why" className="landing-section-space mx-auto grid max-w-[1500px] gap-7 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-12">
      <div className="reveal lg:col-span-4">
        <div className="lg:sticky lg:top-24">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">
            {copy.heading}
          </h2>
        </div>
      </div>
      <ol className="border-t border-border lg:col-span-7 lg:col-start-6">
        {reasons.map((r, i) => (
          <li key={r.id} className="reveal grid gap-2 border-b border-border py-5 sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-4">
            <span className="font-display text-2xl text-crimson-deep">{nn(i + 1)}</span>
            <div>
              <h3 className="text-3xl text-primary">{r.title}</h3>
              <p className="mt-3 max-w-xl text-muted-foreground">{r.text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Journey() {
  const copy = useSite().docs.journey;
  const journey = on(copy.steps);
  if (journey.length === 0) return null;
  return (
    <section id="journey" className="border-y border-border">
      <div className="landing-section-space mx-auto max-w-[1500px] px-5 sm:px-8 lg:px-12">
        <div className="reveal max-w-2xl">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">{copy.heading}</h2>
        </div>
        <ol className="mt-8 grid lg:grid-cols-5">
          {journey.map((s, i) => (
            <li key={s.id} className="reveal relative border-l border-border pb-6 pl-6 last:pb-0 lg:border-l-0 lg:border-t lg:pb-0 lg:pl-0 lg:pr-6 lg:pt-6">
              <span aria-hidden className="absolute -left-[5px] top-1 size-[9px] rotate-45 bg-crimson lg:-top-[5px] lg:left-0" />
              <p className="eyebrow text-crimson-deep">Step {i + 1}</p>
              <h3 className="mt-3 text-3xl text-primary">{s.title}</h3>
              <p className="mt-3 text-sm text-muted-foreground">{s.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

const initials = (name: string) =>
  name
    .trim()
    .replace(/^(?:(?:mr|mrs|ms|dr)\.?\s+)+/i, "")
    .split(/\s+/, 2)
    .map((part) => Array.from(part)[0] ?? "")
    .join("")
    .toUpperCase();

export function Reviews() {
  const { eyebrow, title, titleBold, rating, heading, items } = useSite().docs.reviews;
  const reviews = on(items);
  const track = useRef<HTMLUListElement>(null);
  // The part of the row in view, as fractions of its whole width.
  const [view, setView] = useState({ from: 0, size: 1 });

  useEffect(() => {
    const list = track.current;
    if (!list) return;

    const update = () => {
      const from = list.scrollLeft / list.scrollWidth;
      const size = list.clientWidth / list.scrollWidth;
      setView((v) => (v.from === from && v.size === size ? v : { from, size }));
    };

    update();
    list.addEventListener("scroll", update, { passive: true });
    const resize = new ResizeObserver(update);
    resize.observe(list);
    return () => {
      list.removeEventListener("scroll", update);
      resize.disconnect();
    };
  }, [reviews.length]);

  function move(direction: -1 | 1) {
    const list = track.current;
    if (!list) return;
    const [first, second] = list.children;
    if (!(first instanceof HTMLElement) || !(second instanceof HTMLElement)) return;

    list.scrollBy({ left: direction * (second.offsetLeft - first.offsetLeft) });
  }

  if (reviews.length === 0) return null;

  const arrowClass =
    "grid size-11 shrink-0 cursor-pointer place-items-center text-primary disabled:cursor-default disabled:opacity-35";

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="landing-section-space bg-secondary/60">
      <header className="reveal px-5 text-center sm:px-8">
        <Eyebrow className="justify-center">{eyebrow}</Eyebrow>
        <h2 id="reviews-title" className="mt-5 text-5xl text-primary sm:text-6xl">
          {title}
          {titleBold && <span className="block font-semibold">{titleBold}</span>}
        </h2>
        {rating && <p className="mt-5 text-sm text-muted-foreground">{rating}</p>}
      </header>

      <div className="mt-9 grid gap-6 pl-5 sm:pl-8 lg:mt-12 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10 lg:pl-[max(3rem,calc((100vw-1500px)/2+3rem))]">
        <div className="pr-5 sm:pr-8 lg:pr-0">
          <svg aria-hidden viewBox="0 0 42 32" className="h-9 w-auto fill-primary/45">
            <path d="M0 32V14C0 5 5 0 16 0v7c-5 0-7 2-7 7h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2zM24 32V14C24 5 29 0 40 0v7c-5 0-7 2-7 7h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2z" />
          </svg>
          <h3 id="reviews-heading" className="mt-5 text-3xl text-primary lg:text-4xl">
            {heading}
          </h3>
          {view.size < 0.999 && (
            <div className="mt-4 -ml-3 flex max-w-60 items-center gap-1">
              <button
                type="button"
                aria-label="Previous review"
                aria-controls="review-cards"
                className={arrowClass}
                onClick={() => move(-1)}
                disabled={view.from < 0.002}
              >
                <ArrowLeft aria-hidden className="size-5" strokeWidth={1.5} />
              </button>
              <span aria-hidden className="relative h-0.5 grow overflow-hidden bg-primary/25">
                <span
                  className="absolute inset-y-0 bg-primary"
                  style={{ left: `${view.from * 100}%`, width: `${view.size * 100}%` }}
                />
              </span>
              <button
                type="button"
                aria-label="Next review"
                aria-controls="review-cards"
                className={arrowClass}
                onClick={() => move(1)}
                disabled={view.from + view.size > 0.998}
              >
                <ArrowRight aria-hidden className="size-5" strokeWidth={1.5} />
              </button>
            </div>
          )}
        </div>

        {/* The padding leaves room for the shadows, which a scrolling row would cut off. */}
        <ul
          ref={track}
          id="review-cards"
          role="list"
          tabIndex={0}
          aria-labelledby="reviews-heading"
          className="relative -my-6 -ml-5 flex min-w-0 snap-x snap-mandatory scroll-pl-5 gap-5 overflow-x-auto py-6 pr-5 pl-5 [scrollbar-width:none] focus-visible:outline-offset-[-2px] focus-visible:outline-primary motion-safe:scroll-smooth sm:pr-8"
        >
          {reviews.map(({ id, name, quote, stars, when }) => (
            <li
              key={id}
              className="flex min-w-0 shrink-0 basis-[min(85%,23rem)] snap-start sm:basis-[min(46%,23rem)] lg:basis-[clamp(17rem,24vw,23rem)]"
            >
              <figure className="flex w-full flex-col">
                <div className="flex grow flex-col drop-shadow-[0_2px_8px_color-mix(in_srgb,var(--navy-deep)_12%,transparent)]">
                  <div className="flex min-h-52 grow flex-col rounded-xl rounded-bl-none bg-card p-6 text-card-foreground">
                    <blockquote className="grow text-sm leading-relaxed wrap-anywhere">
                      {quote}
                    </blockquote>
                    {stars ? (
                      <p role="img" aria-label={`${stars} out of 5 stars`} className="mt-4 flex gap-0.5">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            aria-hidden
                            strokeWidth={1.5}
                            className={cn("size-4 text-primary", n <= stars && "fill-current")}
                          />
                        ))}
                      </p>
                    ) : null}
                  </div>
                  <span aria-hidden className="-mt-px h-6 w-7 bg-card [clip-path:polygon(0_0,100%_0,0_100%)]" />
                </div>
                <figcaption className="-mt-3 flex items-center gap-3 pl-6">
                  <span
                    aria-hidden
                    className="relative grid size-12 shrink-0 place-items-center rounded-full bg-primary font-display text-lg text-primary-foreground"
                  >
                    {initials(name)}
                  </span>
                  <span className="min-w-0 pt-2 text-sm font-semibold wrap-anywhere text-foreground">
                    {name}
                    {when && <span className="block text-xs font-normal text-muted-foreground">{when}</span>}
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Locations() {
  const { company, docs, projects } = useSite();
  const copy = docs.locations;
  const office = {
    id: "office",
    name: copy.officeName,
    place: copy.officePlace,
    query: company.mapQuery,
    url: company.mapUrl,
    embed: company.mapEmbed,
    notes: [company.addressLines.join(" ")],
  };
  const places = [
    ...projectsForSection({ docs, projects })
      .filter((p) => p.onMap)
      .map((p) => ({
        id: p.id,
        name: p.name,
        place: p.place,
        query: p.mapQuery,
        url: p.mapUrl,
        embed: p.mapEmbed,
        notes: p.landmarks,
      })),
    office,
  ];
  const [active, setActive] = useState(places[0]?.id ?? office.id);
  const current = places.find((p) => p.id === active) ?? office;

  return (
    <section id="locations" className="bg-secondary">
      <div className="landing-section-space mx-auto max-w-[1500px] px-5 sm:px-8 lg:px-12">
        <header className="reveal">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">{copy.heading}</h2>
        </header>
        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
          <ul className="reveal min-w-0 border-t border-border">
            {places.map((p) => {
              const chosen = p.id === current.id;
              return (
                <li key={p.id} className="border-b border-border">
                  <button
                    type="button"
                    onClick={() => setActive(p.id)}
                    aria-pressed={chosen}
                    className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-1 py-3 text-left"
                  >
                    <span className="min-w-0 wrap-anywhere">
                      <span className={cn("block font-display text-3xl transition-colors", chosen ? "text-primary" : "text-foreground/70")}>{p.name}</span>
                      <span className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="size-3.5 shrink-0 text-crimson-deep" strokeWidth={1.5} /> {p.place}
                      </span>
                    </span>
                    <span aria-hidden className={cn("size-2 rotate-45 transition-colors", chosen ? "bg-crimson" : "bg-border")} />
                  </button>
                  {chosen && (
                    <div className="px-1 pb-5">
                      <ul className="space-y-1 text-sm wrap-anywhere text-muted-foreground">
                        {p.notes.map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                      <a
                        href={mapDirections(p.query, p.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-4 inline-flex min-h-11 items-center gap-2 border-b border-primary text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-primary"
                      >
                        {fill(copy.directionsLabel, { place: p.name })} <ArrowUpRight className="size-4" strokeWidth={1.5} />
                      </a>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="reveal relative min-h-72 min-w-0 overflow-hidden border border-border bg-card sm:min-h-96">
            <iframe
              key={current.id}
              title={`Map of ${current.name}, ${current.place}`}
              src={mapFrame(current.query, current.embed)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="absolute inset-0 h-full w-full border-0 grayscale-[35%]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function Faq() {
  const copy = useSite().docs.faq;
  const faqs = on(copy.items);
  if (faqs.length === 0) return null;
  return (
    <section id="faq" className="landing-section-space mx-auto grid max-w-[1500px] gap-7 px-5 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:px-12">
      <div className="reveal lg:col-span-4">
        <Eyebrow>{copy.eyebrow}</Eyebrow>
        <h2 className="mt-6 text-5xl text-primary sm:text-6xl">{copy.heading}</h2>
      </div>
      <Accordion type="single" collapsible className="border-t border-border lg:col-span-7 lg:col-start-6">
        {faqs.map((f) => (
          <AccordionItem key={f.id} value={f.id} className="reveal">
            <AccordionTrigger className="min-h-16 cursor-pointer py-5 text-left font-display text-2xl font-medium text-primary hover:no-underline sm:text-[1.7rem]">
              {f.q}
            </AccordionTrigger>
            <AccordionContent className="max-w-2xl pb-6 text-base text-muted-foreground">{f.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
