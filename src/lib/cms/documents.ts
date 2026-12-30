import {
  aboutContent,
  company,
  faqs,
  heroSlides,
  journey,
  leadership,
  navLinks,
  reasons,
  reviews,
  siteCopy,
  trustFacts,
} from "@/lib/content";
import { WHATSAPP_NUMBER } from "@/lib/enquiry";
import { galleryPhotos } from "@/lib/media/slots";
import type { Field } from "./fields";

/*
 * Every editable part of the public site outside of properties and articles.
 * `DEFAULTS` is the content the site launched with. It is copied into the database the first time
 * the panel starts, and is what visitors see if the database can't be reached.
 */

type Entry<T> = T & { id: string; on: boolean };
const entries = <T extends object>(list: readonly T[]): Entry<T>[] =>
  list.map((x, i) => ({ id: String(i), on: true, ...x }));

export const SECTION_NAMES = {
  hero: "Hero",
  trust: "Company facts",
  about: "About and leadership",
  projects: "Projects",
  domains: "Domains",
  why: "Why Adhira",
  gallery: "Gallery",
  journey: "Buying journey",
  reviews: "Reviews",
  blogs: "Blogs and guides",
  locations: "Locations",
  faq: "Questions",
  visit: "Site visit form",
} as const;
export type SectionKey = keyof typeof SECTION_NAMES;

export const DEFAULTS = {
  business: {
    name: company.name as string,
    legalName: company.legalName as string,
    tagline: "",
    description: "",
    phone: company.phoneDisplay as string,
    whatsapp: `+${WHATSAPP_NUMBER}`,
    email: company.email as string,
    phone2: "",
    salesPhone: "",
    salesEmail: "",
    supportEmail: "",
    hours: company.hours as string,
    openTime: "",
    closeTime: "",
    workingDays: [] as string[],
    holidays: [] as { id: string; on: boolean; date: string | null; note: string }[],
    addressLines: [...company.addressLines] as string[],
    city: "Pune",
    district: "Pune",
    state: "Maharashtra",
    postcode: "411004",
    country: "IN",
    mapQuery: company.mapQuery as string,
    mapUrl: "",
    mapEmbed: "",
    profileUrl: "",
    branches: [] as {
      id: string;
      on: boolean;
      name: string;
      address: string;
      phone: string;
      email: string;
      hours: string;
    }[],
    social: entries<{ label: string; href: string }>(company.social),
    rera: "",
    gst: "",
  },
  header: {
    links: entries<{ label: string; href: string }>(navLinks),
    ctaLabel: "Book a Site Visit",
    ctaHref: "#visit",
    logoAlt: "Adhira Realtors Private Limited",
    skipLabel: "Skip to content",
  },
  hero: {
    eyebrow: "Pune · Mulshi · Since 2022",
    line1: "Turning land",
    line2: "into",
    emphasis: "legacies.",
    text: siteCopy.opening as string,
    primaryLabel: "Explore Projects",
    primaryHref: "#projects",
    secondaryLabel: "Book a Site Visit",
    secondaryHref: "#visit",
    slides: heroSlides.map((_, i) => ({
      id: String(i),
      on: true,
      name: `Slide ${i + 1}`,
      from: null as string | null,
      until: null as string | null,
    })),
    autoplay: true,
    seconds: 6 as number | null,
    photoNote: "Representative image",
  },
  trust: { facts: entries<{ value: string; label: string }>(trustFacts) },
  about: {
    eyebrow: aboutContent.eyebrow as string,
    heading: siteCopy.aboutHeading as string,
    emphasis: siteCopy.aboutEmphasis as string,
    intro: siteCopy.aboutIntro as string,
    badgeLabel: "Established",
    badgeValue: "15 December 2022",
    moreLabel: "Read more about Adhira",
    origin: aboutContent.origin as string,
    paragraphs: [...aboutContent.paragraphs] as string[],
    belief: aboutContent.belief as string,
    visionTitle: "Our Vision",
    vision: aboutContent.vision as string,
    missionTitle: "Our Mission",
    mission: aboutContent.mission as string,
    teamEyebrow: "Our Leadership",
    teamHeading: siteCopy.leadershipHeading as string,
    team: entries<{ name: string; role: string }>(leadership),
  },
  projects: {
    eyebrow: "Featured projects",
    heading: siteCopy.projectsHeading as string,
    emphasis: siteCopy.projectsEmphasis as string,
    allLabel: "All",
    buttonLabel: "Explore Project",
    limit: null as number | null,
    amenitiesLabel: "Amenities",
    priceLabel: "Price",
    bookLabel: "Book a Site Visit",
    directionsLabel: "Get Directions",
    fullSizeNote: "opens at full size",
  },
  domains: {
    eyebrow: "Our Domains",
    heading: siteCopy.domainsHeading as string,
    enquireLabel: "Enquire about {domain} plots",
    note: "Photographs in this section are representative.",
  },
  why: {
    eyebrow: "Why Adhira",
    heading: siteCopy.whyHeading as string,
    reasons: entries<{ title: string; text: string }>(reasons),
  },
  gallery: {
    eyebrow: "Gallery",
    heading: "Open skies, green ground.",
    note: siteCopy.galleryNote as string,
    photos: galleryPhotos.map((_, i) => ({ id: String(i), on: true, name: `Photo ${i + 1}` })),
  },
  journey: {
    eyebrow: "The buying journey",
    heading: siteCopy.journeyHeading as string,
    steps: entries<{ title: string; text: string }>(journey),
  },
  reviews: {
    eyebrow: "In their words",
    title: "Read Reviews,",
    titleBold: "Buy With Confidence.",
    rating: "",
    heading: "What Our Customers Are Saying",
    items: entries<{ name: string; quote: string; stars: number | null; when: string }>(
      reviews.map((r) => ({ ...r, stars: null, when: "" })),
    ),
  },
  blogs: {
    eyebrow: "Blogs & Buyer’s Guides",
    heading: siteCopy.guidesHeading as string,
    buttonLabel: "Read Guide",
    comparisonLabel: "Quick Comparison",
    closingLabel: "Final Thoughts",
    ctaLabel: "Book a Site Visit",
    ctaHref: "#visit",
  },
  locations: {
    eyebrow: "Locations",
    heading: siteCopy.locationsHeading as string,
    officeName: "Our office",
    officePlace: "Shivajinagar, Pune",
    directionsLabel: "Get directions to {place}",
  },
  faq: {
    eyebrow: "Questions",
    heading: "Before you visit.",
    items: entries<{ q: string; a: string }>(faqs),
  },
  visit: {
    eyebrow: "Book a site visit",
    heading: siteCopy.visitHeading as string,
    emphasis: siteCopy.visitEmphasis as string,
    intro: siteCopy.visitIntro as string,
    nameLabel: "Full name",
    phoneLabel: "Phone number",
    phonePlaceholder: "98765 43210",
    projectLabel: "Project of interest",
    undecided: "Not decided yet",
    otherInterests: ["Commercial plots", "Industrial plots"],
    dateLabel: "Preferred visit date",
    buttonLabel: "Book a Site Visit",
    noteBefore:
      "This opens a WhatsApp message with your details filled in. Tap Send in WhatsApp to send us the message.",
    noteAfter: "Your WhatsApp message is ready. Tap Send in WhatsApp to contact our team.",
    nameError: "Please enter your full name.",
    phoneError: "Please enter a valid 10-digit mobile number.",
    dateError: "Please choose today or a later date.",
    message: "Hello Adhira Realtors, I would like to book a site visit.",
  },
  footer: {
    text: siteCopy.footer as string,
    linksTitle: "Explore",
    links: entries<{ label: string; href: string }>(navLinks),
    officeTitle: "Office",
    hoursLabel: "Office hours:",
    socialTitle: "Follow",
    copyright: "© {year} {company} All rights reserved.",
    chatMessage: "Hello Adhira Realtors, I would like to know more about your projects.",
  },
  privacy: {
    title: "Privacy policy",
    paragraphs: [
      "When you press “Book a Site Visit”, your name, phone number, chosen project and preferred date are saved by {company} so that our team can respond. The same details are placed into a WhatsApp message on your own device, which is sent only when you press send in WhatsApp.",
      "The details you give us through this website, WhatsApp, phone or email are used only to respond to your enquiry and arrange your site visit.",
      "The map on this page is provided by Google Maps, and fonts are loaded from Google Fonts; both services may receive your IP address when the page loads.",
      "If you have questions about your information, email {email}.",
    ],
  },
  layout: {
    sections: (Object.keys(SECTION_NAMES) as SectionKey[]).map((id) => ({ id, on: true })),
  },
  "seo.home": {
    title: "Adhira Realtors | Residential, Farmhouse and Bungalow Plots in Pune",
    description:
      "Adhira Realtors Pvt. Ltd., Pune. Explore Vanbhoomi, Urawade, Vedpuram, Warak, Nanegaon and Nive Phase 1 farmhouse and residential plots, and book a site visit.",
    canonical: "",
    ogTitle: "",
    ogDescription: "",
    index: true,
    follow: true,
    sitemap: true,
    structured: true,
    keyword: "",
  },
  "seo.site": {
    siteName: company.name as string,
    propertyTitle: "{name}, {place} | {site}",
    defaultDescription: "",
    baseUrl: "",
    founded: "2022-12-15",
    areas: ["Pune", "Mulshi"] as string[],
    google: "",
    bing: "",
    index: true,
    robotsExtra: [] as string[],
  },
  settings: {
    saveEnquiries: true,
    showThemes: true,
    showChat: true,
    leadOwner: null as string | null,
    sessionHours: 12 as number | null,
    duplicateMinutes: 10 as number | null,
    hiddenStages: [] as string[],
  },
};

export type Docs = typeof DEFAULTS;
export type DocKey = keyof Docs;
export const DOC_KEYS = Object.keys(DEFAULTS) as DocKey[];
export const isDocKey = (v: string): v is DocKey => Object.hasOwn(DEFAULTS, v);

export type DocDef = {
  title: string;
  where: string;
  perm: string;
  /** Section shown when previewing. */
  anchor?: string;
  /** Image places edited together with this text. */
  slots?: { id: string; label: string }[];
  fields: Field[];
};

const t = (key: string, label: string, more: Partial<Field> = {}): Field => ({
  key,
  label,
  kind: "text",
  ...more,
});
const req = { required: true } as const;
const eyebrow = t("eyebrow", "Small text above the heading", { max: 80 });
const link = (key: string, label: string): Field => ({ key, label, kind: "link", required: true });

export const DOCS: Record<DocKey, DocDef> = {
  business: {
    title: "Business information",
    where: "Header menu, contact section, footer, map, WhatsApp buttons and search results",
    perm: "business",
    anchor: "visit",
    fields: [
      t("name", "Company name", { ...req, group: "Company" }),
      t("legalName", "Legal company name", { ...req, group: "Company" }),
      t("tagline", "Tagline", {
        internal: true,
        group: "Company",
        help: "For the team. The site has no place for it.",
      }),
      {
        key: "description",
        label: "Company description",
        kind: "area",
        group: "Company",
        max: 500,
        help: "Given to search engines.",
      },
      t("rera", "RERA information", {
        internal: true,
        group: "Company",
        help: "For the team. The current design has no place for it.",
      }),
      t("gst", "GST number", { internal: true, group: "Company", max: 20 }),
      {
        key: "phone",
        label: "Primary phone number",
        kind: "phone",
        ...req,
        group: "Contact",
        help: "Changes the number shown everywhere and the number that is called.",
      },
      {
        key: "whatsapp",
        label: "WhatsApp number",
        kind: "phone",
        ...req,
        group: "Contact",
        help: "Used by the site visit form and the chat button. Include the country code.",
      },
      { key: "email", label: "Primary email", kind: "email", ...req, group: "Contact" },
      {
        key: "phone2",
        label: "Secondary phone",
        kind: "phone",
        internal: true,
        group: "Contact",
        help: "For the team. The site shows one number.",
      },
      { key: "salesPhone", label: "Sales phone", kind: "phone", internal: true, group: "Contact" },
      { key: "salesEmail", label: "Sales email", kind: "email", internal: true, group: "Contact" },
      {
        key: "supportEmail",
        label: "Support email",
        kind: "email",
        internal: true,
        group: "Contact",
      },
      {
        key: "addressLines",
        label: "Office address",
        kind: "lines",
        ...req,
        group: "Address",
        help: "One line of the address per row, as shown in the footer.",
      },
      t("city", "City", { group: "Address" }),
      t("district", "District", { group: "Address", internal: true }),
      t("state", "State", { group: "Address" }),
      t("postcode", "Postal code", { group: "Address", max: 12 }),
      t("country", "Country code", { group: "Address", max: 2, help: "Two letters, such as IN." }),
      t("mapQuery", "Place to look up on Google Maps", {
        ...req,
        group: "Map",
        help: "The map and the directions button use this.",
      }),
      {
        key: "mapUrl",
        label: "Google Maps link",
        kind: "url",
        group: "Map",
        help: "Optional. Replaces the directions link.",
      },
      {
        key: "mapEmbed",
        label: "Google Maps embed",
        kind: "embed",
        providers: ["maps"],
        group: "Map",
        help: "Optional. Paste the embed code or address from Google Maps, Share, Embed a map.",
      },
      {
        key: "profileUrl",
        label: "Google Business Profile link",
        kind: "url",
        group: "Map",
        help: "Given to search engines.",
      },
      t("hours", "Office hours", { ...req, group: "Hours", help: "As shown on the site." }),
      t("openTime", "Opens at", {
        group: "Hours",
        max: 5,
        help: "24-hour time such as 09:30. Given to search engines when days are chosen too.",
      }),
      t("closeTime", "Closes at", { group: "Hours", max: 5 }),
      {
        key: "workingDays",
        label: "Working days",
        kind: "multi",
        group: "Hours",
        options: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      },
      {
        key: "holidays",
        label: "Holidays and special hours",
        kind: "items",
        internal: true,
        group: "Hours",
        title: "note",
        help: "For the team.",
        fields: [{ key: "date", label: "Date", kind: "date" }, t("note", "What changes", req)],
      },
      {
        key: "social",
        label: "Social links",
        kind: "items",
        group: "Social",
        title: "label",
        fields: [t("label", "Name", req), { key: "href", label: "Address", kind: "url", ...req }],
      },
      {
        key: "branches",
        label: "Other offices",
        kind: "items",
        internal: true,
        group: "Branches",
        title: "name",
        help: "For the team. The site shows the main office only.",
        fields: [
          t("name", "Office name", req),
          { key: "address", label: "Address", kind: "area" },
          { key: "phone", label: "Phone", kind: "phone" },
          { key: "email", label: "Email", kind: "email" },
          t("hours", "Hours"),
        ],
      },
    ],
  },
  header: {
    title: "Header and navigation",
    where: "Top of every page, and the menu on phones",
    perm: "header",
    anchor: "home",
    slots: [
      { id: "logo", label: "Logo" },
      { id: "favicon", label: "Browser tab icon" },
    ],
    fields: [
      {
        key: "links",
        label: "Menu",
        kind: "items",
        title: "label",
        max: 7,
        help: "Links go to a section of the page or a full web address.",
        fields: [t("label", "Name", { ...req, max: 30 }), link("href", "Goes to")],
      },
      t("ctaLabel", "Button text", { ...req, max: 40 }),
      link("ctaHref", "Button goes to"),
      t("logoAlt", "Logo description", {
        ...req,
        help: "Read aloud to visitors who can't see the logo.",
      }),
      t("skipLabel", "Skip link", { ...req, help: "Shown to keyboard users." }),
    ],
  },
  hero: {
    title: "Hero",
    where: "The first screen of the homepage",
    perm: "hero",
    anchor: "home",
    fields: [
      t("eyebrow", "Small text above the heading", { max: 80, group: "Text" }),
      t("line1", "Heading, first line", { ...req, max: 40, group: "Text" }),
      t("line2", "Heading, second line", { max: 30, group: "Text" }),
      t("emphasis", "Highlighted end of the heading", { max: 30, group: "Text" }),
      { key: "text", label: "Description", kind: "area", max: 240, group: "Text" },
      t("primaryLabel", "First button text", { ...req, max: 40, group: "Buttons" }),
      { ...link("primaryHref", "First button goes to"), group: "Buttons" },
      t("secondaryLabel", "Second button text", { ...req, max: 40, group: "Buttons" }),
      { ...link("secondaryHref", "Second button goes to"), group: "Buttons" },
      {
        key: "slides",
        label: "Slides",
        kind: "items",
        group: "Slides",
        title: "name",
        slot: "hero.{id}",
        max: 8,
        required: true,
        fields: [
          t("name", "Name", { ...req, help: "For the team only.", internal: true }),
          { key: "from", label: "Show from", kind: "datetime", help: "Empty means straight away." },
          { key: "until", label: "Show until", kind: "datetime", help: "Empty means no end." },
        ],
      },
      {
        key: "autoplay",
        label: "Change slides automatically",
        kind: "bool",
        group: "Slides",
        help: "Always off for visitors who prefer less motion.",
      },
      {
        key: "seconds",
        label: "Seconds per slide",
        kind: "number",
        min: 3,
        max: 30,
        group: "Slides",
      },
      t("photoNote", "Label on photos that are not of the project", { ...req, group: "Slides" }),
    ],
  },
  trust: {
    title: "Company facts",
    where: "The row of figures under the hero",
    perm: "sections",
    anchor: "trust",
    fields: [
      {
        key: "facts",
        label: "Facts",
        kind: "items",
        title: "value",
        max: 5,
        help: "The row holds five.",
        fields: [
          t("value", "Figure", { ...req, max: 24 }),
          t("label", "What it means", { ...req, max: 60 }),
        ],
      },
    ],
  },
  about: {
    title: "About and leadership",
    where: "About section of the homepage",
    perm: "sections",
    anchor: "about",
    slots: [{ id: "about", label: "About photo" }],
    fields: [
      { ...eyebrow, group: "Introduction" },
      t("heading", "Heading", { ...req, max: 60, group: "Introduction" }),
      t("emphasis", "Highlighted end of the heading", { max: 40, group: "Introduction" }),
      { key: "intro", label: "Introduction", kind: "area", max: 500, group: "Introduction" },
      t("badgeLabel", "Label on the photo", { max: 40, group: "Introduction" }),
      t("badgeValue", "Date on the photo", { max: 40, group: "Introduction" }),
      t("moreLabel", "Read more button", { ...req, max: 60, group: "Our story" }),
      { key: "origin", label: "How the company began", kind: "area", group: "Our story" },
      { key: "paragraphs", label: "Paragraphs", kind: "lines", max: 2000, group: "Our story" },
      { key: "belief", label: "What we believe", kind: "area", group: "Our story" },
      t("visionTitle", "Vision heading", { ...req, group: "Vision and mission" }),
      { key: "vision", label: "Vision", kind: "area", group: "Vision and mission" },
      t("missionTitle", "Mission heading", { ...req, group: "Vision and mission" }),
      { key: "mission", label: "Mission", kind: "area", group: "Vision and mission" },
      t("teamEyebrow", "Small text above the team heading", { group: "Team" }),
      t("teamHeading", "Team heading", { ...req, group: "Team" }),
      {
        key: "team",
        label: "People",
        kind: "items",
        title: "name",
        group: "Team",
        fields: [t("name", "Name", { ...req, max: 60 }), t("role", "Role", { ...req, max: 60 })],
      },
    ],
  },
  projects: {
    title: "Projects section",
    where: "Texts around the project cards and in the project window",
    perm: "sections",
    anchor: "projects",
    fields: [
      eyebrow,
      t("heading", "Heading", { ...req, max: 60 }),
      t("emphasis", "Highlighted end of the heading", { max: 40 }),
      t("allLabel", "Filter that shows everything", { ...req, max: 20 }),
      t("buttonLabel", "Button on each card", { ...req, max: 40 }),
      {
        key: "limit",
        label: "Most projects to show",
        kind: "number",
        min: 1,
        max: 50,
        help: "Empty shows every featured project.",
      },
      t("amenitiesLabel", "Amenities heading", req),
      t("priceLabel", "Price label", req),
      t("bookLabel", "Booking button", { ...req, max: 40 }),
      t("directionsLabel", "Directions button", { ...req, max: 40 }),
      t("fullSizeNote", "Note under plans", req),
    ],
  },
  domains: {
    title: "Domains",
    where: "The four picture cards for each kind of land",
    perm: "sections",
    anchor: "categories",
    fields: [
      eyebrow,
      t("heading", "Heading", { ...req, max: 80 }),
      t("enquireLabel", "Link when a domain has no projects", {
        ...req,
        help: "{domain} becomes the name of the domain.",
      }),
      t("note", "Note under the cards"),
    ],
  },
  why: {
    title: "Why Adhira",
    where: "Reasons to choose the company",
    perm: "sections",
    anchor: "why",
    fields: [
      eyebrow,
      t("heading", "Heading", { ...req, max: 80 }),
      {
        key: "reasons",
        label: "Reasons",
        kind: "items",
        title: "title",
        max: 9,
        fields: [
          t("title", "Title", { ...req, max: 80 }),
          { key: "text", label: "Text", kind: "area", max: 600, ...req },
        ],
      },
    ],
  },
  gallery: {
    title: "Gallery",
    where: "Photo gallery on the homepage",
    perm: "sections",
    anchor: "gallery",
    fields: [
      eyebrow,
      t("heading", "Heading", { ...req, max: 80 }),
      t("note", "Note beside the heading"),
      {
        key: "photos",
        label: "Photos",
        kind: "items",
        title: "name",
        slot: "gallery.{id}",
        max: 18,
        required: true,
        fields: [t("name", "Name", { ...req, internal: true, help: "For the team only." })],
      },
    ],
  },
  journey: {
    title: "Buying journey",
    where: "Steps from enquiry to ownership",
    perm: "sections",
    anchor: "journey",
    fields: [
      eyebrow,
      t("heading", "Heading", { ...req, max: 80 }),
      {
        key: "steps",
        label: "Steps",
        kind: "items",
        title: "title",
        max: 10,
        fields: [
          t("title", "Title", { ...req, max: 60 }),
          { key: "text", label: "Text", kind: "area", max: 400, ...req },
        ],
      },
    ],
  },
  reviews: {
    title: "Reviews",
    where: "What customers say",
    perm: "sections",
    anchor: "reviews",
    fields: [
      eyebrow,
      t("title", "Headline, first line", { ...req, max: 60 }),
      t("titleBold", "Headline, second line in bold", { max: 60 }),
      t("rating", "Rating line", {
        max: 120,
        help: "Optional, such as “4.8/5 on Google, based on 120 reviews”. Only use real numbers.",
      }),
      t("heading", "Heading beside the reviews", { ...req, max: 80 }),
      {
        key: "items",
        label: "Reviews",
        kind: "items",
        title: "name",
        max: 13,
        help: "Reviews appear in this order. Only add words a customer really gave you.",
        fields: [
          t("name", "Customer", { ...req, max: 100 }),
          { key: "quote", label: "Review", kind: "area", max: 1200, ...req },
          {
            key: "stars",
            label: "Stars",
            kind: "number",
            min: 1,
            max: 5,
            step: 1,
            help: "Optional. Only the number of stars this customer really gave.",
          },
          t("when", "When", { max: 40, help: "Optional, such as “March 2026”." }),
        ],
      },
    ],
  },
  blogs: {
    title: "Blogs section",
    where: "Texts around the articles",
    perm: "sections",
    anchor: "blogs",
    fields: [
      eyebrow,
      t("heading", "Heading", { ...req, max: 80 }),
      t("buttonLabel", "Button on each article", { ...req, max: 40 }),
      t("comparisonLabel", "Heading above comparison tables", req),
      t("closingLabel", "Heading above the ending", req),
      t("ctaLabel", "Button at the end", { ...req, max: 40 }),
      link("ctaHref", "Button goes to"),
    ],
  },
  locations: {
    title: "Locations",
    where: "The list of places and the map",
    perm: "sections",
    anchor: "locations",
    fields: [
      eyebrow,
      t("heading", "Heading", { ...req, max: 80 }),
      t("officeName", "Name for the office", req),
      t("officePlace", "Area of the office", req),
      t("directionsLabel", "Directions link", {
        ...req,
        help: "{place} becomes the name of the place.",
      }),
    ],
  },
  faq: {
    title: "Questions",
    where: "Frequently asked questions",
    perm: "sections",
    anchor: "faq",
    fields: [
      eyebrow,
      t("heading", "Heading", { ...req, max: 80 }),
      {
        key: "items",
        label: "Questions",
        kind: "items",
        title: "q",
        max: 40,
        fields: [
          t("q", "Question", { ...req, max: 200 }),
          { key: "a", label: "Answer", kind: "area", max: 1500, ...req },
        ],
      },
    ],
  },
  visit: {
    title: "Site visit form",
    where: "Contact section and enquiry form",
    perm: "sections",
    anchor: "visit",
    fields: [
      { ...eyebrow, group: "Text" },
      t("heading", "Heading", { ...req, max: 60, group: "Text" }),
      t("emphasis", "Highlighted end of the heading", { max: 60, group: "Text" }),
      { key: "intro", label: "Introduction", kind: "area", max: 400, group: "Text" },
      t("nameLabel", "Name field", { ...req, group: "Form" }),
      t("phoneLabel", "Phone field", { ...req, group: "Form" }),
      t("phonePlaceholder", "Example inside the phone field", { group: "Form" }),
      t("projectLabel", "Project field", { ...req, group: "Form" }),
      t("undecided", "Choice for visitors who are not sure", { ...req, group: "Form" }),
      {
        key: "otherInterests",
        label: "Extra choices after the projects",
        kind: "lines",
        max: 80,
        group: "Form",
      },
      t("dateLabel", "Date field", { ...req, group: "Form" }),
      t("buttonLabel", "Button", { ...req, max: 40, group: "Form" }),
      {
        key: "noteBefore",
        label: "Note under the button",
        kind: "area",
        max: 300,
        group: "Messages",
      },
      { key: "noteAfter", label: "Note after sending", kind: "area", max: 300, group: "Messages" },
      t("nameError", "When the name is missing", { ...req, group: "Messages" }),
      t("phoneError", "When the phone number is not valid", { ...req, group: "Messages" }),
      t("dateError", "When the date has passed", { ...req, group: "Messages" }),
      t("message", "First line of the WhatsApp message", { ...req, group: "Messages" }),
    ],
  },
  footer: {
    title: "Footer",
    where: "Bottom of the page and the chat button",
    perm: "footer",
    anchor: "footer",
    slots: [{ id: "logo", label: "Logo" }],
    fields: [
      { key: "text", label: "Company line", kind: "area", max: 300 },
      t("linksTitle", "Links heading", req),
      {
        key: "links",
        label: "Links",
        kind: "items",
        title: "label",
        max: 12,
        fields: [t("label", "Name", { ...req, max: 40 }), link("href", "Goes to")],
      },
      t("officeTitle", "Office heading", req),
      t("hoursLabel", "Text before the office hours", req),
      t("socialTitle", "Social links heading", req),
      t("copyright", "Copyright line", {
        ...req,
        help: "{year} and {company} are filled in for you.",
      }),
      t("chatMessage", "Message the chat button starts with", req),
    ],
  },
  privacy: {
    title: "Privacy policy",
    where: "Opens from the footer",
    perm: "sections",
    anchor: "footer",
    fields: [
      t("title", "Title", req),
      {
        key: "paragraphs",
        label: "Paragraphs",
        kind: "lines",
        max: 4000,
        required: true,
        help: "{company} and {email} are filled in from Business information.",
      },
    ],
  },
  layout: {
    title: "Order and visibility",
    where: "Which sections the homepage shows, and in what order",
    perm: "sections",
    fields: [{ key: "sections", label: "Sections", kind: "items", fields: [] }],
  },
  "seo.home": {
    title: "Homepage in search and social media",
    where: "Search results, and links shared on WhatsApp, Facebook and LinkedIn",
    perm: "seo",
    slots: [{ id: "seo.home", label: "Image for shared links" }],
    fields: [
      t("title", "Page title", { ...req, max: 120, ideal: [30, 60] }),
      {
        key: "description",
        label: "Description",
        kind: "area",
        required: true,
        max: 320,
        ideal: [70, 160],
      },
      {
        key: "canonical",
        label: "Canonical address",
        kind: "url",
        help: "Leave empty unless this page also exists somewhere else.",
      },
      t("ogTitle", "Title when shared", { max: 120, help: "Empty uses the page title." }),
      {
        key: "ogDescription",
        label: "Description when shared",
        kind: "area",
        max: 320,
        help: "Empty uses the description.",
      },
      { key: "index", label: "Let search engines list this page", kind: "bool" },
      { key: "follow", label: "Let search engines follow its links", kind: "bool" },
      { key: "sitemap", label: "Include in the sitemap", kind: "bool" },
      {
        key: "structured",
        label: "Describe the company to search engines",
        kind: "bool",
        help: "Built from Business information.",
      },
      t("keyword", "Target phrase", {
        internal: true,
        help: "A planning note for the team. It is not published and does not affect ranking.",
      }),
    ],
  },
  "seo.site": {
    title: "Whole website",
    where: "Search and social settings shared by every page",
    perm: "seo",
    slots: [{ id: "seo.site", label: "Default image for shared links" }],
    fields: [
      t("siteName", "Website name", req),
      t("propertyTitle", "Title pattern for properties", {
        ...req,
        help: "{name}, {place} and {site} are filled in.",
      }),
      {
        key: "defaultDescription",
        label: "Default description",
        kind: "area",
        max: 320,
        help: "Used when a page has none.",
      },
      {
        key: "baseUrl",
        label: "Website address",
        kind: "url",
        help: "Used in the sitemap and canonical links. Empty uses the address the visitor opened.",
      },
      { key: "founded", label: "Founded on", kind: "date" },
      { key: "areas", label: "Areas served", kind: "lines", max: 80 },
      t("google", "Google verification code", { max: 120 }),
      t("bing", "Bing verification code", { max: 120 }),
      {
        key: "index",
        label: "Let search engines list this website",
        kind: "bool",
        help: "Turning this off removes the whole website from search results.",
      },
      {
        key: "robotsExtra",
        label: "Addresses search engines should skip",
        kind: "lines",
        max: 200,
        help: "One path per line, such as /old-page. The homepage can't be blocked here.",
      },
    ],
  },
  settings: {
    title: "Website settings",
    where: "How the site and the panel behave",
    perm: "settings",
    fields: [
      {
        key: "saveEnquiries",
        label: "Save enquiries from the website as leads",
        kind: "bool",
        help: "If you turn this off, also correct the privacy policy.",
      },
      { key: "showThemes", label: "Show the color theme switcher", kind: "bool" },
      { key: "showChat", label: "Show the WhatsApp chat button", kind: "bool" },
      {
        key: "leadOwner",
        label: "Give new enquiries to",
        kind: "ref",
        from: "users",
        internal: true,
        help: "Empty leaves them unassigned.",
      },
      {
        key: "sessionHours",
        label: "Sign staff out after (hours)",
        kind: "number",
        min: 1,
        max: 72,
        internal: true,
      },
      {
        key: "duplicateMinutes",
        label: "Ignore the same enquiry sent again within (minutes)",
        kind: "number",
        min: 0,
        max: 1440,
        internal: true,
      },
      {
        key: "hiddenStages",
        label: "Lead stages you don't use",
        kind: "multi",
        // The others are set by the system itself, for example when a visit is booked.
        options: ["Contact Pending", "Contacted", "Negotiation", "On Hold"],
        internal: true,
        help: "They disappear from the leads board and menus. Leads already there stay visible.",
      },
    ],
  },
};

/** The pages visitors can open, and what each is made of. */
export const PAGES = [
  {
    id: "home",
    name: "Homepage",
    route: "/",
    seo: "seo.home" as DocKey,
    sections: [
      "header",
      "hero",
      "trust",
      "about",
      "projects",
      "domains",
      "why",
      "gallery",
      "journey",
      "reviews",
      "blogs",
      "locations",
      "faq",
      "visit",
      "footer",
    ] as DocKey[],
  },
  {
    id: "property",
    name: "Property details",
    route: "/?project=…",
    seo: "seo.site" as DocKey,
    sections: ["projects"] as DocKey[],
  },
  {
    id: "article",
    name: "Article",
    route: "Opens from Blogs",
    seo: null,
    sections: ["blogs"] as DocKey[],
  },
  {
    id: "privacy",
    name: "Privacy policy",
    route: "Opens from the footer",
    seo: null,
    sections: ["privacy"] as DocKey[],
  },
];

/** Links and entries the site can't work without. Returns what is wrong, or null. */
export function documentProblem<K extends DocKey>(key: K, data: Docs[K]): string | null {
  if (key === "header") {
    const d = data as Docs["header"];
    const live = d.links.filter((l) => l.on);
    if (!live.some((l) => l.href === "#home")) return "Keep a menu link to the top of the page.";
    if (!live.some((l) => l.href === "#visit") && d.ctaHref !== "#visit")
      return "Keep a menu link or the button pointing to the contact form.";
  }
  if (key === "hero" && !(data as Docs["hero"]).slides.some((s) => s.on && !s.from && !s.until))
    return "Keep at least one slide on without dates, so the hero is never empty.";
  if (key === "layout") {
    const s = (data as Docs["layout"]).sections;
    const known = Object.keys(SECTION_NAMES);
    if (s.length !== known.length || !known.every((k) => s.some((x) => x.id === k)))
      return "The list of sections is not complete.";
    if (!s.find((x) => x.id === "visit")?.on || !s.find((x) => x.id === "hero")?.on)
      return "The hero and the contact form can't be hidden: links on the page lead to them.";
  }
  if (key === "business") {
    const d = data as Docs["business"];
    if (!whatsappDigits(d.whatsapp))
      return "WhatsApp number: include the country code, such as +91.";
    for (const v of [d.openTime, d.closeTime])
      if (v && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v))
        return "Opening times: use 24-hour time such as 09:30.";
  }
  if (key === "seo.site") {
    const d = data as Docs["seo.site"];
    if (d.robotsExtra.some((p) => !/^\/[\w\-./]+$/.test(p)))
      return "Addresses to skip: each must start with / and name a page. The homepage can't be blocked here.";
    for (const v of [d.google, d.bing])
      if (v && !/^[\w-]+$/.test(v))
        return "Verification code: paste only the code, not the whole tag.";
  }
  return null;
}

const digits = (v: string) => v.replace(/\D/g, "");

/** Local numbers become +91. Works for mobile and landline. */
export function e164(phone: string): string {
  const d = digits(phone);
  if (phone.trim().startsWith("+")) return `+${d}`;
  if (d.startsWith("0")) return `+91${d.slice(1)}`;
  return d.length > 10 ? `+${d}` : `+91${d}`;
}
export function whatsappDigits(phone: string): string | null {
  const d = e164(phone).slice(1);
  return d.length >= 11 && d.length <= 15 ? d : null;
}
