import { z } from "zod";
import { AdminError } from "@/lib/media/config.server";

export const HEADERS = {
  "cache-control": "private, no-store",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex",
  "referrer-policy": "no-referrer",
};
export const text = (max: number) => z.string().trim().max(max);

export function json(value: unknown, status = 200, cookies: string[] = []) {
  const headers = new Headers({ ...HEADERS, "content-type": "application/json" });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(JSON.stringify(value), { status, headers });
}

export async function body<T>(request: Request, schema: z.ZodType<T>, max = 3_000_000): Promise<T> {
  if (Number(request.headers.get("content-length") ?? 0) > max)
    throw new AdminError("That is too much to save at once.", 413);
  const parsed = schema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const message = issue?.message ?? "";
    const field = String(issue?.path[0] ?? "").replace(/_/g, " ");
    // Our own messages end with a full stop; the library's do not.
    throw new AdminError(
      message.endsWith(".")
        ? message
        : `Some of the details are missing or not valid${field ? `. Check: ${field}` : ""}.`,
    );
  }
  return parsed.data;
}

export const attachment = (data: string, name: string, type: string) =>
  new Response(data, {
    headers: {
      ...HEADERS,
      "content-type": `${type}; charset=utf-8`,
      "content-disposition": `attachment; filename="${name}"`,
    },
  });

/** Browsers send Origin with every write, so a request from another site is refused. */
export function checkOrigin(request: Request) {
  if (request.method === "GET") return;
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host;
  if (!origin || origin === "null" || new URL(origin).host !== host)
    throw new AdminError("Request refused.", 403);
}
