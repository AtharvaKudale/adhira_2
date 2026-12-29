import { AdminError, adminMode } from "@/lib/media/config.server";
import type { Photo } from "@/lib/content";
import type { MediaAsset, Placement, PublishedImages, PublishedPhoto } from "@/lib/media/types";
import { currentActor } from "./auth.server";
import {
  toArticle,
  toProject,
  type ArticleData,
  type PropertyData,
  type SiteProject,
} from "./catalog";
import { db, type Db } from "./db.server";
import { DEFAULTS, DOC_KEYS, DOCS, e164, type DocKey, type Docs } from "./documents";
import { publicValues, type Values } from "./fields";
import { readState } from "./media-store.server";
import { isKind, load, runDue, slotsOf, type Kind } from "./publish.server";
import { BUILT_IN, fill, type Head, type SiteData } from "./site";
import { slotFor } from "./slots";

type PropertyRow = { id: string; live: PropertyData; availability: string; featured: boolean };
export type Item = { id: string; kind: string; name: string; active: boolean; filter: boolean };

type Source = {
  docs: Docs;
  properties: PropertyRow[];
  articles: { id: string; live: ArticleData }[];
  items: Item[];
  images: PublishedImages;
};

let last: Source | null = null;

const PUBLIC =
  "status = 'published' and visible and live is not null and (unpublish_at is null or unpublish_at > now())";

async function read(on: Db): Promise<Source> {
  await runDue(on);
  // One question, so a page never mixes content from before and after a publication.
  const [r] = await on.query<{
    docs: { id: DocKey; live: Values }[];
    properties: PropertyRow[] | null;
    articles: Source["articles"] | null;
    items: Item[];
    images: PublishedImages | null;
  }>(`select
    (select json_agg(json_build_object('id', id, 'live', live)) from adhira.documents) as docs,
    (select json_agg(json_build_object('id', id, 'live', live, 'availability', availability,
        'featured', featured and (featured_from is null or featured_from <= now()) and (featured_until is null or featured_until > now()))
        order by position, created_at, id) from adhira.properties where ${PUBLIC}) as properties,
    (select json_agg(json_build_object('id', id, 'live', live) order by position, created_at, id) from adhira.articles
        where status = 'published' and live is not null and (unpublish_at is null or unpublish_at > now())) as articles,
    (select json_agg(json_build_object('id', id, 'kind', kind, 'name', name, 'active', active and archived_at is null, 'filter', filter) order by position, name)
        from adhira.master_items where deleted_at is null) as items,
    (select value from adhira.media_state where key = 'published') as images`);
  if (!r) throw new Error("no content");
  const docs = { ...DEFAULTS } as Record<DocKey, unknown>;
  for (const d of r.docs) if (d.id in docs) docs[d.id] = { ...DEFAULTS[d.id], ...d.live };
  return {
    docs: docs as Docs,
    properties: r.properties ?? [],
    articles: r.articles ?? [],
    items: r.items,
    images: r.images ?? {},
  };
}

/** Content for a request. `null` means the address names a property visitors may not see. */
export async function loadSite(
  request: Request,
  want: { project?: string | undefined; preview?: string | undefined },
): Promise<SiteData | null> {
  const origin = new URL(request.url).origin;
  if (adminMode() === "disabled") return open(BUILT_IN, want.project);
  let source: Source;
  let preview = false;
  try {
    const on = await db();
    source = last = await read(on);
    if (want.preview) {
      source = await withDraft(on, request, source, want.preview);
      preview = true;
    }
  } catch (error) {
    // Not signed in, or not allowed: answered like any address that does not exist.
    if (error instanceof AdminError && want.preview) return null;
    console.error(
      "Website content could not be read.",
      error instanceof Error ? error.message : "",
    );
    // Without a database we can't tell which launch projects are still public, so none are shown.
    if (!last) return { ...BUILT_IN, projects: [], blogs: [] };
    source = last;
  }
  return build(source, origin, want.project, preview);
}

const open = (site: SiteData, slug?: string): SiteData | null => {
  if (!slug) return site;
  const p = site.projects.find((x) => x.slug === slug);
  return p ? { ...site, open: p.id } : null;
};

/** Shows one draft in place on the real page. Signed-in staff who may see it only. */
async function withDraft(
  on: Db,
  request: Request,
  source: Source,
  target: string,
): Promise<Source> {
  const [kind = "", ...rest] = target.split(":");
  const id = rest.join(":");
  const actor = await currentActor(on, request);
  if (!actor || !isKind(kind)) throw new AdminError("Sign in to see this preview.", 401);
  actor.need(kind === "documents" ? `${DOCS[id as DocKey]?.perm ?? "none"}.view` : `${kind}.view`);
  const entry = await load(on, kind as Kind, id);
  const slots = slotsOf(kind as Kind, id, entry.draft);
  const { draft } = await readState(on);
  const ids = [...new Set(slots.flatMap((s) => draft[s]?.map((p) => p.mediaId) ?? []))];
  const assets = new Map(
    (
      await on.query<{ data: MediaAsset }>(
        "select data from adhira.media_assets where id = any($1::uuid[])",
        [ids],
      )
    ).map((r) => [r.data.id, r.data]),
  );
  const images = { ...source.images };
  for (const s of slots) {
    const items = draft[s];
    if (items) images[s] = items.flatMap((p) => draftPhoto(assets.get(p.mediaId), p));
    else delete images[s];
  }
  if (kind === "documents")
    return { ...source, images, docs: { ...source.docs, [id]: entry.draft } };
  if (kind === "articles") {
    const live = entry.draft as unknown as ArticleData;
    const has = source.articles.some((a) => a.id === id);
    return {
      ...source,
      images,
      articles: has
        ? source.articles.map((a) => (a.id === id ? { id, live } : a))
        : [...source.articles, { id, live }],
    };
  }
  const row: PropertyRow = {
    id,
    live: entry.draft as unknown as PropertyData,
    availability: String(entry["availability"]),
    featured: Boolean(entry["featured"]),
  };
  const has = source.properties.some((p) => p.id === id);
  return {
    ...source,
    images,
    properties: has
      ? source.properties.map((p) => (p.id === id ? row : p))
      : [...source.properties, row],
  };
}

function draftPhoto(a: MediaAsset | undefined, item: Placement): PublishedPhoto[] {
  if (!a) return [];
  const url = (w: number | string) => `/api/admin/file/${a.id}/${w}`;
  return [
    {
      ...item,
      src: url("full"),
      srcSet:
        a.variants.length > 1
          ? a.variants.map((v) => `${url(v.width)} ${v.width}w`).join(", ")
          : "",
      width: a.width ?? 0,
      height: a.height ?? 0,
    },
  ];
}

const NO_PHOTO: Photo = {
  src: "",
  srcSet: "",
  width: 16,
  height: 10,
  alt: "",
  caption: "",
  sitePhoto: true,
};

function build(
  s: Source,
  origin: string,
  slug: string | undefined,
  preview: boolean,
): SiteData | null {
  const names = new Map(s.items.map((i) => [i.id, i.name]));
  const name = (id: string | null) => (id ? (names.get(id) ?? "") : "");
  const photo = (slot: string) => s.images[slot]?.[0] ?? slotFor(slot)?.builtIn[0];
  const list: SiteProject[] = s.properties.map((p) =>
    toProject(p.id, { ...p.live }, name, {
      featured: p.featured,
      availability: p.availability,
      cover: photo(`project.${p.id}.cover`) ?? NO_PHOTO,
      extras:
        s.images[`project.${p.id}.extras`] ?? slotFor(`project.${p.id}.extras`)?.builtIn ?? [],
    }),
  );
  const docs = Object.fromEntries(
    DOC_KEYS.map((k) => [k, publicValues(DOCS[k].fields, s.docs[k] as Values)]),
  ) as unknown as Docs;
  docs.layout = s.docs.layout;
  // Links to a section that is switched off would do nothing.
  const off = new Set(
    docs.layout.sections.filter((x) => !x.on).map((x) => `#${DOCS[x.id].anchor ?? ""}`),
  );
  const works = (l: { href: string }) => !off.has(l.href);
  docs.header = { ...docs.header, links: docs.header.links.filter(works) };
  docs.footer = { ...docs.footer, links: docs.footer.links.filter(works) };
  const now = Date.now();
  docs.hero = {
    ...docs.hero,
    slides: docs.hero.slides.filter(
      (x) =>
        (!x.from || Date.parse(x.from) <= now) &&
        (!x.until || Date.parse(x.until) > now) &&
        photo(`hero.${x.id}`),
    ),
  };
  docs.gallery = {
    ...docs.gallery,
    photos: docs.gallery.photos.filter((x) => photo(`gallery.${x.id}`)),
  };

  const open = slug ? s.properties.find((p) => p.live.slug === slug) : undefined;
  if (slug && !open) return null;

  // Visitors only receive images of places that are really on the page.
  const allowed = new Set(["logo", "about"]);
  for (const x of docs.hero.slides) allowed.add(`hero.${x.id}`);
  for (const x of docs.gallery.photos) allowed.add(`gallery.${x.id}`);
  for (const i of s.items) if (i.kind === "category") allowed.add(`category.${i.id}`);
  for (const p of list) allowed.add(`project.${p.id}.cover`).add(`project.${p.id}.extras`);

  return {
    docs,
    projects: list,
    domains: s.items
      .filter((i) => i.kind === "category" && i.active && photo(`category.${i.id}`))
      .map(({ id, name }) => ({ id, name })),
    filters: s.items
      .filter((i) => i.kind === "construction" && i.active && i.filter)
      .map((i) => i.name),
    blogs: s.articles.map((a) => toArticle(a.id, a.live)),
    images: Object.fromEntries(Object.entries(s.images).filter(([k]) => allowed.has(k))),
    open: open?.id ?? null,
    head: head(
      s,
      origin,
      open,
      list.find((p) => p.id === open?.id),
      preview,
    ),
    preview,
  };
}

const absolute = (url: string, base: string) => (url ? new URL(url, base).href : "");
export const baseOf = (docs: Docs, origin: string) =>
  (docs["seo.site"].baseUrl || origin).replace(/\/+$/, "");
export const propertyPath = (slug: string) => `/?project=${encodeURIComponent(slug)}`;

function head(
  s: Source,
  origin: string,
  open: PropertyRow | undefined,
  project: SiteProject | undefined,
  preview: boolean,
): Head {
  const site = s.docs["seo.site"];
  const page = s.docs["seo.home"];
  const { business: b } = s.docs;
  const base = baseOf(s.docs, origin);
  const image = (slot: string) => s.images[slot]?.[0]?.src ?? "";
  const shared = image("seo.site");
  const robots = (index: boolean, follow: boolean) =>
    preview || !site.index || !index
      ? `noindex, ${follow && !preview ? "follow" : "nofollow"}`
      : follow
        ? ""
        : "index, nofollow";
  const common = {
    siteName: site.siteName,
    google: site.google,
    bing: site.bing,
    icon: image("favicon"),
  };
  if (open && project) {
    const d = open.live;
    const title =
      d.seoTitle || fill(site.propertyTitle, { name: d.name, place: d.place, site: site.siteName });
    const description = d.seoDescription || d.tagline || site.defaultDescription;
    const url = base + propertyPath(d.slug);
    const picture = image(`project.${open.id}.social`) || project.cover.src || shared;
    return {
      ...common,
      title,
      description,
      ogTitle: d.ogTitle || title,
      ogDescription: d.ogDescription || description,
      image: absolute(picture, base),
      canonical: d.canonical || url,
      robots: robots(d.index, true),
      structured: [
        {
          "@context": "https://schema.org",
          "@type": "RealEstateListing",
          name: d.name,
          description,
          url,
          ...(picture ? { image: absolute(picture, base) } : {}),
          about: {
            "@type": "Place",
            name: d.name,
            address: {
              "@type": "PostalAddress",
              addressLocality: d.place,
              addressRegion: d.state || "Maharashtra",
              addressCountry: "IN",
            },
          },
          ...(d.price
            ? { offers: { "@type": "Offer", price: d.price, priceCurrency: d.currency || "INR" } }
            : {}),
        },
      ],
    };
  }
  const days = b.workingDays;
  return {
    ...common,
    title: page.title,
    description: page.description || site.defaultDescription,
    ogTitle: page.ogTitle || page.title,
    ogDescription: page.ogDescription || page.description,
    image: absolute(image("seo.home") || shared, base),
    canonical: page.canonical || (site.baseUrl ? `${base}/` : ""),
    robots: robots(page.index, page.follow),
    structured: page.structured
      ? [
          {
            "@context": "https://schema.org",
            "@type": "RealEstateAgent",
            name: b.legalName,
            ...(b.description ? { description: b.description } : {}),
            ...(site.founded ? { foundingDate: site.founded } : {}),
            telephone: e164(b.phone),
            email: b.email,
            areaServed: site.areas,
            address: {
              "@type": "PostalAddress",
              streetAddress: b.addressLines.join(" ").replace(/,\s*$/, ""),
              addressLocality: b.city,
              addressRegion: b.state,
              postalCode: b.postcode,
              addressCountry: b.country,
            },
            ...(days.length && b.openTime && b.closeTime
              ? {
                  openingHoursSpecification: {
                    "@type": "OpeningHoursSpecification",
                    dayOfWeek: days,
                    opens: b.openTime,
                    closes: b.closeTime,
                  },
                }
              : {}),
            sameAs: [
              ...b.social.filter((x) => x.on).map((x) => x.href),
              ...(b.profileUrl ? [b.profileUrl] : []),
            ],
          },
        ]
      : [],
  };
}

const xml = (v: string) => v.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

export async function sitemap(request: Request): Promise<string> {
  const origin = new URL(request.url).origin;
  const urls: { loc: string; at?: string; often: string; priority: string }[] = [];
  if (adminMode() === "disabled")
    urls.push({ loc: `${origin}/`, often: "monthly", priority: "1.0" });
  else {
    const on = await db();
    const s = await read(on);
    const base = baseOf(s.docs, origin);
    if (s.docs["seo.site"].index) {
      const home = s.docs["seo.home"];
      if (home.index && home.sitemap && !home.canonical)
        urls.push({ loc: `${base}/`, often: "monthly", priority: "1.0" });
      const dates = new Map(
        (
          await on.query<{ id: string; at: string }>(
            "select id, to_char(published_at, 'YYYY-MM-DD') as at from adhira.properties",
          )
        ).map((r) => [r.id, r.at]),
      );
      for (const p of s.properties)
        if (p.live.index && p.live.sitemap && !p.live.canonical)
          urls.push({
            loc: base + propertyPath(p.live.slug),
            at: dates.get(p.id) ?? "",
            often: "weekly",
            priority: "0.8",
          });
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${xml(u.loc)}</loc>${u.at ? `<lastmod>${u.at}</lastmod>` : ""}<changefreq>${u.often}</changefreq><priority>${u.priority}</priority></url>`).join("\n")}
</urlset>`;
}

export async function robots(request: Request): Promise<string> {
  const origin = new URL(request.url).origin;
  let base = origin;
  let index = true;
  let extra: string[] = [];
  if (adminMode() !== "disabled")
    try {
      const { docs } = await read(await db());
      base = baseOf(docs, origin);
      index = docs["seo.site"].index;
      extra = docs["seo.site"].robotsExtra;
    } catch {
      // Keep the open default: blocking everything by accident would be worse.
    }
  // Pages stay crawlable even when hidden, because search engines must read "noindex" to obey it.
  return (
    [
      "User-agent: *",
      "Allow: /",
      "Disallow: /admin",
      "Disallow: /api/",
      ...extra.map((p) => `Disallow: ${p}`),
      "",
      ...(index ? [`Sitemap: ${base}/sitemap.xml`] : []),
    ].join("\n") + "\n"
  );
}
