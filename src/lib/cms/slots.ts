import { logoPhoto, slotById, type Slot } from "@/lib/media/slots";
import type { Photo } from "@/lib/content";

const NAME = /^[\w-]{1,80}$/;

/**
 * Rules for an image place. The places the site launched with are listed in media/slots.ts; slides,
 * photos, domains and properties added later get theirs from the pattern of the id.
 */
export function slotFor(id: string): Slot | undefined {
  const known = slotById.get(id);
  if (known) return known;
  const [area = "", name = "", part = ""] = id.split(".");
  const make = (section: string, label: string, profile: Slot["profile"], many = false): Slot => ({
    id,
    section,
    label,
    profile,
    many,
    builtIn: [],
  });
  if (id === "seo.home") return make("SEO", "Image for shared links", "cover");
  if (id === "seo.site") return make("SEO", "Default image for shared links", "cover");
  if (id === "favicon") return { ...make("Branding", "Browser tab icon", "thumbnail"), ratio: 1 };
  if (!NAME.test(name)) return undefined;
  if (area === "hero" && !part) return make("Hero", "Slide", "hero");
  if (area === "gallery" && !part) return make("Gallery", "Photo", "gallery");
  if (area === "category" && !part) return make("Domains", "Domain photo", "cover");
  if (area === "project") {
    if (part === "cover") return make("Properties", "Cover photo", "cover");
    if (part === "extras") return make("Properties", "Gallery, plans and maps", "gallery", true);
    if (part === "thumb") return make("Properties", "Thumbnail for lists", "thumbnail");
    if (part === "social") return make("Properties", "Image for shared links", "cover");
  }
  return undefined;
}

/** Original photos of the launch site, by place. */
export const builtIn = (id: string): Photo[] => slotFor(id)?.builtIn ?? [];
export { logoPhoto };

export const propertySlots = (id: string) =>
  ["cover", "extras", "thumb", "social"].map((p) => `project.${id}.${p}`);
