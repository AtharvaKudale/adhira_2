import logo from "@/assets/adhira-realtors-logo.webp";
import lake16 from "@/assets/green-lake-1600.webp";
import lake8 from "@/assets/green-lake-800.webp";
import hills16 from "@/assets/hills-lake-1600.webp";
import hills8 from "@/assets/hills-lake-800.webp";
import aerial16 from "@/assets/aerial-land-1600.webp";
import aerial8 from "@/assets/aerial-land-800.webp";
import ind16 from "@/assets/warehouse-1600.webp";
import ind8 from "@/assets/warehouse-800.webp";
import road16 from "@/assets/winding-road-1600.webp";
import road8 from "@/assets/winding-road-800.webp";
import layout16 from "@/assets/vedpuram-layout-1600.webp";
import layout8 from "@/assets/vedpuram-layout-800.webp";
import map16 from "@/assets/vedpuram-map-1600.webp";
import map8 from "@/assets/vedpuram-map-800.webp";

export type Photo = {
  src: string;
  srcSet: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  /** false = representative photograph, not a photo of the project itself */
  sitePhoto: boolean;
};

function photo(
  large: string,
  small: string,
  width: number,
  height: number,
  alt: string,
  caption: string,
  sitePhoto = false,
): Photo {
  return {
    src: large,
    srcSet: `${small} 800w, ${large} ${width}w`,
    width,
    height,
    alt,
    caption,
    sitePhoto,
  };
}

export const logoUrl = logo;

export const photos = {
  hero: photo(lake16, lake8, 1600, 1067, "Green hills reflected in a lake beneath a cloudy sky", "Green hills and open water"),
  about: photo(hills16, hills8, 1600, 1201, "Aerial view of hills surrounding a Maharashtra lake", "Open skies and rolling hills"),
  bliss: photo(aerial16, aerial8, 1600, 900, "Aerial landscape of open ground beside a blue lake", "Land and water"),
  vanbhoomi: photo(lake16, lake8, 1600, 1067, "Lush green hills beside a calm lake", "Lakeside landscape"),
  vedpuram: photo(aerial16, aerial8, 1600, 900, "Open lakeside landscape viewed from above", "Lakeside land · Landscape inspiration"),
  residential: photo(aerial16, aerial8, 1600, 900, "Open green land beside a lake", "Open land inspiration"),
  farmhouse: photo(hills16, hills8, 1600, 1201, "Wide landscape of hills and open land", "Countryside inspiration"),
  industrial: photo(ind16, ind8, 1600, 1067, "Exterior of a modern industrial warehouse", "Industrial architecture inspiration"),
  road: photo(road16, road8, 1600, 1067, "A winding road through green countryside", "Countryside roads"),
  vedpuramLayout: photo(layout16, layout8, 1600, 1131, "Vedpuram plot layout plan, Bhukum, Mulshi", "Vedpuram layout plan", true),
  vedpuramMap: photo(map16, map8, 975, 624, "Vedpuram location map showing Bhukum, Chandani Chowk and Pune", "Vedpuram location map", true),
} as const;

/** Photos that rotate behind the opening headline; the first one loads first. */
export const heroSlides = [photos.hero, photos.vedpuram, photos.farmhouse] as const;

/** Sources for licensed stock photography; none represent an Adhira project. */
export const photoCredits = [
  { photographer: "Jayesh Singh", source: "https://www.pexels.com/photo/lake-among-green-hills-14803446/" },
  { photographer: "Dipinder Rainu", source: "https://www.pexels.com/photo/aerial-photography-of-a-lake-between-green-hills-under-blue-sky-12435662/" },
  { photographer: "Jaspreet Singh", source: "https://www.pexels.com/photo/birds-eye-view-of-fields-forest-and-lake-21352768/" },
  { photographer: "Peter Xie", source: "https://www.pexels.com/photo/modern-industrial-warehouse-exterior-view-36006588/" },
  { photographer: "Pexels contributor", source: "https://www.pexels.com/photo/winding-road-through-lush-green-hills-32877168/" },
] as const;

export const company = {
  name: "Adhira Realtors",
  legalName: "Adhira Realtors Pvt. Ltd.",
  established: "2022",
  phoneDisplay: "020-29993055",
  phoneHref: "tel:+912029993055",
  phoneE164: "+912029993055",
  email: "info@adhirarealtors.com",
  hours: "9:30 AM – 6:30 PM",
  addressLines: [
    "4th Floor, Deccan Rendezvous Business Hub,",
    "Above Rajwadi Hotel, Shirole Lane, Apte Rd,",
    "Shivajinagar, Pune, Maharashtra 411004",
  ],
  mapQuery: "Deccan Rendezvous Business Hub, Apte Road, Shivajinagar, Pune 411004",
  social: [
    { label: "Instagram", href: "https://www.instagram.com/adhirarealtorsofficial/" },
    { label: "Facebook", href: "https://www.facebook.com/profile.php?id=61576835939693" },
    { label: "LinkedIn", href: "https://www.linkedin.com/company/109616229/" },
    { label: "YouTube", href: "https://www.youtube.com/channel/UCX-M6mEVfD-ChLruI6IY2RA" },
  ],
} as const;

export const navLinks = [
  { label: "Home", href: "#home" },
  { label: "About", href: "#about" },
  { label: "Projects", href: "#projects" },
  { label: "Blogs", href: "#blogs" },
  { label: "Contact", href: "#visit" },
] as const;

export const trustFacts = [
  { value: "15+", label: "Years of Excellence" },
  { value: "15+", label: "No. of Projects" },
  { value: "1800+", label: "Happy Customers" },
  { value: "2022", label: "Established in Pune" },
  { value: "Clear title", label: "Transparent documentation" },
] as const;

export const siteCopy = {
  opening: "Discover plots around Pune.",
  aboutHeading: "Built on",
  aboutEmphasis: "trust.",
  aboutIntro: "Pune-based plot specialists, helping you find land for your home or investment.",
  leadershipHeading: "Meet our team.",
  projectsHeading: "Find your",
  projectsEmphasis: "place.",
  domainsHeading: "Land for every ambition.",
  whyHeading: "Why choose Adhira?",
  journeyHeading: "Your path to ownership.",
  galleryNote: "Landscape inspiration · Representative images, not project photographs.",
  guidesHeading: "Before you buy.",
  guideTitles: ["7 checks before buying a plot", "Gold, stocks or land?"],
  locationsHeading: "Explore our locations.",
  visitHeading: "Find your plot.",
  visitEmphasis: "Book a site visit.",
  visitIntro: "Explore the location with our team.",
  footer: "Plot opportunities around Pune. Guidance at every step.",
} as const;

export const aboutContent = {
  eyebrow: "About Adhira Realtors",
  heading: "A Reputation Built on Trust,",
  headingEm: "Driven by Vision.",
  origin:
    "Adhira Realtors Pvt. Ltd. was established on 15th December 2022, with a vision to build a trusted and professionally managed land-development and plotted real-estate business.",
  paragraphs: [
    "Headquartered in Pune, Adhira Realtors specializes in plot investments, offering carefully selected land opportunities for those looking to secure their future, build their dream homes, or create long-term wealth.",
    "Driven by a dedicated team and a customer-first approach, we believe every plot represents more than just land — it represents an opportunity, a dream, and a legacy for generations to come.",
  ],
  belief:
    "At Adhira Realtors, we believe that land is more than just an investment — it is the foundation of future possibilities. Through a customer-first approach, ethical practices, and a vision for long-term growth, we aim to turn every land purchase into a meaningful step toward a secure future.",
  vision:
    "To build lasting relationships with our clients through trust, transparency, and commitment — helping people discover valuable land opportunities that align with their dreams and future goals.",
  mission:
    "To make land ownership simple, secure, and rewarding through trusted guidance, transparent practices, and carefully selected locations that turn land investments into lasting assets for generations.",
} as const;

export const leadership = [
  { name: "Deepak Chavan", role: "Managing Director" },
  { name: "Sujata Chavan", role: "Director" },
  { name: "Architecture", role: "Architectural guidance" },
  { name: "Legal Counsel", role: "Advocate" },
] as const;

export type CategoryId = "farmhouse" | "residential" | "commercial" | "industrial";
export type ProjectStatus = "Ongoing" | "Pre-Launch";

export type Project = {
  id: string;
  name: string;
  subtitle?: string;
  place: string;
  mapQuery: string;
  category: CategoryId;
  type: string;
  status: ProjectStatus;
  tagline: string;
  summary: string;
  price: string;
  facts: { label: string; value: string }[];
  amenities: string[];
  landmarks: string[];
  cover: Photo;
  extras: Photo[];
};

export const projects: Project[] = [
  {
    id: "vanbhoomi",
    name: "Vanbhoomi",
    place: "Kule, Mulshi",
    mapQuery: "Kule, Mulshi, Pune, Maharashtra",
    category: "farmhouse",
    type: "Farmhouse plots",
    status: "Ongoing",
    tagline: "Farmhouse plots across 130+ acres in the hills of Mulshi.",
    summary:
      "An ongoing farmhouse plotted development spread over 130+ acres in Kule, Mulshi, known for its Mini Mahabaleshwar climate. Vastu-compliant plots of 11 guntha and above, with tar roads, native tree plantation and rainwater harvesting planned into the layout.",
    price: "On request",
    facts: [
      { label: "Location", value: "Kule, Mulshi" },
      { label: "Type", value: "Farmhouse plots" },
      { label: "Total area", value: "130+ acres" },
      { label: "Plot sizes", value: "11 guntha+" },
      { label: "Status", value: "Ongoing" },
    ],
    amenities: ["Jogging track", "Swimming pool", "Wide roads", "Temple", "Club house", "24/7 CCTV security", "Plantation", "Trekking trails"],
    landmarks: ["Kule village, Mulshi taluka"],
    cover: photos.vanbhoomi,
    extras: [],
  },
  {
    id: "urawade",
    name: "Urawade",
    place: "Urawade, Pune",
    mapQuery: "Urawade, Pirangut, Pune, Maharashtra",
    category: "residential",
    type: "Residential NA plots",
    status: "Ongoing",
    tagline: "Ongoing NA residential plotting across 3 acres in Urawade.",
    summary:
      "An ongoing residential NA plotting project spread across 3 acres in Urawade, offering spacious 11,000 sq.ft plots in the Urawade–Pirangut corridor near Hinjewadi Phase 1.",
    price: "On request",
    facts: [
      { label: "Location", value: "Urawade, Pune" },
      { label: "Type", value: "Residential NA plotting" },
      { label: "Total area", value: "3 acres" },
      { label: "Plot sizes", value: "11,000 sq.ft" },
      { label: "Status", value: "Ongoing" },
    ],
    amenities: ["Swimming pool", "Kids play area", "Open gym", "Indoor games", "Temple and garden", "Street lights", "24/7 security"],
    landmarks: ["Urawade–Pirangut corridor", "11 km from Hinjewadi Phase 1"],
    cover: photos.bliss,
    extras: [],
  },
  {
    id: "vedpuram",
    name: "Vedpuram",
    place: "Bhukum, Pune",
    mapQuery: "Bhukum, Pune, Maharashtra",
    category: "residential",
    type: "R-Zone bungalow plots",
    status: "Ongoing",
    tagline: "Nineteen bungalow plots on level table land, 7 km from Chandani Chowk.",
    summary:
      "R-Zone bungalow plots of 5,500 to 11,000 sq.ft across 10+ acres of table land in Bhukum. Phase 1 has only 19 plots, with clear title documentation and a separate 7/12 for larger plots.",
    price: "From ₹1,800 per sq.ft + taxes",
    facts: [
      { label: "Location", value: "Bhukum, Pune" },
      { label: "Zone", value: "R-Zone (Residential)" },
      { label: "Total area", value: "10+ acres" },
      { label: "Plot sizes", value: "5,500 – 11,000 sq.ft" },
      { label: "Phase 1", value: "19 plots" },
      { label: "Status", value: "Ongoing" },
    ],
    amenities: [
      "12 m and 9 m wide concrete roads",
      "Entrance gate with security cabin",
      "Fencing and light connection for each plot",
      "Solar street lights",
      "Individual name board",
      "Tree plantation along roads",
      "Clear title and R-Zone approval",
    ],
    landmarks: ["7 km from Chandani Chowk", "12 km from Hinjewadi IT Park"],
    cover: photos.vedpuram,
    extras: [photos.vedpuramLayout, photos.vedpuramMap],
  },
  {
    id: "warak",
    name: "Warak",
    subtitle: "The Royal Signature",
    place: "Warak, Pune",
    mapQuery: "Warak, Mulshi, Pune, Maharashtra",
    category: "farmhouse",
    type: "Farmhouse plots",
    status: "Pre-Launch",
    tagline: "The Royal Signature — expansive 1-acre farmhouse estates across 150 acres.",
    summary:
      "A pre-launch farmhouse development in Warak spanning 150 acres, designed for generous 1-acre estate plots surrounded by nature. Register your interest for early project details and site visits.",
    price: "On request",
    facts: [
      { label: "Location", value: "Warak" },
      { label: "Type", value: "Farmhouse plots" },
      { label: "Total area", value: "150 acres" },
      { label: "Plot sizes", value: "1 acre" },
      { label: "Status", value: "Pre-Launch" },
    ],
    amenities: [],
    landmarks: ["Warak, Pune region"],
    cover: photos.farmhouse,
    extras: [],
  },
  {
    id: "nanegaon",
    name: "Nanegaon",
    place: "Nanegaon, Pune",
    mapQuery: "Nanegaon, Pune, Maharashtra",
    category: "farmhouse",
    type: "Farmhouse & Residential NA plots",
    status: "Pre-Launch",
    tagline: "Pre-launch plotted development in Nanegaon featuring 50 acres of Residential NA plots.",
    summary:
      "An upcoming large-scale plotted project in Nanegaon offering Residential NA plots across 50 acres within a 200-acre expanse. Connect with our team for pre-launch details and early availability.",
    price: "On request",
    facts: [
      { label: "Location", value: "Nanegaon" },
      { label: "Type", value: "Residential NA plots" },
      { label: "Total area", value: "50 acres (Residential NA)" },
      { label: "Land expanse", value: "200 acres" },
      { label: "Status", value: "Pre-Launch" },
    ],
    amenities: [],
    landmarks: ["Nanegaon, Pune region"],
    cover: photos.about,
    extras: [],
  },
  {
    id: "nive-phase-1",
    name: "Nive Phase 1",
    place: "Nive, Mulshi",
    mapQuery: "Nive, Mulshi, Pune, Maharashtra",
    category: "farmhouse",
    type: "Farmhouse plots",
    status: "Pre-Launch",
    tagline: "Pre-launch 1-acre+ farmhouse plots spread over 20 acres in Nive.",
    summary:
      "A serene 20-acre pre-launch farmhouse project in Nive offering spacious plots of 1 acre and above. Reach out to our team to schedule an early site visit and receive phase-one details.",
    price: "On request",
    facts: [
      { label: "Location", value: "Nive" },
      { label: "Type", value: "Farmhouse plots" },
      { label: "Total area", value: "20 acres" },
      { label: "Plot sizes", value: "1 acre+" },
      { label: "Status", value: "Pre-Launch" },
    ],
    amenities: [],
    landmarks: ["Nive, Mulshi region"],
    cover: photos.hero,
    extras: [],
  },
];

export const categories: { id: CategoryId; name: string; line: string; photo: Photo }[] = [
  {
    id: "farmhouse",
    name: "Farmhouse",
    line: "Discover the perfect land to create your dream farmhouse, embrace nature, and invest in a better future.",
    photo: photos.farmhouse,
  },
  {
    id: "residential",
    name: "Residential",
    line: "Connecting people with the right plots and creating opportunities for a better future through smart land investments.",
    photo: photos.residential,
  },
  {
    id: "commercial",
    name: "Commercial",
    line: "Discover the right locations to turn your business vision into reality and maximize growth potential.",
    photo: photos.road,
  },
  {
    id: "industrial",
    name: "Industrial",
    line: "Creating opportunities for business expansion through strategically located industrial plots.",
    photo: photos.industrial,
  },
];

export type BlogSection = {
  heading: string;
  body: string;
  bullets?: string[];
  note?: string;
};

export type BlogPost = {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  excerpt: string;
  sections: BlogSection[];
  comparison?: { headers: string[]; rows: string[][] };
  closing: string;
};

export const blogs: BlogPost[] = [
  {
    id: "seven-checks-before-buying-plot",
    eyebrow: "Buyer's Checklist",
    title: "A Beautiful Plot Is Not Always a Good Investment",
    subtitle: "Seven essential things to check before buying a plot in Pune or nearby areas.",
    excerpt:
      "Imagine finding a plot with a beautiful view, peaceful surroundings and a price that fits your budget. Before booking, ask yourself: is this plot as good on paper as it looks in person?",
    sections: [
      {
        heading: "1. Verify Land Documents",
        body: "Check ownership records, 7/12 extract, mutation entries and previous sale deeds, as applicable. Always get the property title independently verified by a qualified lawyer.",
      },
      {
        heading: "2. Understand the Plot Type",
        body: "Know whether you are buying residential or agricultural land. Verify zoning, permitted use and applicable legal permissions before purchasing.",
      },
      {
        heading: "3. Analyse the Location",
        body: "Check road connectivity, nearby facilities, employment hubs and planned infrastructure. Research future growth instead of relying on assumptions.",
      },
      {
        heading: "4. Check Road Access and Boundaries",
        body: "Visit the site and verify the plot's measurements, physical boundaries and legal access road against the relevant documents.",
      },
      {
        heading: "5. Calculate the Total Cost",
        body: "Look beyond the plot price. Consider stamp duty, registration charges, legal fees and other applicable expenses.",
      },
      {
        heading: "6. Verify Essential Amenities",
        body: "Check water supply, electricity, road conditions and other promised amenities. Confirm what is available and what needs to be arranged.",
      },
      {
        heading: "7. Keep Your Future Goals in Mind",
        body: "Whether buying for a dream home or investment, consider your intended use, holding period, resale demand and budget. Remember, land appreciation is never guaranteed.",
      },
    ],
    closing:
      "The right plot is not just about the best view or lowest price. It is about legal clarity, the right location and a decision that suits your future goals. At Adhira Realtors, we believe informed decisions lead to better property buying experiences.",
  },
  {
    id: "gold-vs-stocks-vs-land",
    eyebrow: "Investment Guide",
    title: "Gold vs Stocks vs Land: Where Should You Invest ₹5 Lakh?",
    subtitle: "Comparing three popular investment options to match your goals, risk tolerance, and timeline.",
    excerpt:
      "Gold offers familiarity, stocks provide growth opportunities, and land offers tangible ownership with long-term potential. Your choice depends on your financial goals, risk tolerance, and investment timeline.",
    sections: [
      {
        heading: "1. Gold: A Traditional Investment",
        body: "Gold is often considered a store of value and a way to diversify investments.",
        bullets: [
          "Helps diversify your portfolio.",
          "Available as jewellery, coins, bars, and financial products.",
          "Can be relatively easy to sell, depending on the form.",
        ],
        note: "Things to consider: Gold prices fluctuate, jewellery may involve making charges, and physical gold requires secure storage. It does not automatically generate regular income.",
      },
      {
        heading: "2. Stocks: Growth With Market Risk",
        body: "Stocks allow you to invest in companies and participate in their financial performance.",
        bullets: [
          "Offers exposure to different industries.",
          "Listed shares are generally easy to buy and sell during market hours.",
          "Provides opportunities for long-term growth.",
        ],
        note: "Things to consider: Market fluctuations can lead to losses. Research, diversification, and a suitable investment horizon are important.",
      },
      {
        heading: "3. Land: An Asset for the Future",
        body: "Land offers ownership of a physical property and may provide long-term appreciation when the location and market conditions are favourable.",
        bullets: [
          "Potential for long-term value appreciation.",
          "Flexibility for future plans, subject to permitted land use.",
          "Tangible ownership of a property.",
        ],
        note: "Things to consider: Land can take time to sell and involves legal checks, transaction costs, and location-related risks. Always verify the property title, access, zoning, and permitted use before purchasing.",
      },
      {
        heading: "4. What About Land Around Pune?",
        body: "Before buying land around Pune, evaluate road connectivity, nearby employment hubs, infrastructure, and local demand. Compare property prices and verify all legal documents. Remember, proposed infrastructure may change or face delays, so never rely on future development promises alone.",
      },
      {
        heading: "5. How Do You Choose the Right Investment?",
        body: "Ask yourself three questions — you don't have to choose just one option, and diversification may help balance your portfolio.",
        bullets: [
          "What is your goal? Wealth creation, property ownership, or future home planning?",
          "When will you need the money? Land may not be suitable if you need quick access to your funds.",
          "How much risk can you take? Always keep emergency savings separate from your investments.",
        ],
      },
    ],
    comparison: {
      headers: ["Factor", "Land", "Gold", "Stocks"],
      rows: [
        ["Ownership", "Physical property", "Physical or financial", "Company shares"],
        ["Liquidity", "Generally lower", "Varies by form", "Generally higher for listed shares"],
        ["Regular income", "Not automatic", "Not automatic", "Possible through dividends"],
        ["Main risk", "Legal and market risks", "Price fluctuations", "Market and company risks"],
        ["Key benefit", "Property ownership", "Portfolio diversification", "Growth opportunities"],
      ],
    },
    closing:
      "Gold, stocks, and land serve different financial goals. The right choice is the one that fits your needs, budget, and investment horizon. At Adhira Realtors, we encourage informed property decisions through location research and proper legal verification.",
  },
];

export const reasons = [
  { title: "Transparency and integrity", text: "Clear communication. Ethical practices." },
  { title: "Carefully chosen locations", text: "Land around Pune and Mulshi." },
  { title: "Guidance through documentation", text: "Support with the purchase and paperwork." },
  { title: "Experienced professionals", text: "Expertise focused on your needs." },
  { title: "Value-driven investments", text: "A focus on quality and value." },
  { title: "Designed with nature", text: "Planning that respects the surroundings." },
] as const;

export const journey = [
  { title: "Explore", text: "Find a project that suits you." },
  { title: "Connect", text: "Talk to our team." },
  { title: "Visit", text: "See the land in person." },
  { title: "Review", text: "Check the details and documents." },
  { title: "Book", text: "Take the next step with our team." },
] as const;

export const reviews = [
  {
    quote:
      "This place is located around 40 km from Pune. Very lavishly maintained with concrete roads and trees everywhere. Ample variety of plants and trees, especially mango trees. Very impressed with the way they have developed this place. Thank you for good advice for future investment.",
    name: "Mr. Ganesh Patil & Diksha Patil",
  },
  {
    quote:
      "This is the perfect place for a weekend getaway in Mulshi. Mr. Prakash Gadekar was very hospitable and there for every need of our family.",
    name: "Mr. Gajendra Singh",
  },
  {
    quote:
      "We had booked this property as a future investment. We had an amazing picnic day with family, and the host is super nice, helpful and kind.",
    name: "Mr. Akshay Pawar",
  },
  {
    quote:
      "Very satisfied with the property. Mr. Prakash Gadekar was so cordial and very helpful. Without a doubt a highly recommendable place.",
    name: "Mr. Manoj",
  },
] as const;

export const faqs = [
  {
    q: "What types of properties does Adhira Realtors offer?",
    a: "We specialise in farmhouse plots, residential plots, commercial plots and industrial plots in and around Pune.",
  },
  {
    q: "Where are the properties located?",
    a: "Primarily in Mulshi and around Pune: Vanbhoomi in Kule (Mulshi), Urawade, Vedpuram in Bhukum, and pre-launch projects in Warak, Nanegaon and Nive.",
  },
  {
    q: "What plot sizes are available?",
    a: "Vanbhoomi offers 11 guntha+ farmhouse plots, Urawade offers 11,000 sq.ft residential NA plots, Vedpuram offers 5,500 to 11,000 sq.ft bungalow plots, and Warak and Nive Phase 1 offer 1-acre+ farmhouse plots.",
  },
  {
    q: "What is the process for purchasing a property?",
    a: "The process is simple and transparent. You browse the available plots, select the one that fits your needs, and our team guides you through the entire process, including documentation and financial assistance options.",
  },
  {
    q: "Can I get financial assistance for purchasing a property?",
    a: "Yes. We can guide you through the financing process, and flexible EMI options are available on selected projects.",
  },
  {
    q: "How do I arrange a site visit?",
    a: "Use the form on this page, call us, or message us on WhatsApp. There is no commitment required for a site visit.",
  },
] as const;
