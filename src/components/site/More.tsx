import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ArrowUpRight, MapPin } from "lucide-react";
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

export function Reviews() {
  const { heading, eyebrow, items } = useSite().docs.reviews;
  const reviews = on(items);
  const track = useRef<HTMLUListElement>(null);
  const [navigation, setNavigation] = useState({ previous: false, next: false });

  useEffect(() => {
    const list = track.current;
    if (!list) return;

    const update = () => {
      const previous = list.scrollLeft > 1;
      const next = list.scrollWidth - list.clientWidth - list.scrollLeft > 1;
      setNavigation((current) =>
        current.previous === previous && current.next === next ? current : { previous, next },
      );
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
    "grid size-11 cursor-pointer place-items-center rounded-full border border-primary text-primary enabled:hover:bg-primary enabled:hover:text-primary-foreground disabled:cursor-default disabled:opacity-40";

  return (
    <section
      id="reviews"
      aria-labelledby="reviews-heading"
      className="landing-section-space grid gap-6 pb-8 pl-5 sm:pl-8 lg:grid-cols-[clamp(12rem,15vw,15rem)_minmax(0,1fr)] lg:pl-[max(4.5vw,calc((100vw-90rem)/2))]"
    >
      <header className="pr-5 lg:pr-0">
        <Eyebrow className="text-sm tracking-[0.2em] text-primary">{eyebrow}</Eyebrow>
        <h2
          id="reviews-heading"
          className="mt-4 text-5xl text-primary normal-case lg:mt-6 lg:text-[3.25rem]"
        >
          {heading}
        </h2>
      </header>

      <div className="min-w-0">
        <ul
          ref={track}
          id="review-cards"
          role="list"
          tabIndex={0}
          aria-labelledby="reviews-heading"
          className="relative flex snap-x snap-mandatory gap-4 overflow-x-auto pr-5 [scrollbar-width:none] focus-visible:outline-offset-[-2px] focus-visible:outline-primary motion-safe:scroll-smooth sm:pr-8 lg:gap-[1.125rem] lg:pr-[4.5vw]"
        >
          {reviews.map(({ id, name, quote }) => {
            const initials = name
              .trim()
              .replace(/^(?:(?:mr|mrs|ms|dr)\.?\s+)+/i, "")
              .split(/\s+/, 2)
              .map((part) => Array.from(part)[0] ?? "")
              .join("")
              .toUpperCase();

            return (
              <li
                key={id}
                className="flex min-w-0 shrink-0 basis-[min(85%,22.5rem)] snap-start sm:basis-[min(46%,22.5rem)] lg:basis-[clamp(16rem,22vw,22.5rem)]"
              >
                <figure className="flex min-h-[18.5rem] w-full flex-col border border-primary/50 bg-muted/75 px-5 py-4">
                  <span
                    aria-hidden="true"
                    className="h-8 font-display text-[4.5rem] leading-[0.75] text-primary"
                  >
                    “
                  </span>
                  <blockquote className="grow wrap-anywhere font-display text-xl leading-[1.06] font-medium text-foreground">
                    “{quote}”
                  </blockquote>
                  <figcaption className="mt-3 flex items-center gap-3 border-t border-primary/40 pt-2.5 text-xs font-semibold tracking-[0.12em] text-foreground uppercase">
                    <span
                      aria-hidden="true"
                      className="grid size-10 shrink-0 place-items-center rounded-full bg-primary font-display text-lg tracking-normal text-primary-foreground"
                    >
                      {initials}
                    </span>
                    <span className="wrap-anywhere">{name}</span>
                  </figcaption>
                </figure>
              </li>
            );
          })}
        </ul>

        {(navigation.previous || navigation.next) && (
          <div className="mt-5 flex justify-center gap-6 pr-5 sm:pr-8 lg:pr-[9vw]">
            <button
              type="button"
              aria-label="Previous review"
              aria-controls="review-cards"
              className={arrowClass}
              onClick={() => move(-1)}
              disabled={!navigation.previous}
            >
              <ArrowLeft aria-hidden="true" size={20} strokeWidth={1.5} />
            </button>
            <button
              type="button"
              aria-label="Next review"
              aria-controls="review-cards"
              className={arrowClass}
              onClick={() => move(1)}
              disabled={!navigation.next}
            >
              <ArrowRight aria-hidden="true" size={20} strokeWidth={1.5} />
            </button>
          </div>
        )}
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
