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

/** Replay entry motion after a block leaves the viewport. Content is visible by default. */
export function ScrollReveals() {
  useEffect(() => {
    const root = document.getElementById("main");
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!root || !window.IntersectionObserver) return;

    const observed = new Set<Element>();
    let initial = new WeakSet<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting, boundingClientRect, rootBounds } of entries) {
        if (!observed.has(target)) continue;
        const wasPresent = initial.delete(target);
        if (!isIntersecting) {
          target.removeAttribute("data-scroll-reveal");
          continue;
        }
        // Leave anything already on screen at hydration or after a motion setting change alone.
        if (wasPresent) continue;
        const middle = rootBounds ? (rootBounds.top + rootBounds.bottom) / 2 : window.innerHeight / 2;
        target.setAttribute("data-scroll-reveal", boundingClientRect.top < middle ? "down" : "up");
      }
    });

    const register = (skipVisible = false) => {
      for (const element of observed) {
        if (!root.contains(element)) {
          observer.unobserve(element);
          observed.delete(element);
          element.removeAttribute("data-scroll-reveal");
        }
      }
      for (const element of root.querySelectorAll(".reveal")) {
        if (observed.has(element)) continue;
        if (skipVisible) initial.add(element);
        observed.add(element);
        observer.observe(element);
      }
    };
    const mutations = new MutationObserver(() => register());

    const stop = () => {
      observer.disconnect();
      observer.takeRecords();
      mutations.disconnect();
      for (const element of observed) element.removeAttribute("data-scroll-reveal");
      observed.clear();
      initial = new WeakSet<Element>();
    };
    const updateMotion = () => {
      stop();
      if (preference.matches) return;
      register(true);
      mutations.observe(root, { childList: true, subtree: true });
    };
    updateMotion();
    preference.addEventListener("change", updateMotion);
    return () => {
      preference.removeEventListener("change", updateMotion);
      stop();
    };
  }, []);
  return null;
}
