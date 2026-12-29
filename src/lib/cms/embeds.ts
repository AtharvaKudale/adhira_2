/** Outside content that may be shown in a frame. Only an address is ever kept, never HTML. */
type Provider = { name: string; match: (u: URL) => string | null };

const isMaps = (u: URL) =>
  /^(www\.)?google\.(com|co\.in)$/.test(u.hostname) || u.hostname === "maps.google.com";

const PROVIDERS: Record<string, Provider> = {
  maps: {
    name: "Google Maps",
    match: (u) =>
      isMaps(u) &&
      (/^\/maps\/(d\/)?(u\/\d\/)?embed/.test(u.pathname) ||
        u.searchParams.get("output") === "embed")
        ? u.href
        : null,
  },
  youtube: {
    name: "YouTube",
    match: (u) => {
      const host = u.hostname.replace(/^(www|m)\./, "");
      const id =
        host === "youtu.be"
          ? u.pathname.slice(1)
          : host === "youtube.com" || host === "youtube-nocookie.com"
            ? (u.searchParams.get("v") ?? /^\/(?:embed|shorts)\/([\w-]+)/.exec(u.pathname)?.[1])
            : null;
      return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    },
  },
  forms: {
    name: "Google Forms",
    match: (u) =>
      u.hostname === "docs.google.com" && /^\/forms\/d\/e\/[\w-]+\/viewform$/.test(u.pathname)
        ? `${u.origin}${u.pathname}?embedded=true`
        : null,
  },
  drive: {
    name: "Google Drive preview",
    match: (u) => {
      const id = u.hostname === "drive.google.com" && /^\/file\/d\/([\w-]+)/.exec(u.pathname)?.[1];
      return id ? `https://drive.google.com/file/d/${id}/preview` : null;
    },
  },
  docs: {
    name: "Google Docs or Sheets preview",
    match: (u) => {
      const m =
        u.hostname === "docs.google.com" &&
        /^\/(document|spreadsheets|presentation)\/d\/((?:e\/)?[\w-]+)/.exec(u.pathname);
      return m ? `https://docs.google.com/${m[1]}/d/${m[2]}/preview` : null;
    },
  },
  calendar: {
    name: "Google Calendar",
    match: (u) =>
      u.hostname === "calendar.google.com" && u.pathname === "/calendar/embed" ? u.href : null,
  },
  tour: {
    name: "Matterport or Kuula tour",
    match: (u) =>
      (u.hostname === "my.matterport.com" && u.pathname === "/show/" && u.searchParams.has("m")) ||
      (u.hostname === "kuula.co" && /^\/share\/[\w/-]+$/.test(u.pathname))
        ? u.href
        : null,
  },
};

export const EMBED_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(PROVIDERS).map(([k, p]) => [k, p.name]),
);

/** Accepts an address, or a pasted <iframe> from which only the address is taken. */
export function embedSrc(input: string, allowed?: readonly string[]): string | null {
  const text = input.trim();
  const raw = text.startsWith("<")
    ? /^<iframe\b[^>]*?\ssrc\s*=\s*["']([^"']+)["']/i.exec(text)?.[1]?.replaceAll("&amp;", "&")
    : text;
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  for (const [key, p] of Object.entries(PROVIDERS)) {
    if (allowed && !allowed.includes(key)) continue;
    const src = p.match(url);
    if (src) return src;
  }
  return null;
}

/** The map frame the website already uses, for a place name or a chosen embed. */
export const mapFrame = (query: string, embed: string) =>
  embed || `https://www.google.com/maps?q=${encodeURIComponent(query)}&z=12&output=embed`;
export const mapSearch = (query: string, url: string) =>
  url || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
export const mapDirections = (query: string, url: string) =>
  url || `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(query)}`;
