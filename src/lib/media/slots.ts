import { categories, heroSlides, logoUrl, photos, projects, type Photo } from "@/lib/content";
import type { ProfileId } from "./types";

/** Every image on the public site that the admin panel can change. */
export type Slot = {
  id: string;
  section: string;
  label: string;
  profile: ProfileId;
  /** A slot holds one image, or a list the admin can add to. */
  many: boolean;
  /** Images built into the site, shown until something is published here. */
  builtIn: Photo[];
  /** Width over height the replacement must match, where the layout depends on it. */
  ratio?: number;
};

export const galleryPhotos: Photo[] = [
  photos.vedpuram,
  photos.farmhouse,
  photos.vanbhoomi,
  photos.road,
  photos.bliss,
  photos.about,
];

export const LOGO_SIZE = { width: 885, height: 243 };

export const logoPhoto: Photo = {
  src: logoUrl,
  srcSet: "",
  ...LOGO_SIZE,
  alt: "Adhira Realtors Private Limited",
  caption: "",
  sitePhoto: true,
};

const one = (id: string, section: string, label: string, profile: ProfileId, p: Photo): Slot => ({
  id,
  section,
  label,
  profile,
  many: false,
  builtIn: [p],
});

export const slots: Slot[] = [
  ...heroSlides.map((p, i) => one(`hero.${i}`, "Hero", `Slide ${i + 1}`, "hero", p)),
  one("about", "About", "About photo", "gallery", photos.about),
  ...projects.flatMap((p): Slot[] => [
    one(`project.${p.id}.cover`, "Properties", `${p.name} cover`, "cover", p.cover),
    {
      id: `project.${p.id}.extras`,
      section: "Properties",
      label: `${p.name} plans and gallery`,
      profile: p.extras.length > 0 ? "floorplan" : "gallery",
      many: true,
      builtIn: p.extras,
    },
  ]),
  ...categories.map((c) => one(`category.${c.id}`, "Domains", c.name, "cover", c.photo)),
  ...galleryPhotos.map((p, i) => one(`gallery.${i}`, "Gallery", `Photo ${i + 1}`, "gallery", p)),
  {
    ...one("logo", "Branding", "Logo (header and footer)", "logo", logoPhoto),
    ratio: LOGO_SIZE.width / LOGO_SIZE.height,
  },
];

export const slotById = new Map(slots.map((s) => [s.id, s]));
