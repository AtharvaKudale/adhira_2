import { createContext, useContext } from "react";
import type { Photo } from "@/lib/content";
import type { PublishedImages } from "./types";

/** Images published from the admin panel. Empty means the site shows its built-in photos. */
export const SiteImagesContext = createContext<PublishedImages>({});

export function useSiteImages() {
  const published = useContext(SiteImagesContext);
  return {
    one: (slot: string, builtIn: Photo): Photo => published[slot]?.[0] ?? builtIn,
    many: (slot: string, builtIn: Photo[]): Photo[] => published[slot] ?? builtIn,
  };
}
