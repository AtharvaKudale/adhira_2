import { Fragment, useEffect, useState, type ReactNode } from "react";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Footer } from "@/components/site/Footer";
import { Gallery } from "@/components/site/Gallery";
import { Header } from "@/components/site/Header";
import { Blogs } from "@/components/site/Blogs";
import { About, Hero, Trust } from "@/components/site/Intro";
import { Faq, Journey, Locations, Reviews, Why } from "@/components/site/More";
import { Categories, ProjectDialog, Projects } from "@/components/site/Projects";
import { Visit } from "@/components/site/Visit";
import { ScrollReveals } from "@/components/site/ui";
import type { SectionKey } from "@/lib/cms/documents";
import { SiteContext, type Head } from "@/lib/cms/site";
import { getSite } from "@/lib/cms/site.functions";
import { useThemePreviewMode } from "@/features/theme-studio/preview-runtime";

const meta = (h: Head) => [
  { title: h.title },
  { name: "description", content: h.description },
  { property: "og:title", content: h.ogTitle },
  { property: "og:description", content: h.ogDescription },
  { property: "og:type", content: "website" },
  { property: "og:site_name", content: h.siteName },
  { property: "og:locale", content: "en_IN" },
  { name: "twitter:card", content: "summary_large_image" },
  { name: "twitter:title", content: h.ogTitle },
  { name: "twitter:description", content: h.ogDescription },
  ...(h.image
    ? [
        { property: "og:image", content: h.image },
        { name: "twitter:image", content: h.image },
      ]
    : []),
  ...(h.canonical ? [{ property: "og:url", content: h.canonical }] : []),
  ...(h.robots ? [{ name: "robots", content: h.robots }] : []),
  ...(h.google ? [{ name: "google-site-verification", content: h.google }] : []),
  ...(h.bing ? [{ name: "msvalidate.01", content: h.bing }] : []),
];

export const Route = createFileRoute("/")({
  validateSearch: z.object({
    /** Opens one property, for shared links. */
    project: z.string().max(100).optional().catch(undefined),
    /** Shows one unpublished draft to signed-in staff. */
    preview: z.string().max(120).optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const site = await getSite({ data: deps });
    if (!site) throw notFound();
    return site;
  },
  head: ({ loaderData: site }) =>
    site
      ? {
          meta: meta(site.head),
          links: [
            ...(site.head.canonical ? [{ rel: "canonical", href: site.head.canonical }] : []),
            ...(site.head.icon ? [{ rel: "icon", href: site.head.icon }] : []),
          ],
          scripts: site.head.structured.map((data) => ({
            type: "application/ld+json",
            // A "<" in a text must not be able to close the script tag.
            children: JSON.stringify(data).replaceAll("<", "\\u003c"),
          })),
        }
      : {},
  component: Index,
});

function Index() {
  const site = Route.useLoaderData();
  const navigate = useNavigate();
  const isThemePreview = useThemePreviewMode();
  const [openId, setOpenId] = useState<string | null>(site.open);
  const [interest, setInterest] = useState("");
  const openProject = site.projects.find((p) => p.id === openId) ?? null;
  useEffect(() => setOpenId(site.open), [site.open]);

  const close = () => {
    setOpenId(null);
    // The address no longer names a property once its window is closed.
    if (site.open && !site.preview)
      void navigate({ to: "/", search: {}, replace: true, resetScroll: false });
  };

  const book = (name: string) => {
    setInterest(name);
    close();
    // wait for the dialog to release the page scroll before moving to the form
    window.setTimeout(() => document.getElementById("visit")?.scrollIntoView(), 250);
  };

  const sections: Record<SectionKey, ReactNode> = {
    hero: <Hero />,
    trust: <Trust />,
    about: <About />,
    projects: <Projects onOpen={setOpenId} />,
    domains: <Categories onOpen={setOpenId} />,
    why: <Why />,
    gallery: <Gallery />,
    journey: <Journey />,
    reviews: <Reviews />,
    blogs: <Blogs />,
    locations: <Locations />,
    faq: <Faq />,
    visit: <Visit project={interest} onProjectChange={setInterest} />,
  };

  return (
    <SiteContext.Provider value={site}>
      <Header />
      <ScrollReveals />
      <main id="main">
        {site.docs.layout.sections.map(
          ({ id, on }) => on && <Fragment key={id}>{sections[id]}</Fragment>,
        )}
      </main>
      <Footer hideThemeSwitcher={isThemePreview} />
      <ProjectDialog project={openProject} onClose={close} onBook={book} />
    </SiteContext.Provider>
  );
}
