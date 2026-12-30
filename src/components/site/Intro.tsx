import { useEffect, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { nn, on, useSite } from "@/lib/cms/site";
import { ctaStyles, Eyebrow, Illustrative, Picture } from "./ui";

export function Hero() {
  const { docs, photo } = useSite();
  const copy = docs.hero;
  const slides = on(copy.slides).flatMap((slide) => {
    const cover = photo(`hero.${slide.id}`);
    return cover ? [{ id: slide.id, cover }] : [];
  });
  const count = slides.length;
  const seconds = copy.seconds ?? 6;
  const [index, setIndex] = useState(0);
  const [allowsMotion, setAllowsMotion] = useState(false);
  const [paused, setPaused] = useState(false);
  const canPlay = copy.autoplay && allowsMotion && count > 1;
  const activeIndex = canPlay ? index % count : 0;

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAllowsMotion(!preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!canPlay || paused) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), seconds * 1000);
    return () => window.clearInterval(timer);
  }, [canPlay, count, paused, seconds]);

  return (
    <section id="home" aria-label="Discover land with Adhira" className="opening relative isolate flex min-h-dvh items-center overflow-hidden bg-navy-deep text-paper">
      {(canPlay ? slides : slides.slice(0, 1)).map(({ id, cover }, i) => (
        <div
          key={id}
          aria-hidden={i !== activeIndex}
          className={cn(
            "opening-photo absolute inset-0 motion-safe:transition-opacity motion-safe:duration-[1100ms] motion-safe:ease-in-out",
            i === activeIndex ? "opacity-100" : "opacity-0",
          )}
        >
          <Picture photo={cover} eager={i === 0} sizes="100vw" fetchPriority={i === 0 ? "high" : "low"} />
        </div>
      ))}
      <div aria-hidden className="opening-shade absolute inset-0" />

      <div className="reveal relative mx-auto w-full max-w-[1500px] px-6 pt-28 pb-20 sm:px-10 sm:pt-32 sm:pb-24 lg:px-20">
        <div className="max-w-[680px]">
          <p className="hero-in eyebrow text-paper/80">
            {copy.eyebrow}
          </p>
          <h1 className="hero-in mt-6 text-[clamp(3.3rem,6.5vw,6.2rem)] leading-[1.02] tracking-[-0.025em]" style={{ animationDelay: "120ms" }}>
            {copy.line1}<br />
            {copy.line2} <em className="font-normal">{copy.emphasis}</em>
          </h1>
          <div className="mt-7 flex flex-col gap-8">
            <p className="hero-in max-w-[390px] text-sm leading-relaxed text-paper/85 sm:text-base" style={{ animationDelay: "260ms" }}>
              {copy.text}
            </p>
            <div className="hero-in flex flex-col gap-3 sm:flex-row" style={{ animationDelay: "380ms" }}>
              <a href={copy.primaryHref} className={ctaStyles.crimson}>
                {copy.primaryLabel} <ArrowRight className="size-4" strokeWidth={1.5} />
              </a>
              <a href={copy.secondaryHref} className={ctaStyles.lineLight}>
                {copy.secondaryLabel}
              </a>
            </div>
          </div>
        </div>
      </div>
      {canPlay && (
        <button
          type="button"
          onClick={() => setPaused((current) => !current)}
          aria-label={paused ? "Play photo slideshow" : "Pause photo slideshow"}
          className="sr-only focus-visible:not-sr-only focus-visible:absolute focus-visible:right-5 focus-visible:bottom-5 focus-visible:grid focus-visible:size-11 focus-visible:place-items-center focus-visible:rounded-full focus-visible:bg-navy-deep focus-visible:text-paper"
        >
          {paused ? <Play aria-hidden className="size-5" /> : <Pause aria-hidden className="size-5" />}
        </button>
      )}
    </section>
  );
}

export function Trust() {
  const facts = on(useSite().docs.trust.facts);
  if (facts.length === 0) return null;
  return (
    <section id="trust" aria-label="Company facts" className="border-b border-border">
      <dl className="mx-auto grid max-w-[1500px] px-5 sm:px-8 md:grid-cols-5 lg:px-12">
        {facts.map((f, i) => (
          <div
            key={f.id}
            className={cn(
              "reveal flex items-baseline justify-between gap-6 border-border py-3 md:flex-col-reverse md:items-start md:justify-end md:gap-1 md:py-6 md:pl-8",
              i > 0 && "border-t md:border-l md:border-t-0",
              i === 0 && "md:pl-0",
            )}
          >
            <dt className="text-right text-xs text-muted-foreground md:text-left">{f.label}</dt>
            <dd className="font-display text-2xl text-primary md:text-3xl xl:text-4xl">{f.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function About() {
  const site = useSite();
  const copy = site.docs.about;
  const photo = site.photo("about");
  return (
    <section id="about" className="landing-section-space mx-auto max-w-[1500px] px-5 sm:px-8 lg:px-12">
      <div className="grid gap-6 lg:grid-cols-12 lg:gap-10">
        <figure className="reveal relative lg:col-span-7">
          <div className="relative aspect-[4/3] overflow-hidden">
            {photo && <Picture photo={photo} sizes="(min-width: 1024px) 58vw, 100vw" />}
            {photo && <Illustrative photo={photo} />}
          </div>
          <figcaption className="absolute bottom-0 left-0 hidden bg-primary px-6 py-4 text-primary-foreground sm:block">
            <span className="eyebrow">{copy.badgeLabel}</span>
            <span className="mt-1 block font-display text-4xl">{copy.badgeValue}</span>
          </figcaption>
        </figure>

        <div className="reveal flex flex-col justify-center lg:col-span-5">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">
            {copy.heading} <em className="font-normal">{copy.emphasis}</em>
          </h2>
          <p className="mt-5 max-w-md text-muted-foreground">{copy.intro}</p>
          <details className="mt-5 border-y border-border py-4">
            <summary className="cursor-pointer text-sm font-semibold text-primary">{copy.moreLabel}</summary>
            <div className="mt-5 space-y-4 text-sm text-muted-foreground">
              {copy.origin && <p>{copy.origin}</p>}
              {copy.paragraphs.map((p) => <p key={p}>{p}</p>)}
              {copy.belief && <p>{copy.belief}</p>}
              <h3 className="pt-3 text-2xl text-primary">{copy.visionTitle}</h3>
              <p>{copy.vision}</p>
              <h3 className="pt-3 text-2xl text-primary">{copy.missionTitle}</h3>
              <p>{copy.mission}</p>
            </div>
          </details>
        </div>
      </div>

      <div className="mt-9 border-t border-border pt-7 lg:mt-12">
        <div className="reveal flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Eyebrow>{copy.teamEyebrow}</Eyebrow>
            <h3 className="mt-4 text-4xl text-primary sm:text-5xl">{copy.teamHeading}</h3>
          </div>
        </div>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {on(copy.team).map((m, i) => (
            <li key={m.id} className="reveal border-t border-border pt-5">
              <span className="font-display text-xl text-crimson-deep">{nn(i + 1)}</span>
              <p className="mt-2 font-display text-3xl text-primary">{m.name}</p>
              <p className="mt-1 eyebrow text-muted-foreground">{m.role}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
