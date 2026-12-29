import { useEffect, type ComponentProps, type ReactNode } from "react";
import { MessageCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Photo } from "@/lib/content";

const base =
  "inline-flex min-h-12 items-center justify-center gap-3 px-7 text-[0.72rem] font-semibold uppercase tracking-[0.2em] transition-colors duration-300 cursor-pointer disabled:opacity-50";

export const ctaStyles = {
  crimson: cn(base, "bg-cta text-cta-foreground hover:bg-paper hover:text-navy-deep"),
  navy: cn(base, "bg-primary text-primary-foreground hover:bg-navy-deep"),
  lineLight: cn(base, "border border-paper/50 text-paper hover:bg-paper hover:text-navy-deep"),
  lineDark: cn(base, "border border-foreground/30 text-foreground hover:bg-primary hover:text-primary-foreground hover:border-primary"),
} as const;

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("eyebrow flex items-center gap-4 text-crimson-deep", className)}>
      <span aria-hidden className="h-px w-10 bg-current" />
      {children}
    </p>
  );
}

type PictureProps = Omit<ComponentProps<"img">, "src" | "srcSet" | "alt" | "width" | "height"> & {
  photo: Photo;
  eager?: boolean;
};

export function Picture({ photo, eager = false, className, sizes = "100vw", ...rest }: PictureProps) {
  return (
    <img
      src={photo.src}
      srcSet={photo.srcSet || undefined}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={photo.alt}
      loading={eager ? "eager" : "lazy"}
      decoding={eager ? "sync" : "async"}
      fetchPriority={eager ? "high" : "auto"}
      className={cn("h-full w-full object-cover", className)}
      {...rest}
    />
  );
}

/** Shown on photographs that set the mood but are not pictures of the project itself. */
export function Illustrative({ photo, className }: { photo: Photo; className?: string }) {
  if (photo.sitePhoto) return null;
  return (
    <span className={cn("absolute bottom-3 right-3 bg-photo-overlay/70 px-2 py-1 text-[0.62rem] uppercase tracking-[0.16em] text-paper", className)}>
      Representative image
    </span>
  );
}

export function WhatsAppIcon({ className }: { className?: string }) {
  return <MessageCircle aria-hidden strokeWidth={1.5} className={className} />;
}

/** Only arm motion after hydration; without JavaScript all content remains visible. */
export function ScrollReveals() {
  useEffect(() => {
    const root = document.getElementById("main");
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!root || preference.matches || !window.IntersectionObserver) return;

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      }
    }, { rootMargin: "0px 0px -40px 0px", threshold: 0 });

    const register = () => {
      root.querySelectorAll<HTMLElement>(".reveal:not(.reveal-ready)").forEach((element) => {
        element.classList.add("reveal-ready");
        // Already visible or above the viewport? Never hide it after page load.
        if (element.getBoundingClientRect().top < window.innerHeight - 40 || preference.matches) {
          element.classList.add("is-revealed");
        } else {
          observer.observe(element);
        }
      });
    };
    register();
    const mutations = new MutationObserver(register);
    mutations.observe(root, { childList: true, subtree: true });
    const showAll = () => {
      if (!preference.matches) return;
      observer.disconnect();
      root.querySelectorAll(".reveal-ready").forEach((element) => element.classList.add("is-revealed"));
    };
    preference.addEventListener("change", showAll);
    return () => {
      observer.disconnect();
      mutations.disconnect();
      preference.removeEventListener("change", showAll);
      root.querySelectorAll(".reveal-ready").forEach((element) => element.classList.remove("reveal-ready", "is-revealed"));
    };
  }, []);
  return null;
}
