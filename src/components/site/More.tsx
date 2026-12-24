import { useState } from "react";
import { ArrowUpRight, MapPin } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { company, faqs, journey, projects, reasons, reviews, siteCopy } from "@/lib/content";
import { cn } from "@/lib/utils";
import { Eyebrow } from "./ui";

export function Why() {
  return (
    <section id="why" className="mx-auto grid max-w-[1500px] gap-14 px-5 py-24 sm:px-8 lg:grid-cols-12 lg:px-12 lg:py-36">
      <div className="reveal lg:col-span-4">
        <div className="lg:sticky lg:top-32">
          <Eyebrow>Why Adhira</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">
            {siteCopy.whyHeading}
          </h2>
        </div>
      </div>
      <ol className="border-t border-border lg:col-span-7 lg:col-start-6">
        {reasons.map((r, i) => (
          <li key={r.title} className="reveal grid gap-2 border-b border-border py-8 sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-6">
            <span className="font-display text-2xl text-crimson-deep">0{i + 1}</span>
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
  return (
    <section id="journey" className="border-y border-border">
      <div className="mx-auto max-w-[1500px] px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
        <div className="reveal max-w-2xl">
          <Eyebrow>The buying journey</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">{siteCopy.journeyHeading}</h2>
        </div>
        <ol className="mt-14 grid lg:grid-cols-5">
          {journey.map((s, i) => (
            <li key={s.title} className="reveal relative border-l border-border pb-10 pl-8 last:pb-0 lg:border-l-0 lg:border-t lg:pb-0 lg:pl-0 lg:pr-8 lg:pt-10">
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
  const [lead, ...rest] = reviews;
  return (
    <section id="reviews" className="mx-auto max-w-[1500px] px-5 py-24 sm:px-8 lg:px-12 lg:py-36">
      <Eyebrow className="reveal">In their words</Eyebrow>
      <figure className="reveal mt-10 max-w-5xl">
        <blockquote className="font-display text-3xl leading-tight text-primary sm:text-4xl lg:text-5xl">“{lead.quote}”</blockquote>
        <figcaption className="mt-8 text-sm font-medium">{lead.name}</figcaption>
      </figure>
      <div className="mt-16 grid gap-10 border-t border-border pt-12 md:grid-cols-3">
        {rest.map((r) => (
          <figure key={r.name} className="reveal">
            <blockquote className="text-muted-foreground">“{r.quote}”</blockquote>
            <figcaption className="mt-5 text-sm font-medium">{r.name}</figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

const places = [
  ...projects.map((p) => ({ id: p.id, name: p.name, place: p.place, query: p.mapQuery, notes: p.landmarks })),
  { id: "office", name: "Our office", place: "Shivaji Nagar, Pune", query: company.mapQuery, notes: [company.addressLines.join(" ")] },
];

export function Locations() {
  const [active, setActive] = useState(places[0]?.id ?? "office");
  const current = places.find((p) => p.id === active) ?? places[0];
  if (!current) return null;

  return (
    <section id="locations" className="bg-secondary">
      <div className="mx-auto grid max-w-[1500px] lg:grid-cols-2">
        <div className="px-5 py-24 sm:px-8 lg:px-12 lg:py-32">
          <Eyebrow>Locations</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">{siteCopy.locationsHeading}</h2>
          <ul className="mt-12 border-t border-border">
            {places.map((p) => {
              const on = p.id === active;
              return (
                <li key={p.id} className="border-b border-border">
                  <button
                    type="button"
                    onClick={() => setActive(p.id)}
                    aria-pressed={on}
                    className="grid w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-5 text-left"
                  >
                    <span className="min-w-0">
                      <span className={cn("block font-display text-3xl transition-colors", on ? "text-primary" : "text-foreground/55")}>{p.name}</span>
                      <span className="mt-1 flex items-center gap-2 text-sm text-muted-foreground">
                        <MapPin className="size-3.5 shrink-0 text-crimson-deep" strokeWidth={1.5} /> {p.place}
                      </span>
                    </span>
                    <span aria-hidden className={cn("size-2 rotate-45 transition-colors", on ? "bg-crimson" : "bg-border")} />
                  </button>
                  {on && (
                    <div className="pb-6">
                      <ul className="space-y-1 text-sm text-muted-foreground">
                        {p.notes.map((n) => (
                          <li key={n}>{n}</li>
                        ))}
                      </ul>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(p.query)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-4 inline-flex min-h-11 items-center gap-2 border-b border-primary text-[0.72rem] font-semibold uppercase tracking-[0.2em] text-primary"
                      >
                        Get directions to {p.name} <ArrowUpRight className="size-4" strokeWidth={1.5} />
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
            src={`https://www.google.com/maps?q=${encodeURIComponent(current.query)}&z=12&output=embed`}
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
  return (
    <section id="faq" className="mx-auto grid max-w-[1500px] gap-12 px-5 py-24 sm:px-8 lg:grid-cols-12 lg:px-12 lg:py-36">
      <div className="reveal lg:col-span-4">
        <Eyebrow>Questions</Eyebrow>
        <h2 className="mt-6 text-5xl text-primary sm:text-6xl">Before you visit.</h2>
      </div>
      <Accordion type="single" collapsible className="border-t border-border lg:col-span-7 lg:col-start-6">
        {faqs.map((f) => (
          <AccordionItem key={f.q} value={f.q} className="reveal">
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
