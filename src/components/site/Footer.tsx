import { Fragment, useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { fill, on, useSite } from "@/lib/cms/site";
import { logoPhoto } from "@/lib/media/slots";
import { whatsAppUrl } from "@/lib/enquiry";
import { WhatsAppIcon } from "./ui";
import { ThemeSwitcher } from "./ThemeSwitcher";

export function Footer({ hideThemeSwitcher = false }: { hideThemeSwitcher?: boolean }) {
  const { company, docs, photo } = useSite();
  const copy = docs.footer;
  const logo = photo("logo") ?? logoPhoto;
  const year = String(new Date().getFullYear());
  const [chatVisible, setChatVisible] = useState(false);

  useEffect(() => {
    const updateChat = () => setChatVisible(window.scrollY > 80);
    updateChat();
    window.addEventListener("scroll", updateChat, { passive: true });
    return () => window.removeEventListener("scroll", updateChat);
  }, []);

  return (
    <footer id="footer" className="bg-background">
      <div className="landing-section-space mx-auto grid max-w-[1500px] gap-7 px-5 sm:px-8 md:grid-cols-2 lg:grid-cols-12 lg:gap-8 lg:px-12">
        <div className="lg:col-span-4">
          <img src={logo.src} alt={docs.header.logoAlt} width={885} height={243} loading="lazy" className="h-11 w-auto" />
          <p className="mt-6 max-w-xs text-sm text-muted-foreground">
            {copy.text}
          </p>
        </div>
        <nav aria-label="Footer" className="lg:col-span-2 lg:col-start-6">
          <h2 className="eyebrow font-sans text-muted-foreground">{copy.linksTitle}</h2>
          <ul className="mt-4 text-sm">
            {on(copy.links).map((l) => (
              <li key={l.id}>
                <a href={l.href} className="inline-flex min-h-10 items-center hover:text-crimson-deep">{l.label}</a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="lg:col-span-3">
          <h2 className="eyebrow font-sans text-muted-foreground">{copy.officeTitle}</h2>
          <address className="mt-5 text-sm not-italic leading-relaxed">
            {company.addressLines.map((l) => (
              <span key={l} className="block">{l}</span>
            ))}
            <a href={company.phoneHref} className="mt-4 inline-flex min-h-10 items-center hover:text-crimson-deep">{company.phone}</a>
            <br />
            <a href={`mailto:${company.email}`} className="inline-flex min-h-10 items-center hover:text-crimson-deep">{company.email}</a>
            <span className="mt-1 block text-xs text-muted-foreground">{copy.hoursLabel} {company.hours}</span>
          </address>
        </div>
        <div className="lg:col-span-2">
          <h2 className="eyebrow font-sans text-muted-foreground">{copy.socialTitle}</h2>
          <ul className="mt-4 text-sm">
            {company.social.map((s) => (
              <li key={s.id}>
                <a href={s.href} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center hover:text-crimson-deep">{s.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-2 px-5 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <p>{fill(copy.copyright, { year, company: company.legalName })}</p>
          <div className="flex flex-wrap items-center gap-4">
            {!hideThemeSwitcher && docs.settings.showThemes && <ThemeSwitcher />}
            <Dialog>
              <DialogTrigger className="min-h-10 cursor-pointer self-start underline underline-offset-4 hover:text-foreground sm:mr-16">{docs.privacy.title}</DialogTrigger>
              <DialogContent className="max-h-[85dvh] max-w-xl overflow-y-auto rounded-none p-8 sm:rounded-none sm:p-10">
                <DialogTitle className="font-display text-4xl font-medium tracking-normal text-primary">{docs.privacy.title}</DialogTitle>
                <DialogDescription asChild>
                  <div className="space-y-4 text-sm leading-relaxed text-muted-foreground">
                    {docs.privacy.paragraphs.map((p) => (
                      <p key={p}>
                        {fill(p, { company: company.legalName }).split("{email}").map((part, i) => (
                          <Fragment key={i}>
                            {i > 0 && <a className="underline" href={`mailto:${company.email}`}>{company.email}</a>}
                            {part}
                          </Fragment>
                        ))}
                      </p>
                    ))}
                  </div>
                </DialogDescription>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </div>

      {docs.settings.showChat && <a
        href={whatsAppUrl(copy.chatMessage, company.whatsappDigits)}
        target="_blank"
        rel="noreferrer"
        aria-label={`Chat with ${company.name} on WhatsApp`}
        aria-hidden={!chatVisible}
        tabIndex={chatVisible ? 0 : -1}
        data-visible={chatVisible}
        className="floating-chat fixed bottom-4 right-4 z-30 grid size-12 place-items-center rounded-full bg-primary text-primary-foreground ring-1 ring-paper/30 hover:bg-crimson hover:text-cta-foreground"
      >
        <WhatsAppIcon className="size-5" />
      </a>}
    </footer>
  );
}
