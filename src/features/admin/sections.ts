import {
  Activity,
  BadgeIndianRupee,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  CheckSquare,
  DatabaseBackup,
  FileClock,
  FileText,
  Handshake,
  Image,
  Info,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListTree,
  MapPinned,
  Menu,
  PanelBottom,
  PanelsTopLeft,
  Plug,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  Star,
  Undo2,
  UserCog,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Library } from "@/lib/media/types";

type Section = {
  id: string;
  group: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  /** Any one of these opens the screen. Empty means everyone who is signed in. */
  needs: readonly string[];
};
const s = <G extends string>(
  group: G,
  id: string,
  label: string,
  hint: string,
  icon: LucideIcon,
  ...needs: string[]
) => ({ id, group, label, hint, icon, needs }) as const;

const LISTS = ["lists.view", "categories.view", "amenities.view"];

export const SECTIONS = [
  s(
    "Overview",
    "dashboard",
    "Dashboard",
    "What needs attention today",
    LayoutDashboard,
    "dashboard.view",
  ),
  s(
    "Overview",
    "drafts",
    "Drafts and Publishing",
    "Saved work that visitors can't see yet, and planned dates",
    FileClock,
    "dashboard.view",
  ),
  s("Overview", "notifications", "Notifications", "Messages for you", Bell),
  s(
    "Properties",
    "properties",
    "Properties",
    "Add, edit and publish projects",
    Building2,
    "properties.view",
  ),
  s(
    "Properties",
    "featured",
    "Featured and Order",
    "Which properties come first on the homepage",
    Star,
    "properties.view",
  ),
  s(
    "Properties",
    "lists",
    "Property Lists",
    "Types, amenities, places and other choices",
    ListTree,
    ...LISTS,
  ),
  s(
    "Website",
    "website",
    "Website Pages",
    "Every page and section of the site",
    PanelsTopLeft,
    "sections.view",
    "hero.view",
    "header.view",
    "footer.view",
    "business.view",
  ),
  s("Website", "hero", "Hero", "The first screen of the homepage", Layers, "hero.view"),
  s("Website", "header", "Header and Menu", "Logo, menu links and button", Menu, "header.view"),
  s(
    "Website",
    "footer",
    "Footer",
    "Links, office details and copyright line",
    PanelBottom,
    "footer.view",
  ),
  s(
    "Website",
    "business",
    "Business Information",
    "Phone, WhatsApp, address and hours, used across the site",
    Info,
    "business.view",
  ),
  s("Website", "articles", "Articles", "Blogs and guides", FileText, "articles.view"),
  s("Website", "media", "Media Library", "Every image you have added", Image, "media.view"),
  s(
    "Website",
    "embeds",
    "Maps and Embeds",
    "Google Maps, videos and tours in use",
    MapPinned,
    "business.view",
    "properties.view",
    "sections.view",
  ),
  s("Website", "seo", "SEO", "Search results and shared links", Search, "seo.view"),
  s(
    "Website",
    "redirects",
    "Redirects",
    "Send old addresses to the right page",
    Undo2,
    "redirects.view",
  ),
  s("Customers and sales", "leads", "Leads", "Everyone who enquired", UsersRound, "leads.view"),
  s(
    "Customers and sales",
    "customers",
    "Customers",
    "People you do business with",
    Users,
    "customers.view",
  ),
  s(
    "Customers and sales",
    "tasks",
    "Follow-ups and Tasks",
    "What has to be done, and when",
    CheckSquare,
    "tasks.view",
  ),
  s(
    "Customers and sales",
    "visits",
    "Site Visits",
    "Who is seeing which property, and when",
    MapPinned,
    "visits.view",
  ),
  s(
    "Customers and sales",
    "calendar",
    "Calendar",
    "Follow-ups and site visits by day",
    CalendarDays,
    "tasks.view",
    "visits.view",
  ),
  s(
    "Customers and sales",
    "deals",
    "Bookings and Deals",
    "From negotiation to completion",
    Handshake,
    "deals.view",
  ),
  s(
    "Customers and sales",
    "commissions",
    "Commissions",
    "Who earns what on each deal",
    BadgeIndianRupee,
    "commissions.view",
  ),
  s(
    "Customers and sales",
    "reports",
    "Reports",
    "Leads, visits, deals and team figures",
    BarChart3,
    "reports.view",
  ),
  s("Administration", "users", "Users", "Staff accounts and invitations", UserCog, "users.view"),
  s(
    "Administration",
    "roles",
    "Roles and Permissions",
    "What each role may do",
    KeyRound,
    "roles.view",
  ),
  s("Administration", "audit", "Audit Log", "Who changed what, and when", ScrollText, "audit.view"),
  s("Administration", "security", "Security", "Your password and signed-in devices", ShieldCheck),
  s(
    "Administration",
    "integrations",
    "Integrations",
    "Connected services",
    Plug,
    "integrations.view",
  ),
  s(
    "Administration",
    "backups",
    "Backup and Recovery",
    "Copies of your content and records",
    DatabaseBackup,
    "backups.view",
  ),
  s(
    "Administration",
    "health",
    "System Health",
    "Checks that everything works",
    Activity,
    "health.view",
  ),
  s(
    "Administration",
    "settings",
    "Website Settings",
    "Theme switcher, enquiries and sign-in time",
    Settings,
    "settings.view",
  ),
] as const satisfies readonly Section[];

type Group = (typeof SECTIONS)[number]["group"];
export const GROUP_ICONS: Record<Group, LucideIcon> = {
  Overview: LayoutDashboard,
  Properties: Building2,
  Website: PanelsTopLeft,
  "Customers and sales": Handshake,
  Administration: ShieldCheck,
};

export type SectionId = (typeof SECTIONS)[number]["id"];
export const isSection = (v: unknown): v is SectionId => SECTIONS.some((x) => x.id === v);
export const sectionOf = (id: SectionId): Section & { group: Group } =>
  SECTIONS.find((x) => x.id === id)!;

/** Turns "leads:<id>" or "content:hero", as stored with notifications and drafts, into a screen. */
export function linkTarget(link: string): { section: SectionId; id?: string } | null {
  const at = link.indexOf(":");
  const area = at < 0 ? link : link.slice(0, at);
  const id = at < 0 ? "" : link.slice(at + 1);
  if (area === "content" || area === "documents")
    return id.startsWith("seo.")
      ? { section: "seo", id }
      : id === "settings"
        ? { section: "settings" }
        : { section: "website", id };
  return isSection(area) ? { section: area, ...(id ? { id } : {}) } : null;
}

/** Image places whose draft differs from what visitors see. */
export const changedSlots = (library: Library) =>
  [...new Set([...Object.keys(library.draft), ...Object.keys(library.live)])].filter(
    (id) => JSON.stringify(library.draft[id]) !== JSON.stringify(library.live[id]),
  );
