import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Footer } from "@/components/site/Footer";
import { Gallery } from "@/components/site/Gallery";
import { Header } from "@/components/site/Header";
import { Blogs } from "@/components/site/Blogs";
import { About, Hero, Trust } from "@/components/site/Intro";
import { Faq, Journey, Locations, Reviews, Why } from "@/components/site/More";
import { Categories, ProjectDialog, Projects } from "@/components/site/Projects";
import { Visit } from "@/components/site/Visit";
import { ScrollReveals } from "@/components/site/ui";
import { company, projects } from "@/lib/content";
import { SiteImagesContext } from "@/lib/media/site-images";
import { getSiteImages } from "@/lib/media/site-images.functions";
import { useThemePreviewMode } from "@/features/theme-studio/preview-runtime";

const title = "Adhira Realtors | Residential, Farmhouse and Bungalow Plots in Pune";
const description =
  "Adhira Realtors Pvt. Ltd., Pune. Explore Vanbhoomi, Urawade, Vedpuram, Warak, Nanegaon and Nive Phase 1 farmhouse and residential plots, and book a site visit.";

const structuredData = {
  "@context": "https://schema.org",
  "@type": "RealEstateAgent",
  name: company.legalName,
  foundingDate: "2022-12-15",
  telephone: company.phoneE164,
  email: company.email,
  areaServed: ["Pune", "Mulshi"],
  address: {
    "@type": "PostalAddress",
    streetAddress: "4th Floor, Deccan Rendezvous Business Hub, Above Rajwadi Hotel, Shirole Lane, Apte Rd, Shivajinagar",
    addressLocality: "Pune",
    addressRegion: "Maharashtra",
    postalCode: "411004",
    addressCountry: "IN",
  },
  sameAs: company.social.map((s) => s.href),
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: company.name },
      { property: "og:locale", content: "en_IN" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(structuredData) }],
  }),
  loader: () => getSiteImages(),
  component: Index,
});

function Index() {
  const siteImages = Route.useLoaderData();
  const isThemePreview = useThemePreviewMode();
  const [openId, setOpenId] = useState<string | null>(null);
  const [interest, setInterest] = useState("");
  const openProject = projects.find((p) => p.id === openId) ?? null;

  const book = (name: string) => {
    setInterest(name);
    setOpenId(null);
    // wait for the dialog to release the page scroll before moving to the form
    window.setTimeout(() => document.getElementById("visit")?.scrollIntoView(), 250);
  };

  return (
    <SiteImagesContext.Provider value={siteImages}>
      <Header />
      <ScrollReveals />
      <main id="main">
        <Hero />
        <Trust />
        <About />
        <Projects onOpen={setOpenId} />
        <Categories onOpen={setOpenId} />
        <Why />
        <Gallery />
        <Journey />
        <Reviews />
        <Blogs />
        <Locations />
        <Faq />
        <Visit project={interest} onProjectChange={setInterest} />
      </main>
      <Footer hideThemeSwitcher={isThemePreview} />
      <ProjectDialog project={openProject} onClose={() => setOpenId(null)} onBook={book} />
    </SiteImagesContext.Provider>
  );
}
