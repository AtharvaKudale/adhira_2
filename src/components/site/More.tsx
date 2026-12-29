import { useState } from "react";
import { ArrowUpRight, MapPin } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { mapDirections, mapFrame } from "@/lib/cms/embeds";
import { fill, nn, on, useSite } from "@/lib/cms/site";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./ui";

export function Why() {
  const copy = useSite().docs.why;
  const reasons = on(copy.reasons);
  if (reasons.length === 0) return null;
  return (
    <section id="why" className="mx-auto grid max-w-[1500px] gap-14 px-5 py-24 sm:px-8 lg:grid-cols-12 lg:px-12 lg:py-36">
      <div className="reveal lg:col-span-4">
        <div className="lg:sticky lg:top-32">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">
            {copy.heading}
          </h2>
        </div>
      </div>
      <ol className="border-t border-border lg:col-span-7 lg:col-start-6">
        {reasons.map((r, i) => (
          <li key={r.id} className="reveal grid gap-2 border-b border-border py-8 sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-6">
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
      <div className="mx-auto max-w-[1500px] px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
        <div className="reveal max-w-2xl">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">{copy.heading}</h2>
        </div>
        <ol className="mt-14 grid lg:grid-cols-5">
          {journey.map((s, i) => (
            <li key={s.id} className="reveal relative border-l border-border pb-10 pl-8 last:pb-0 lg:border-l-0 lg:border-t lg:pb-0 lg:pl-0 lg:pr-8 lg:pt-10">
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
  const copy = useSite().docs.reviews;
  const [lead, ...rest] = on(copy.items);
  if (!lead) return null;
  return (
    <section id="reviews" className="mx-auto max-w-[1500px] px-5 py-24 sm:px-8 lg:px-12 lg:py-36">
      <Eyebrow className="reveal">{copy.eyebrow}</Eyebrow>
      <figure className="reveal mt-10 max-w-5xl">
        <blockquote className="font-display text-3xl leading-tight text-primary sm:text-4xl lg:text-5xl">“{lead.quote}”</blockquote>
        <figcaption className="mt-8 text-sm font-medium">{lead.name}</figcaption>
      </figure>
      {rest.length > 0 && <div className="mt-16 grid gap-10 border-t border-border pt-12 md:grid-cols-3">
        {rest.map((r) => (
          <figure key={r.id} className="reveal">
            <blockquote className="text-muted-foreground">“{r.quote}”</blockquote>
            <figcaption className="mt-5 text-sm font-medium">{r.name}</figcaption>
          </figure>
        ))}
      </div>}
    </section>
  );
}

export function Locations() {
  const { company, docs, projects } = useSite();
  const copy = docs.locations;
  const places = [
    ...projects.filter((p) => p.onMap).map((p) => ({ id: p.id, name: p.name, place: p.place, query: p.mapQuery, url: p.mapUrl, embed: p.mapEmbed, notes: p.landmarks })),
    { id: "office", name: copy.officeName, place: copy.officePlace, query: company.mapQuery, url: company.mapUrl, embed: company.mapEmbed, notes: [company.addressLines.join(" ")] },
  ];
  const [active, setActive] = useState(places[0]?.id ?? "office");
  const current = places.find((p) => p.id === active) ?? places[0];
  if (!current) return null;

  return (
    <section id="locations" className="bg-secondary">
      <div className="mx-auto grid max-w-[1500px] lg:grid-cols-2">
        <div className="px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">{copy.heading}</h2>
          <ul className="mt-12 border-t border-border">
            {places.map((p) => {
              const chosen = p.id === active;
              return (
                <li key={p.id} className="border-b border-border">
                  <button
                    type="button"
                    onClick={() => setActive(p.id)}
                    aria-pressed={chosen}
                    className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-5 text-left"
                  >
                    <span className="min-w-0">
                      <span className={cn("block font-display text-3xl transition-colors", chosen ? "text-primary" : "text-foreground/55")}>{p.name}</span>
                      <span className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="size-3.5 shrink-0 text-crimson-deep" strokeWidth={1.5} /> {p.place}
                      </span>
                    </span>
                    <span aria-hidden className={cn("size-2 rotate-45 transition-colors", chosen ? "bg-crimson" : "bg-border")} />
                  </button>
                  {chosen && (
                    <div className="pb-6">
                      <ul className="space-y-1 text-sm text-muted-foreground">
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
        </div>
        <div className="min-h-[24rem] lg:min-h-full">
          <iframe
            key={current.id}
            title={`Map of ${current.name}, ${current.place}`}
            src={mapFrame(current.query, current.embed)}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="h-full min-h-[24rem] w-full border-0 grayscale-[35%]"
          />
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
    <section id="faq" className="mx-auto grid max-w-[1500px] gap-12 px-5 py-24 sm:px-8 lg:grid-cols-12 lg:px-12 lg:py-36">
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
