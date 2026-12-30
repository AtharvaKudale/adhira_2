import { createContext, useContext } from "react";
import { projects, categories, blogs, siteCopy, type BlogPost, type Photo } from "@/lib/content";
import type { PublishedImages } from "@/lib/media/types";
import type { SiteProject } from "./catalog";
import { builtIn } from "./slots";
import { DEFAULTS, e164, whatsappDigits, type Docs } from "./documents";

/** Everything the public page shows. Drafts and team-only fields are never part of it. */
export type SiteData = {
  docs: Docs;
  projects: SiteProject[];
  domains: { id: string; name: string }[];
  filters: string[];
  blogs: (BlogPost & { cardTitle: string })[];
  images: PublishedImages;
  /** Set when a shared link names a property. */
  open: string | null;
  head: Head;
  preview: boolean;
};

export type Head = {
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  image: string;
  canonical: string;
  robots: string;
  siteName: string;
  google: string;
  bing: string;
  icon: string;
  structured: object[];
};

const HEAD: Head = {
  title: DEFAULTS["seo.home"].title,
  description: DEFAULTS["seo.home"].description,
  ogTitle: DEFAULTS["seo.home"].title,
  ogDescription: DEFAULTS["seo.home"].description,
  image: "",
  canonical: "",
  robots: "",
  siteName: DEFAULTS["seo.site"].siteName,
  google: "",
  bing: "",
  icon: "",
  structured: [],
};

/** The launch content, shown when no database is set up. */
export const BUILT_IN: SiteData = {
  docs: DEFAULTS,
  projects: projects.map((p) => ({
    ...p,
    slug: p.id,
    featured: true,
    onMap: true,
    mapUrl: "",
    mapEmbed: "",
  })),
  domains: categories.map(({ id, name }) => ({ id, name })),
  filters: ["Ongoing", "Pre-Launch"],
  blogs: blogs.map((b, i) => ({ ...b, cardTitle: siteCopy.guideTitles[i] ?? b.title })),
  images: {},
  open: null,
  head: HEAD,
  preview: false,
};

export const SiteContext = createContext<SiteData>(BUILT_IN);

export function projectsForSection({ docs, projects }: Pick<SiteData, "docs" | "projects">) {
  if (!docs.layout.sections.some((section) => section.id === "projects" && section.on)) return [];
  return projects.filter((project) => project.featured).slice(0, docs.projects.limit ?? undefined);
}

export function useSite() {
  const site = useContext(SiteContext);
  const { business } = site.docs;
  const photo = (slot: string): Photo | undefined => site.images[slot]?.[0] ?? builtIn(slot)[0];
  return {
    ...site,
    /** The published photo of a place, or the one it launched with. */
    photo,
    domainPhoto: (id: string) => photo(`category.${id}`),
    company: {
      ...business,
      phoneHref: `tel:${e164(business.phone)}`,
      whatsappDigits: whatsappDigits(business.whatsapp) ?? "",
      social: on(business.social),
    },
  };
}

/** Entries that are switched on. */
export const on = <T extends { on: boolean }>(list: T[]) => list.filter((x) => x.on);

/** 1 becomes 01, as the numbered lists on the page show it. */
export const nn = (n: number) => String(n).padStart(2, "0");

/** Fills {name} style places in a text. */
export const fill = (text: string, values: Record<string, string>) =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);
