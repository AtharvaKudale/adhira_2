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
  return process.env[name] || undefined;
}

/**
 * local: files on this computer and the sample login, for trying the panel. Refuses to run on a host.
 * supabase: staff accounts, database and storage from Supabase.
 * disabled: no admin panel; the public site shows its built-in photos.
 */
export function adminMode(): "local" | "supabase" | "disabled" {
  const mode = env("ADMIN_MODE");
  const hosted = Boolean(env("VERCEL") || env("CF_PAGES") || env("AWS_LAMBDA_FUNCTION_NAME"));
  if (mode === "local" && !hosted) return "local";
  if (mode === "supabase" && env("SUPABASE_URL") && env("SUPABASE_PUBLISHABLE_KEY"))
    return "supabase";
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
