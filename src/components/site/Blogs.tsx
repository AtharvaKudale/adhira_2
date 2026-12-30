import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { BlogPost } from "@/lib/content";
import { nn, useSite } from "@/lib/cms/site";
import { ctaStyles, Eyebrow } from "./ui";

export function Blogs() {
  const { docs, blogs } = useSite();
  const copy = docs.blogs;
  const [active, setActive] = useState<BlogPost | null>(null);

  if (blogs.length === 0) return null;
  return (
    <section id="blogs" className="landing-section-space border-t border-border bg-secondary">
      <div className="mx-auto max-w-[1500px] px-5 sm:px-8 lg:px-12">
        <div className="reveal flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <Eyebrow>{copy.eyebrow}</Eyebrow>
            <h2 className="mt-6 text-5xl text-primary sm:text-6xl">
              {copy.heading}
            </h2>
          </div>
        </div>

        <div className="mt-7 grid gap-5 sm:mt-9 lg:grid-cols-2">
          {blogs.map((post, i) => (
            <article key={post.id} className="reveal flex flex-col justify-between border border-border bg-background p-5 sm:p-7">
              <div>
                <p className="flex items-center gap-3 eyebrow text-crimson-deep">
                  <span>{nn(i + 1)}</span>
                  <span aria-hidden className="h-3 w-px bg-border" />
                  <span>{post.eyebrow}</span>
                </p>
                <h3 className="mt-5 font-display text-3xl leading-tight text-primary sm:text-4xl">{post.cardTitle}</h3>
              </div>
              <div className="mt-5 border-t border-border pt-4">
                <button type="button" onClick={() => setActive(post)} className={ctaStyles.lineDark}>
                  {copy.buttonLabel} <ArrowRight className="size-4" strokeWidth={1.5} />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>

      <Dialog open={active !== null} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent className="h-dvh max-h-dvh w-screen max-w-none gap-0 overflow-y-auto border-0 p-6 sm:rounded-none sm:p-10 lg:h-auto lg:max-h-[90dvh] lg:w-[min(56rem,92vw)] lg:p-14">
          {active && (
            <div className="space-y-8">
              <div>
                <p className="eyebrow text-crimson-deep">{active.eyebrow}</p>
                <DialogTitle className="mt-4 font-display text-4xl font-medium leading-tight tracking-normal text-primary sm:text-5xl">
                  {active.title}
                </DialogTitle>
                <DialogDescription className="mt-4 text-base text-muted-foreground">{active.subtitle}</DialogDescription>
              </div>

              <div className="space-y-6 border-t border-border pt-8">
                {active.sections.map((s) => (
                  <div key={s.heading} className="space-y-2">
                    <h4 className="font-display text-2xl text-primary">{s.heading}</h4>
                    <p className="text-sm leading-relaxed text-foreground/85">{s.body}</p>
                    {s.bullets && (
                      <ul className="space-y-1.5 pt-1 text-sm text-muted-foreground">
                        {s.bullets.map((b) => (
                          <li key={b} className="flex items-start gap-3">
                            <span aria-hidden className="mt-2 size-1.5 shrink-0 rotate-45 bg-crimson" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {s.note && <p className="pt-1 text-xs leading-relaxed text-muted-foreground">{s.note}</p>}
                  </div>
                ))}
              </div>

              {active.comparison && (
                <div className="overflow-x-auto border-t border-border pt-6">
                  <h4 className="eyebrow mb-4 text-primary">{copy.comparisonLabel}</h4>
                  <table className="w-full min-w-[32rem] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-primary/20">
                        {active.comparison.headers.map((h) => (
                          <th key={h} className="py-3 pr-4 font-semibold text-primary">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {active.comparison.rows.map((row, r) => (
                        <tr key={r} className="border-b border-border">
                          {row.map((cell, idx) => (
                            <td key={idx} className={idx === 0 ? "py-3 pr-4 font-medium text-foreground" : "py-3 pr-4 text-muted-foreground"}>
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="border-t border-border pt-6">
                {active.closing && <h4 className="eyebrow text-crimson-deep">{copy.closingLabel}</h4>}
                {active.closing && <p className="mt-3 text-sm leading-relaxed text-foreground/85">{active.closing}</p>}
                <a href={copy.ctaHref} onClick={() => setActive(null)} className={`${ctaStyles.navy} mt-6`}>
                  {copy.ctaLabel} <ArrowRight className="size-4" strokeWidth={1.5} />
                </a>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
