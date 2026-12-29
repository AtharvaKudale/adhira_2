import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { company, navLinks, siteCopy } from "@/lib/content";
import { useSiteImages } from "@/lib/media/site-images";
import { logoPhoto as builtInLogo } from "@/lib/media/slots";
import { whatsAppUrl } from "@/lib/enquiry";
import { WhatsAppIcon } from "./ui";
import { ThemeSwitcher } from "./ThemeSwitcher";

export function Footer({ hideThemeSwitcher = false }: { hideThemeSwitcher?: boolean }) {
  const logo = useSiteImages().one("logo", builtInLogo);
  const [chatVisible, setChatVisible] = useState(false);

  useEffect(() => {
    const updateChat = () => setChatVisible(window.scrollY > 80);
    updateChat();
    window.addEventListener("scroll", updateChat, { passive: true });
    return () => window.removeEventListener("scroll", updateChat);
  }, []);

  return (
    <footer className="bg-background">
      <div className="mx-auto grid max-w-[1500px] gap-12 px-5 py-20 sm:px-8 md:grid-cols-2 lg:grid-cols-12 lg:px-12">
        <div className="lg:col-span-4">
          <img src={logo.src} alt="Adhira Realtors Private Limited" width={885} height={243} loading="lazy" className="h-11 w-auto" />
          <p className="mt-6 max-w-xs text-sm text-muted-foreground">
            {siteCopy.footer}
          </p>
        </div>
        <nav aria-label="Footer" className="lg:col-span-2 lg:col-start-6">
          <h2 className="eyebrow font-sans text-muted-foreground">Explore</h2>
          <ul className="mt-4 text-sm">
            {navLinks.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="inline-flex min-h-10 items-center hover:text-crimson-deep">{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="lg:col-span-3">
          <h2 className="eyebrow font-sans text-muted-foreground">Office</h2>
          <address className="mt-5 text-sm not-italic leading-relaxed">
            {company.addressLines.map((l) => (
              <span key={l} className="block">{l}</span>
            ))}
            <a href={company.phoneHref} className="mt-4 inline-flex min-h-10 items-center hover:text-crimson-deep">{company.phoneDisplay}</a>
            <br />
            <a href={`mailto:${company.email}`} className="inline-flex min-h-10 items-center hover:text-crimson-deep">{company.email}</a>
            <span className="mt-1 block text-xs text-muted-foreground">Office hours: {company.hours}</span>
          </address>
        </div>
        <div className="lg:col-span-2">
          <h2 className="eyebrow font-sans text-muted-foreground">Follow</h2>
          <ul className="mt-4 text-sm">
            {company.social.map((s) => (
              <li key={s.label}>
                <a href={s.href} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center hover:text-crimson-deep">{s.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-2 px-5 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <p>© {new Date().getFullYear()} {company.legalName} All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            {!hideThemeSwitcher && <ThemeSwitcher />}
            <Dialog>
              <DialogTrigger className="min-h-10 cursor-pointer self-start underline underline-offset-4 hover:text-foreground sm:mr-16">Privacy policy</DialogTrigger>
              <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto rounded-none p-8 sm:rounded-none sm:p-10">
                <DialogTitle className="font-display text-4xl font-medium tracking-normal text-primary">Privacy policy</DialogTitle>
                <DialogDescription asChild>
                  <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
                    <p>This website does not store the details you type into the site visit form. When you press “Book a Site Visit”, your name, phone number, chosen project and preferred date are placed into a WhatsApp message on your own device, and are sent to {company.legalName} only when you press send in WhatsApp.</p>
                    <p>Details you send us by WhatsApp, phone or email are used only to respond to your enquiry and arrange your site visit.</p>
                    <p>The map on this page is provided by Google Maps, and fonts are loaded from Google Fonts; both services may receive your IP address when the page loads.</p>
                    <p>For any question about your information, write to <a className="underline" href={`mailto:${company.email}`}>{company.email}</a>.</p>
                  </div>
                </DialogDescription>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      <a
        href={whatsAppUrl("Hello Adhira Realtors, I would like to know more about your projects.")}
        target="_blank"
        rel="noreferrer"
        aria-label="Chat with Adhira Realtors on WhatsApp"
        aria-hidden={!chatVisible}
        tabIndex={chatVisible ? 0 : -1}
        data-visible={chatVisible}
        className="floating-chat fixed bottom-4 right-4 z-30 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground ring-1 ring-paper/30 hover:bg-crimson hover:text-cta-foreground"
      >
        <WhatsAppIcon className="size-5" />
      </a>
    </footer>
  );
}
