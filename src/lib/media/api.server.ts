import { z } from "zod";
import { clearCookies, currentStaff, login, rateLimit, sampleLogin } from "./auth.server";
import { AdminError, adminMode } from "./config.server";
import { MediaService } from "./service.server";
import { PROFILE_IDS, type Session } from "./types";

const HEADERS = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex",
};

const text = (max: number) => z.string().trim().max(max);
const profile = z.enum(PROFILE_IDS as [(typeof PROFILE_IDS)[number], ...typeof PROFILE_IDS]);
const describe = z.object({ alt: text(300), caption: text(300) });
const placement = z.object({
  mediaId: z.uuid(),
  alt: text(300),
  caption: text(300),
  sitePhoto: z.boolean(),
});

function json(value: unknown, status = 200, cookies: string[] = []) {
  const headers = new Headers({ ...HEADERS, "content-type": "application/json" });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(JSON.stringify(value), { status, headers });
}

async function body<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) throw new AdminError("Some of the details are missing or not valid.");
  return parsed.data;
}

/** Browsers send Origin with every write, so a request from another site is refused. */
function checkOrigin(request: Request) {
  if (request.method === "GET") return;
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host;
  if (!origin || new URL(origin).host !== host) throw new AdminError("Request refused.", 403);
}

const isLocalhost = (request: Request) =>
  /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(request.url).hostname);

export async function handleAdmin(request: Request): Promise<Response> {
  try {
    checkOrigin(request);
    return await route(request);
  } catch (error) {
    if (error instanceof AdminError) return json({ error: error.message }, error.status);
    console.error(error);
    return json({ error: "Something went wrong. Nothing was changed." }, 500);
  }
}

async function route(request: Request): Promise<Response> {
  const [area = "", id = "", action = ""] = new URL(request.url).pathname
    .replace(/^\/api\/admin\/?/, "")
    .split("/");
  const at = `${request.method} ${area}`;
  const mode = adminMode();

  if (at === "GET session") {
    const staff = await currentStaff(request);
    const session: Session = {
      mode,
      email: staff?.email ?? null,
      sample: isLocalhost(request) ? sampleLogin() : null,
    };
    return json(session, 200, staff?.cookies);
  }
  if (mode === "disabled") throw new AdminError("The admin panel is not switched on here.", 503);
  if (at === "POST login") {
    rateLimit(
      `login:${request.headers.get("x-forwarded-for")?.split(",")[0] ?? "local"}`,
      10,
      15 * 60_000,
    );
    const { email, password } = await body(
      request,
      z.object({ email: text(200), password: z.string().max(200) }),
    );
    const staff = await login(request, email, password);
    return json({ email: staff.email }, 200, staff.cookies);
  }
  if (at === "POST logout") return json({ ok: true }, 200, clearCookies(request));

  const staff = await currentStaff(request);
  if (!staff) throw new AdminError("Sign in to continue.", 401);
  const media = new MediaService(staff.store, staff.email);
  const ok = (value: unknown = { ok: true }) => json(value, 200, staff.cookies);

  switch (at) {
    case "GET library":
      return ok(await media.library());
    case "GET file": {
      const file = await media.file(id, action);
      if (!file) throw new AdminError("That file does not exist.", 404);
      const download = new URL(request.url).searchParams.has("download");
      return new Response(new Uint8Array(file.data), {
        headers: {
          ...HEADERS,
          "content-type": file.type,
          "content-security-policy": "default-src 'none'; sandbox",
          "content-disposition": `${download ? "attachment" : "inline"}; filename="${file.name.replace(/[^\w.-]+/g, "-")}"`,
        },
      });
    }
    case "POST uploads": {
      if (action === "process") {
        return ok(await media.process(id));
      }
      rateLimit(`upload:${staff.email}`, 120, 10 * 60_000);
      const b = await body(
        request,
        describe.extend({ fileName: text(255).min(1), size: z.number().int().positive(), profile }),
      );
      return ok(
        await media.startUpload(b.fileName, b.size, b.profile, { alt: b.alt, caption: b.caption }),
      );
    }
    case "PUT uploads":
      await media.receive(id, request);
      return ok();
    case "POST import": {
      rateLimit(`import:${staff.email}`, 30, 10 * 60_000);
      const b = await body(request, z.object({ url: text(2000).min(1), profile }));
      return ok(await media.importUrl(b.url, b.profile));
    }
    case "PATCH assets":
      return ok(await media.describe(id, await body(request, describe)));
    case "POST assets": {
      if (action === "replace") {
        const { newId } = await body(request, z.object({ newId: z.uuid() }));
        return ok({ slots: await media.replace(id, newId) });
      }
      if (action === "archive" || action === "restore")
        return ok(await media.setArchived(id, action === "archive"));
      break;
    }
    case "DELETE assets":
      await media.remove(id, (await body(request, z.object({ confirm: z.string() }))).confirm);
      return ok();
    case "PUT slots":
      await media.place(
        id,
        (await body(request, z.object({ items: z.array(placement).max(40).nullable() }))).items,
      );
      return ok();
    case "POST publish":
      await media.publish();
      return ok();
    case "POST revisions":
      await media.restoreRevision(id);
      return ok();
  }
  throw new AdminError("Not found.", 404);
}

/** Serves published images in local mode. Hosted sites use the storage provider's own addresses. */
export async function serveLocalMedia(request: Request): Promise<Response> {
  const { LocalStore } = await import("./store.server");
  const key = new URL(request.url).pathname.replace(/^\/media\//, "");
  let data: Buffer | null = null;
  try {
    data =
      adminMode() === "local" && key.endsWith(".webp")
        ? await new LocalStore().get("public", key)
        : null;
  } catch {
    // An invalid name is simply not found.
  }
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "content-type": "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
