import { blogs, projects, type BlogPost, type Photo, type Project } from "@/lib/content";
import type { Field, Values } from "./fields";

/* Properties and articles: their forms, and how a saved record becomes what the site shows. */

export const AVAILABILITY = [
  "Available",
  "Reserved",
  "Under Negotiation",
  "Booked",
  "Sold",
  "Rented",
  "Temporarily Unavailable",
] as const;
export const PUBLICATION = ["draft", "scheduled", "published", "archived", "trashed"] as const;
export type Publication = (typeof PUBLICATION)[number];

/** Lists the team manages. Key, plural name, and what one entry is called. */
export const MASTER = {
  category: ["Property categories", "category"],
  type: ["Property types", "type"],
  configuration: ["Configurations", "configuration"],
  bhk: ["BHK options", "BHK option"],
  city: ["Cities", "city"],
  area: ["Areas", "area"],
  location: ["Locations", "location"],
  amenity: ["Amenities", "amenity"],
  builder: ["Builders", "builder"],
  developer: ["Developers", "developer"],
  furnishing: ["Furnishing types", "furnishing type"],
  construction: ["Construction statuses", "construction status"],
  tag: ["Property tags", "tag"],
} as const;
export type MasterKind = keyof typeof MASTER;

const t = (key: string, label: string, more: Partial<Field> = {}): Field => ({
  key,
  label,
  kind: "text",
  ...more,
});
const n = (key: string, label: string, more: Partial<Field> = {}): Field => ({
  key,
  label,
  kind: "number",
  ...more,
});
const ref = (key: string, label: string, kind: MasterKind, more: Partial<Field> = {}): Field => ({
  key,
  label,
  kind: "ref",
  from: `master:${kind}`,
  ...more,
});
const req = { required: true } as const;
const team = { internal: true } as const;

const group = (name: string, fields: Field[]) => fields.map((f) => ({ ...f, group: name }));

export const PROPERTY_FIELDS: Field[] = [
  ...group("Basic", [
    t("name", "Title", { ...req, max: 80 }),
    t("subtitle", "Subtitle", { max: 80 }),
    t("slug", "Web address name", {
      ...req,
      max: 80,
      help: "Used in the link to this property. Capitals and spaces are tidied when you save.",
    }),
    t("reference", "Reference number", { ...team, max: 40 }),
    ref("category", "Domain", "category", { ...req, help: "Decides which domain card lists it." }),
    ref("type", "Property type", "type", req),
    { key: "deal", label: "Offered for", kind: "select", options: ["Sale", "Rent"], ...team },
    {
      key: "use",
      label: "Use",
      kind: "select",
      options: ["Residential", "Commercial", "Industrial", "Agricultural"],
      ...team,
    },
    t("tagline", "Short description", {
      max: 200,
      help: "Used in search results and shared links.",
    }),
    { key: "summary", label: "Full description", kind: "area", ...req, max: 3000 },
    {
      key: "highlights",
      label: "Highlights",
      kind: "lines",
      max: 200,
      ...team,
      help: "For the team. The design has no place for them.",
    },
    t("project", "Project name", team),
    ref("builder", "Builder", "builder", team),
    ref("developer", "Developer", "developer", team),
    { key: "tags", label: "Tags", kind: "refs", from: "master:tag", ...team },
    { key: "notes", label: "Internal notes", kind: "area", ...team },
  ]),
  ...group("Pricing", [
    { key: "onRequest", label: "Price on request", kind: "bool" },
    t("priceText", "Price as shown", {
      max: 120,
      help: "Leave empty to build it from the numbers below.",
    }),
    n("price", "Price"),
    n("priceMin", "Starting or minimum price"),
    n("priceMax", "Maximum price"),
    n("rate", "Price per square foot"),
    { key: "currency", label: "Currency", kind: "select", options: ["INR", "USD", "AED"] },
    { key: "negotiable", label: "Negotiable", kind: "bool", ...team },
    n("booking", "Booking amount", team),
    n("maintenance", "Maintenance per month", team),
    { key: "priceNotes", label: "Other pricing notes", kind: "area", ...team },
  ]),
  ...group("Specifications", [
    ref("construction", "Stage", "construction", {
      ...req,
      help: "Shown on the card and used by the filter buttons.",
    }),
    ref("configuration", "Configuration", "configuration"),
    ref("bhk", "BHK", "bhk"),
    n("bedrooms", "Bedrooms", { max: 99 }),
    n("bathrooms", "Bathrooms", { max: 99 }),
    n("balconies", "Balconies", { max: 99 }),
    {
      key: "unit",
      label: "Measurement unit",
      kind: "select",
      options: ["sq.ft", "sq.m", "guntha", "acre", "hectare"],
    },
    n("carpet", "Carpet area"),
    n("builtUp", "Built-up area"),
    n("superBuiltUp", "Super built-up area"),
    n("plotMin", "Plot area, from"),
    n("plotMax", "Plot area, to"),
    n("floor", "Floor number", { min: -5, max: 200 }),
    n("floors", "Total floors", { max: 200 }),
    ref("furnishing", "Furnishing", "furnishing"),
    {
      key: "facing",
      label: "Facing",
      kind: "select",
      options: [
        "North",
        "North-East",
        "East",
        "South-East",
        "South",
        "South-West",
        "West",
        "North-West",
      ],
    },
    t("parking", "Parking", { max: 80 }),
    { key: "possession", label: "Possession date", kind: "date" },
    t("age", "Property age", { max: 40 }),
    t("ownership", "Ownership type", { max: 60 }),
    t("rera", "RERA registration number", { max: 60 }),
    {
      key: "reraChecked",
      label: "RERA number checked by the team",
      kind: "bool",
      ...team,
      help: "The number is published only when this is ticked.",
    },
    {
      key: "facts",
      label: "Facts on the website",
      kind: "items",
      max: 14,
      title: "label",
      help: "Leave empty to build the list from the fields above. The third and fourth facts appear on the card.",
      fields: [t("label", "Fact", { ...req, max: 40 }), t("value", "Value", { ...req, max: 120 })],
    },
  ]),
  ...group("Location", [
    t("place", "Place as shown", { ...req, max: 80, help: "Such as Kule, Mulshi." }),
    t("mapQuery", "Place to look up on Google Maps", { ...req, max: 200 }),
    {
      key: "mapUrl",
      label: "Google Maps link",
      kind: "url",
      help: "Optional. Replaces the directions link.",
    },
    {
      key: "mapEmbed",
      label: "Google Maps embed",
      kind: "embed",
      providers: ["maps"],
      help: "Optional. Paste the embed code from Google Maps.",
    },
    { key: "landmarks", label: "Landmarks and connections", kind: "lines", max: 160 },
    { key: "address", label: "Complete address", kind: "area", ...team, max: 400 },
    t("building", "Building", team),
    ref("location", "Location", "location", team),
    ref("area", "Area", "area", team),
    ref("city", "City", "city", team),
    t("district", "District", team),
    t("state", "State", team),
    t("postcode", "Postal code", { ...team, max: 12 }),
    t("country", "Country", team),
    n("lat", "Latitude", { min: -90, max: 90, ...team }),
    n("lng", "Longitude", { min: -180, max: 180, ...team }),
    { key: "onMap", label: "List under Locations with a map", kind: "bool" },
  ]),
  ...group("Amenities", [
    {
      key: "amenities",
      label: "Amenities",
      kind: "refs",
      from: "master:amenity",
      help: "Only what you tick is published.",
    },
  ]),
  ...group("Media", [
    {
      key: "video",
      label: "Property video",
      kind: "embed",
      providers: ["youtube"],
      ...team,
      help: "Kept for the team to share. The current design has no place for video.",
    },
    {
      key: "tour",
      label: "Virtual or 360° tour",
      kind: "embed",
      providers: ["tour", "youtube"],
      ...team,
    },
  ]),
  ...group("SEO", [
    t("seoTitle", "Search title", {
      max: 120,
      ideal: [30, 60],
      help: "Empty uses the pattern from SEO settings.",
    }),
    {
      key: "seoDescription",
      label: "Search description",
      kind: "area",
      max: 320,
      ideal: [70, 160],
      help: "Empty uses the short description.",
    },
    { key: "canonical", label: "Canonical address", kind: "url" },
    t("ogTitle", "Title when shared", { max: 120 }),
    { key: "ogDescription", label: "Description when shared", kind: "area", max: 320 },
    { key: "index", label: "Let search engines list it", kind: "bool" },
    { key: "sitemap", label: "Include in the sitemap", kind: "bool" },
    t("keyword", "Target phrase", { ...team, help: "A planning note. Not published." }),
  ]),
];

/** The parts of a property an SEO manager may change without other property rights. */
export const PROPERTY_SEO_KEYS = PROPERTY_FIELDS.filter((f) => f.group === "SEO")
  .map((f) => f.key)
  .concat("slug");

export const ARTICLE_FIELDS: Field[] = [
  t("title", "Title", { ...req, max: 160 }),
  t("cardTitle", "Short title on the card", { max: 100, help: "Empty uses the title." }),
  t("eyebrow", "Topic", { ...req, max: 60 }),
  { key: "subtitle", label: "Introduction", kind: "area", max: 500 },
  {
    key: "sections",
    label: "Parts",
    kind: "items",
    title: "heading",
    max: 30,
    required: true,
    fields: [
      t("heading", "Heading", { ...req, max: 200 }),
      { key: "body", label: "Text", kind: "area", max: 6000 },
      { key: "bullets", label: "Bullet points", kind: "lines" },
      { key: "note", label: "Small note", kind: "area", max: 1000 },
    ],
  },
  {
    key: "table",
    label: "Comparison table",
    kind: "table",
    help: "The first row holds the column names. Leave empty for no table.",
  },
  { key: "closing", label: "Ending", kind: "area", max: 3000 },
];

export type PropertyData = {
  name: string;
  subtitle: string;
  slug: string;
  reference: string;
  category: string | null;
  type: string | null;
  deal: string;
  use: string;
  tagline: string;
  summary: string;
  highlights: string[];
  project: string;
  builder: string | null;
  developer: string | null;
  tags: string[];
  notes: string;
  onRequest: boolean;
  priceText: string;
  price: number | null;
  priceMin: number | null;
  priceMax: number | null;
  rate: number | null;
  currency: string;
  negotiable: boolean;
  booking: number | null;
  maintenance: number | null;
  priceNotes: string;
  construction: string | null;
  configuration: string | null;
  bhk: string | null;
  bedrooms: number | null;
  bathrooms: number | null;
  balconies: number | null;
  unit: string;
  carpet: number | null;
  builtUp: number | null;
  superBuiltUp: number | null;
  plotMin: number | null;
  plotMax: number | null;
  floor: number | null;
  floors: number | null;
  furnishing: string | null;
  facing: string;
  parking: string;
  possession: string | null;
  age: string;
  ownership: string;
  rera: string;
  reraChecked: boolean;
  facts: { id: string; on: boolean; label: string; value: string }[];
  place: string;
  mapQuery: string;
  mapUrl: string;
  mapEmbed: string;
  landmarks: string[];
  address: string;
  building: string;
  location: string | null;
  area: string | null;
  city: string | null;
  district: string;
  state: string;
  postcode: string;
  country: string;
  lat: number | null;
  lng: number | null;
  onMap: boolean;
  amenities: string[];
  video: string;
  tour: string;
  seoTitle: string;
  seoDescription: string;
  canonical: string;
  ogTitle: string;
  ogDescription: string;
  index: boolean;
  sitemap: boolean;
  keyword: string;
};
export type ArticleData = {
  title: string;
  cardTitle: string;
  eyebrow: string;
  subtitle: string;
  sections: {
    id: string;
    on: boolean;
    heading: string;
    body: string;
    bullets: string[];
    note: string;
  }[];
  table: string[][];
  closing: string;
};

/** Fields that point at a managed list, used to protect list entries that are in use. */
export function masterRefs(data: Values): string[] {
  return PROPERTY_FIELDS.flatMap((f) => {
    if (!f.from?.startsWith("master:")) return [];
    const v = data[f.key];
    return Array.isArray(v) ? (v as string[]) : typeof v === "string" && v ? [v] : [];
  });
}

const SYMBOL: Record<string, string> = { INR: "₹", USD: "$", AED: "AED " };

/** 4500000 becomes ₹45 L, 12500000 becomes ₹1.25 Cr. */
export function money(value: number, currency = "INR"): string {
  const s = SYMBOL[currency] ?? "₹";
  const round = (v: number) => String(Math.round(v * 100) / 100);
  if (currency === "INR" && value >= 1e7) return `${s}${round(value / 1e7)} Cr`;
  if (currency === "INR" && value >= 1e5) return `${s}${round(value / 1e5)} L`;
  return s + value.toLocaleString(currency === "INR" ? "en-IN" : "en-US");
}

export function priceLabel(d: PropertyData): string {
  if (d.priceText) return d.priceText;
  if (d.onRequest) return "On request";
  const m = (v: number) => money(v, d.currency);
  if (d.price) return m(d.price);
  if (d.priceMin && d.priceMax) return `${m(d.priceMin)} – ${m(d.priceMax)}`;
  if (d.priceMin) return `From ${m(d.priceMin)}`;
  if (d.priceMax) return `Up to ${m(d.priceMax)}`;
  if (d.rate) return `${m(d.rate)} per sq.ft`;
  return "On request";
}

/** Builds the facts from the fields that were filled in. Nothing is assumed. */
export function autoFacts(
  d: PropertyData,
  name: (id: string | null) => string,
): { label: string; value: string }[] {
  const size = (v: number | null) => (v ? `${v.toLocaleString("en-IN")} ${d.unit || "sq.ft"}` : "");
  const plot =
    d.plotMin && d.plotMax
      ? `${d.plotMin.toLocaleString("en-IN")} – ${size(d.plotMax)}`
      : size(d.plotMin ?? d.plotMax);
  const list: [string, string | number | null][] = [
    ["Location", d.place],
    ["Type", name(d.type)],
    ["Configuration", [name(d.bhk), name(d.configuration)].filter(Boolean).join(", ")],
    ["Plot sizes", plot],
    ["Carpet area", size(d.carpet)],
    ["Built-up area", size(d.builtUp)],
    ["Super built-up area", size(d.superBuiltUp)],
    ["Bedrooms", d.bedrooms],
    ["Bathrooms", d.bathrooms],
    ["Balconies", d.balconies],
    ["Floor", d.floor === null ? "" : d.floors ? `${d.floor} of ${d.floors}` : d.floor],
    ["Total floors", d.floor === null ? d.floors : ""],
    ["Furnishing", name(d.furnishing)],
    ["Facing", d.facing],
    ["Parking", d.parking],
    [
      "Possession",
      d.possession
        ? new Date(d.possession).toLocaleDateString("en-IN", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })
        : "",
    ],
    ["Property age", d.age],
    ["Ownership", d.ownership],
    ["Status", name(d.construction)],
  ];
  return list
    .filter(([, v]) => v !== "" && v !== null)
    .map(([label, value]) => ({ label, value: String(value) }));
}

/** What the public components receive. */
export type SiteProject = Omit<Project, "category" | "status"> & {
  slug: string;
  category: string;
  status: string;
  featured: boolean;
  onMap: boolean;
  mapUrl: string;
  mapEmbed: string;
};

export function toProject(
  id: string,
  d: PropertyData,
  name: (id: string | null) => string,
  more: { featured: boolean; availability: string; cover: Photo; extras: Photo[] },
): SiteProject {
  const facts = d.facts.filter((f) => f.on).map(({ label, value }) => ({ label, value }));
  const shown = facts.length ? facts : autoFacts(d, name);
  if (d.rera && d.reraChecked) shown.push({ label: "RERA", value: d.rera });
  if (more.availability !== "Available")
    shown.push({ label: "Availability", value: more.availability });
  return {
    id,
    slug: d.slug,
    name: d.name,
    ...(d.subtitle ? { subtitle: d.subtitle } : {}),
    place: d.place,
    mapQuery: d.mapQuery,
    mapUrl: d.mapUrl,
    mapEmbed: d.mapEmbed,
    category: d.category ?? "",
    type: name(d.type),
    status: name(d.construction),
    tagline: d.tagline,
    summary: d.summary,
    price: priceLabel(d),
    facts: shown,
    amenities: d.amenities.map(name).filter(Boolean),
    landmarks: d.landmarks,
    featured: more.featured,
    onMap: d.onMap,
    cover: more.cover,
    extras: more.extras,
  };
}

export function toArticle(id: string, d: ArticleData): BlogPost & { cardTitle: string } {
  const [headers, ...rows] = d.table;
  return {
    id,
    eyebrow: d.eyebrow,
    title: d.title,
    cardTitle: d.cardTitle || d.title,
    subtitle: d.subtitle,
    excerpt: "",
    sections: d.sections
      .filter((s) => s.on)
      .map((s) => ({
        heading: s.heading,
        body: s.body,
        ...(s.bullets.length ? { bullets: s.bullets } : {}),
        ...(s.note ? { note: s.note } : {}),
      })),
    ...(headers && rows.length ? { comparison: { headers, rows } } : {}),
    closing: d.closing,
  };
}

export const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
export const validSlug = (s: string) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length <= 80;

const text = {
  deal: "Sale",
  use: "",
  project: "",
  notes: "",
  tagline: "",
  reference: "",
  district: "",
  building: "",
  address: "",
};

/** The launch projects as property records. `item` returns the id of a list entry, by name. */
export function builtInProperties(
  item: (kind: MasterKind, name: string) => string,
): { id: string; data: PropertyData }[] {
  return projects.map((p) => ({
    id: p.id,
    data: {
      ...text,
      name: p.name,
      subtitle: p.subtitle ?? "",
      slug: p.id,
      category: p.category,
      type: item("type", p.type),
      tagline: p.tagline,
      summary: p.summary,
      highlights: [],
      builder: null,
      developer: null,
      tags: [],
      onRequest: p.price === "On request",
      priceText: p.price === "On request" ? "" : p.price,
      price: null,
      priceMin: null,
      priceMax: null,
      rate: null,
      currency: "INR",
      negotiable: false,
      booking: null,
      maintenance: null,
      priceNotes: "",
      construction: item("construction", p.status),
      configuration: null,
      bhk: null,
      bedrooms: null,
      bathrooms: null,
      balconies: null,
      unit: "",
      carpet: null,
      builtUp: null,
      superBuiltUp: null,
      plotMin: null,
      plotMax: null,
      floor: null,
      floors: null,
      furnishing: null,
      facing: "",
      parking: "",
      possession: null,
      age: "",
      ownership: "",
      rera: "",
      reraChecked: false,
      facts: p.facts.map((f, i) => ({ id: String(i), on: true, ...f })),
      place: p.place,
      mapQuery: p.mapQuery,
      mapUrl: "",
      mapEmbed: "",
      landmarks: p.landmarks,
      location: null,
      area: null,
      city: null,
      state: "Maharashtra",
      postcode: "",
      country: "India",
      lat: null,
      lng: null,
      onMap: true,
      amenities: p.amenities.map((a) => item("amenity", a)),
      video: "",
      tour: "",
      seoTitle: "",
      seoDescription: "",
      canonical: "",
      ogTitle: "",
      ogDescription: "",
      index: true,
      sitemap: true,
      keyword: "",
    },
  }));
}

export function builtInArticles(titles: readonly string[]): { id: string; data: ArticleData }[] {
  return blogs.map((b, i) => ({
    id: b.id,
    data: {
      title: b.title,
      cardTitle: titles[i] ?? "",
      eyebrow: b.eyebrow,
      subtitle: b.subtitle,
      sections: b.sections.map((s, j) => ({
        id: String(j),
        on: true,
        heading: s.heading,
        body: s.body,
        bullets: [...(s.bullets ?? [])],
        note: s.note ?? "",
      })),
      table: b.comparison ? [b.comparison.headers, ...b.comparison.rows] : [],
      closing: b.closing,
    },
  }));
}
