import {
  Building2,
  GalleryHorizontalEnd,
  History,
  Image,
  Layers,
  LayoutDashboard,
  PanelsTopLeft,
} from "lucide-react";
import { slots } from "@/lib/media/slots";
import type { Library } from "@/lib/media/types";

export const SECTIONS = [
  {
    id: "dashboard",
    label: "Dashboard",
    title: "Dashboard Overview",
    hint: "What is on the website now",
    icon: LayoutDashboard,
  },
  {
    id: "hero",
    label: "Hero Banners",
    title: "Hero Banners",
    hint: "The large photos at the top of the homepage",
    icon: Layers,
  },
  {
    id: "projects",
    label: "Projects",
    title: "Projects",
    hint: "Cover photos, plans and galleries",
    icon: Building2,
  },
  {
    id: "gallery",
    label: "Gallery",
    title: "Gallery",
    hint: "The photo gallery on the homepage",
    icon: GalleryHorizontalEnd,
  },
  {
    id: "pages",
    label: "Page Images",
    title: "Page Images",
    hint: "About photo, domains and logo",
    icon: PanelsTopLeft,
  },
  {
    id: "media",
    label: "Media Library",
    title: "Media Library",
    hint: "Every image you have added",
    icon: Image,
  },
  {
    id: "history",
    label: "Saved Versions",
    title: "Saved Versions",
    hint: "Go back to an earlier set of images",
    icon: History,
  },
] as const;

export type SectionId = (typeof SECTIONS)[number]["id"];

export const isSection = (v: unknown): v is SectionId => SECTIONS.some((s) => s.id === v);

/** Places whose draft differs from what visitors see. */
export const changedSlots = (library: Library) =>
  slots.filter((s) => JSON.stringify(library.draft[s.id]) !== JSON.stringify(library.live[s.id]));
