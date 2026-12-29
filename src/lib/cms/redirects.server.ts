import { adminMode } from "@/lib/media/config.server";
import { db } from "./db.server";

const SKIP = /^\/(api|admin|media|assets|_server|_serverFn|@|node_modules|src)|\.\w{2,5}$/;

/** Old addresses are answered before the page is built. Never stops a page if the database is down. */
export async function redirectFor(request: Request): Promise<Response | null> {
  if (request.method !== "GET" || adminMode() === "disabled") return null;
  const url = new URL(request.url);
  if (SKIP.test(url.pathname) || (url.pathname === "/" && !url.search)) return null;
  try {
    const on = await db();
    const path = url.pathname.replace(/\/+$/, "") || "/";
    const project = path === "/" ? url.searchParams.get("project") : null;
    if (path === "/" && !project) return null;
    const source = project ? `/?project=${project}` : path;
    const [r] = await on.query<{ target: string; kind: number }>(
      "update adhira.redirects set hits = hits + 1 where source = $1 and active and deleted_at is null and archived_at is null returning target, kind",
      [source],
    );
    return r
      ? new Response(null, {
          status: r.kind,
          headers: { location: r.target, "cache-control": "no-cache" },
        })
      : null;
  } catch {
    return null;
  }
}

/** Remembers addresses people opened that don't exist, for the broken link report. */
export async function noteMissing(request: Request) {
  const url = new URL(request.url);
  if (request.method !== "GET" || adminMode() === "disabled" || SKIP.test(url.pathname)) return;
  const project = url.pathname === "/" ? url.searchParams.get("project") : null;
  const path = (project ? `/?project=${project}` : url.pathname).slice(0, 200);
  try {
    const on = await db();
    await on.query(
      `insert into adhira.missing_pages (path) select $1 where (select count(*) from adhira.missing_pages) < 1000 or exists (select 1 from adhira.missing_pages where path = $1)
       on conflict (path) do update set hits = missing_pages.hits + 1, last_at = now()`,
      [path],
    );
  } catch {
    // Only a report. The visitor still gets the "not found" page.
  }
}
