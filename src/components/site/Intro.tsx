import { useEffect, useState } from "react";
import { ArrowRight, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { nn, on, useSite } from "@/lib/cms/site";
import { ctaStyles, Eyebrow, Illustrative, Picture } from "./ui";

const SECONDS = 6;

export function Hero() {
  const { docs, photo } = useSite();
  const copy = docs.hero;
  const seconds = copy.seconds ?? SECONDS;
  const slides = on(copy.slides).flatMap((s) => photo(`hero.${s.id}`) ?? []);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const count = slides.length;
  const current = slides[index] ?? slides[0];

  // Decided after load: visitors who prefer reduced motion keep the first photo.
  useEffect(() => {
    setPlaying(copy.autoplay && count > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, [copy.autoplay, count]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % count), seconds * 1000);
    return () => window.clearTimeout(id);
  }, [playing, index, count, seconds]);

  return (
    <section id="home" aria-label="Discover land with Adhira" className="opening relative isolate flex min-h-dvh items-center overflow-hidden bg-navy-deep text-paper">
      {slides.map((p, i) => (
        <div
          key={i}
          aria-hidden={i !== index}
          className={cn("opening-photo absolute inset-0 transition-opacity duration-[1800ms] ease-out", i === index ? "opacity-100" : "opacity-0")}
        >
          <Picture
            photo={p}
            eager={i === 0}
            sizes="100vw"
            className="hero-drift"
            style={{ animationDelay: `${i * -5}s` }}
            {...(i > 0 ? { loading: "eager" as const, fetchPriority: "low" as const } : {})}
          />
        </div>
      ))}
      <div aria-hidden className="opening-shade absolute inset-0" />

      <div className="relative mx-auto w-full max-w-[1500px] px-6 pb-36 pt-40 sm:px-10 lg:px-20 lg:pb-32">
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

      <div className="absolute inset-x-0 bottom-7 lg:bottom-10">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-2 pl-6 pr-20 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:pl-10 lg:pl-20 lg:pr-24">
          <p className="min-w-0 truncate text-[0.62rem] uppercase tracking-[0.18em] text-paper/70">
            {current && (current.sitePhoto ? current.caption : copy.photoNote)}
          </p>
          <div role="group" aria-label="Opening photos" className="flex shrink-0 items-center gap-1">
            <p className="mr-3 hidden font-display text-xl tabular-nums sm:block">
              {nn(index + 1)} <span className="text-paper/50">/ {nn(count)}</span>
            </p>
            {slides.map((p, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Show photo ${i + 1} of ${count}`}
                aria-current={i === index}
                onClick={() => {
                  setIndex(i);
                  setPlaying(false);
                }}
                className="grid h-11 w-7 cursor-pointer place-items-center sm:w-10"
              >
                <span className="relative block h-0.5 w-full overflow-hidden bg-paper/30">
                  {i === index && <span className={cn("absolute inset-0 origin-left bg-sage-soft", playing && "slide-fill")} style={seconds === SECONDS ? undefined : { animationDuration: `${seconds}s` }} />}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPlaying((v) => !v)}
              aria-label={playing ? "Pause photo slideshow" : "Play photo slideshow"}
              className="ml-2 grid size-11 cursor-pointer place-items-center rounded-full border border-paper/40 transition-colors hover:bg-paper hover:text-navy-deep"
            >
              {playing ? <Pause className="size-3.5" strokeWidth={1.5} /> : <Play className="size-3.5" strokeWidth={1.5} />}
            </button>
          </div>
        </div>
      </div>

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
              "reveal flex items-baseline justify-between gap-6 border-border py-5 md:flex-col-reverse md:items-start md:justify-end md:gap-1 md:py-10 md:pl-8",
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
    <section id="about" className="mx-auto max-w-[1500px] px-5 py-24 sm:px-8 lg:px-12 lg:py-36">
      <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
        <figure className="reveal relative lg:col-span-7">
          <div className="relative aspect-[4/5] overflow-hidden sm:aspect-[4/3] lg:aspect-[5/6]">
            {photo && <Picture photo={photo} sizes="(min-width: 1024px) 58vw, 100vw" />}
            {photo && <Illustrative photo={photo} />}
          </div>
          <figcaption className="absolute -bottom-8 left-0 hidden bg-primary px-8 py-7 text-primary-foreground sm:block lg:-left-6">
            <span className="eyebrow text-crimson-soft">{copy.badgeLabel}</span>
            <span className="mt-1 block font-display text-4xl">{copy.badgeValue}</span>
          </figcaption>
        </figure>

        <div className="reveal flex flex-col justify-center lg:col-span-5">
          <Eyebrow>{copy.eyebrow}</Eyebrow>
          <h2 className="mt-6 text-5xl text-primary sm:text-6xl">
            {copy.heading} <em className="font-normal">{copy.emphasis}</em>
          </h2>
          <p className="mt-8 max-w-md text-muted-foreground">{copy.intro}</p>
          <details className="mt-8 border-y border-border py-5">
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

      <div className="mt-20 border-t border-border pt-14 lg:mt-24">
        <div className="reveal flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Eyebrow>{copy.teamEyebrow}</Eyebrow>
            <h3 className="mt-4 text-4xl text-primary sm:text-5xl">{copy.teamHeading}</h3>
          </div>
        </div>
        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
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
