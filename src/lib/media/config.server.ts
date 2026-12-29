import { existsSync } from "node:fs";

let loaded = false;

/** Reads a server setting. `.env.local` is only present on a developer's machine. */
export function env(name: string): string | undefined {
  if (!loaded) {
    loaded = true;
    try {
      if (existsSync(".env.local")) process.loadEnvFile(".env.local");
    } catch {
      // No filesystem on this host: settings come from the environment itself.
    }
  }
  // Values copied from a file into a host's settings often bring a quote or a space along.
  return process.env[name]?.trim().replace(/^["']+|["']+$/g, "") || undefined;
}

/**
 * local: a database and files on this computer, for trying the panel. Refuses to run on a host.
 * database: Postgres at DATABASE_URL, with files in Supabase Storage.
 * disabled: no admin panel; the public site shows the content it launched with.
 */
export function adminMode(): "local" | "database" | "disabled" {
  const mode = env("ADMIN_MODE");
  const hosted = Boolean(env("VERCEL") || env("CF_PAGES") || env("AWS_LAMBDA_FUNCTION_NAME"));
  if (mode === "local" && !hosted) return "local";
  if (mode === "database" && env("DATABASE_URL")) return "database";
  return "disabled";
}

/** An error whose message is safe and useful to show to the admin. */
export class AdminError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
  }
}
