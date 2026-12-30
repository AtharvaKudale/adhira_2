import { useEffect, useState } from "react";
import { Menu } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { on, useSite } from "@/lib/cms/site";
import { logoPhoto } from "@/lib/media/slots";
import { ctaStyles } from "./ui";

export function Header() {
  const { company, docs, photo } = useSite();
  const copy = docs.header;
  const navLinks = on(copy.links);
  const logo = photo("logo") ?? logoPhoto;
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,color] duration-500",
        solid ? "border-b border-border bg-background/95 text-foreground backdrop-blur-sm" : "border-b border-transparent text-paper",
      )}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
        {copy.skipLabel}
      </a>
      <div className="mx-auto flex h-18 max-w-[1500px] items-center justify-between gap-6 px-5 sm:px-8 lg:h-20 lg:px-12">
        <a href="#home" aria-label={`${company.name}, home`} className="shrink-0">
          <img
            src={logo.src}
            alt={copy.logoAlt}
            width={885}
            height={243}
            className={cn(
              "h-8 w-auto transition-[filter,opacity] duration-500 lg:h-10",
              solid ? "brightness-100 invert-0 opacity-100" : "brightness-0 invert opacity-95",
            )}
          />
        </a>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-9">
            {navLinks.map((l) => (
              <li key={l.id}>
                <a href={l.href} className="relative py-2 text-[0.8rem] font-medium tracking-wide after:absolute after:inset-x-0 after:bottom-0 after:h-px after:origin-left after:scale-x-0 after:bg-crimson after:transition-transform after:duration-300 hover:after:scale-x-100">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2">
          <a
            href={copy.ctaHref}
            className={cn(
              "hidden min-h-11 items-center px-5 text-[0.7rem] font-semibold uppercase tracking-[0.2em] transition-colors duration-300 sm:inline-flex",
              solid ? "bg-primary text-primary-foreground hover:bg-navy-deep hover:text-paper" : "border border-paper/50 hover:bg-paper hover:text-navy-deep",
            )}
          >
            {copy.ctaLabel}
          </a>

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger className="grid size-11 cursor-pointer place-items-center lg:hidden" aria-label="Open menu">
              <Menu className="size-6" strokeWidth={1.5} />
            </DialogTrigger>
            <DialogContent className="mobile-site-menu left-0 top-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 border-0 bg-navy-deep p-0 text-paper sm:rounded-none data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100">
              <DialogTitle className="sr-only">Menu</DialogTitle>
              <DialogDescription className="sr-only">Site navigation</DialogDescription>
              <div className="mobile-site-menu__body">
                <nav aria-label="Mobile">
                  <ul className="space-y-1">
                    {navLinks.map((l, i) => (
                      <li key={l.id} className="border-b border-paper/15">
                        <a href={l.href} onClick={() => setOpen(false)} className="flex items-baseline gap-5 py-4 font-display text-4xl wrap-anywhere">
                          <span className="font-sans text-xs text-crimson-soft">0{i + 1}</span>
                          {l.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
                <div className="space-y-5">
                  <a href={copy.ctaHref} onClick={() => setOpen(false)} className={cn(ctaStyles.crimson, "w-full text-center")}>
                    {copy.ctaLabel}
                  </a>
                  <p className="text-sm text-paper/70">
                    <a href={company.phoneHref} className="block py-1">{company.phone}</a>
                    <a href={`mailto:${company.email}`} className="block py-1 wrap-anywhere">{company.email}</a>
                  </p>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </header>
  );
}
