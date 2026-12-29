import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { BlockList, isIP } from "node:net";
import { AdminError, env } from "./config.server";
import { MAX_UPLOAD_BYTES } from "./types";

const DEFAULT_HOSTS = ["res.cloudinary.com", "images.pexels.com", "images.unsplash.com"];
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 15_000;

/** Exact hostnames images may be imported from. IMAGE_IMPORT_HOSTS adds more, comma-separated. */
export function importHosts(): string[] {
  const extra = (env("IMAGE_IMPORT_HOSTS") ?? "").split(",").map((h) => h.trim().toLowerCase());
  return [...new Set([...DEFAULT_HOSTS, ...extra.filter(Boolean)])];
}

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  blocked.addSubnet(net, bits, "ipv4");
// Only 2000::/3 is public IPv6. Within it, block tunnels and documentation ranges.
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");
for (const [net, bits] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
] as const)
  blocked.addSubnet(net, bits, "ipv6");

export function isPublicAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return !blocked.check(ip, "ipv4");
  if (family === 6) return publicV6.check(ip, "ipv6") && !blocked.check(ip, "ipv6");
  return false;
}

const EXPIRING =
  /^(x-amz-(expires|signature|security-token)|x-goog-(expires|signature)|expires|signature|sig|se|token|oauth_token|__cld_token__|exp|oe|oh)$/i;

/** Rejects anything that is not a lasting HTTPS image address on an approved host. */
export function checkImportUrl(raw: string, hosts = importHosts()): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new AdminError("That is not a valid web address.");
  }
  if (url.protocol === "blob:" || url.protocol === "data:")
    throw new AdminError("That is a temporary browser address. Upload the file instead.");
  if (url.protocol !== "https:")
    throw new AdminError("Only https:// image addresses can be imported.");
  if (url.username || url.password || (url.port && url.port !== "443"))
    throw new AdminError("Image addresses can't contain a login or a port number.");
  if (!hosts.includes(url.hostname.toLowerCase()))
    throw new AdminError(
      `Images can't be imported from ${url.hostname}. Approved sites: ${hosts.join(", ")}.`,
    );
  if ([...url.searchParams.keys()].some((k) => EXPIRING.test(k)))
    throw new AdminError(
      "That link is temporary and will expire. Use a permanent image address, or upload the file.",
    );
  return url;
}

type Resolve = (host: string) => Promise<{ address: string; family: number }[]>;
type Reply = { status: number; location: string | undefined; type: string; body: Buffer };
export type ImportDeps = {
  hosts?: string[];
  resolve?: Resolve;
  /** Makes one HTTPS request to exactly this address, without following redirects. */
  get?: (url: URL, address: { address: string; family: number }) => Promise<Reply>;
};

/** Connects to the address that was just checked, so a second DNS answer can't redirect the request. */
const pinnedGet: NonNullable<ImportDeps["get"]> = (url, pinned) =>
  new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        headers: { accept: "image/webp,image/png,image/jpeg", "user-agent": "image-import" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        agent: false,
        lookup: (_host, options, done) => {
          if (options.all) (done as unknown as (e: null, a: object[]) => void)(null, [pinned]);
          else done(null, pinned.address, pinned.family);
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        const tooLarge = () => {
          req.destroy();
          reject(new AdminError("The image is larger than 20 MB.", 413));
        };
        if (Number(res.headers["content-length"] ?? 0) > MAX_UPLOAD_BYTES) return tooLarge();
        res.on("data", (c: Buffer) => {
          size += c.length;
          if (size > MAX_UPLOAD_BYTES) tooLarge();
          else chunks.push(c);
        });
        res.on("error", reject);
        res.on("end", () =>
          resolve({
            status: res.statusCode ?? 0,
            location: res.headers.location,
            type: res.headers["content-type"] ?? "",
            body: Buffer.concat(chunks),
          }),
        );
      },
    );
    req.on("error", reject);
    req.end();
  });

export async function fetchImage(
  raw: string,
  deps: ImportDeps = {},
): Promise<{ data: Buffer; fileName: string; url: string }> {
  const resolve: Resolve = deps.resolve ?? ((host) => lookup(host, { all: true }));
  const get = deps.get ?? pinnedGet;
  let url = checkImportUrl(raw, deps.hosts);

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let reply: Reply;
    try {
      const addresses = await resolve(url.hostname);
      const first = addresses[0];
      if (!first || addresses.some((a) => !isPublicAddress(a.address)))
        throw new AdminError("That address points to a private network and was blocked.", 403);
      reply = await get(url, first);
    } catch (error) {
      if (error instanceof AdminError) throw error;
      throw new AdminError(
        "The image could not be downloaded. Check the address and try again.",
        502,
      );
    }
    if (reply.status >= 300 && reply.status < 400 && reply.location) {
      url = checkImportUrl(new URL(reply.location, url).href, deps.hosts);
      continue;
    }
    if (reply.status !== 200)
      throw new AdminError(`The website returned an error (${reply.status}) for that image.`, 502);
    if (/text\/html|application\/xhtml/i.test(reply.type))
      throw new AdminError(
        "That address opens a web page, not an image. Copy the address of the image itself.",
        415,
      );
    const name = decodeURIComponent(url.pathname.split("/").pop() || "image")
      .replace(/[^\w.-]+/g, "-")
      .slice(-80);
    return { data: reply.body, fileName: name || "image", url: url.href };
  }
  throw new AdminError("That address redirects too many times.", 502);
}
