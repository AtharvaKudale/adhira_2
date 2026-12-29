import { createHash } from "node:crypto";
import { AdminError, adminMode, env } from "@/lib/media/config.server";
import { audit, cookie, Actor, ipOf, isHttps, limit, startSession } from "./auth.server";
import type { Db } from "./db.server";
import { HEADERS } from "./http.server";
import { newToken } from "./password.server";

/**
 * "Sign in with Google" through Supabase Auth. Google only proves who someone is: people who are
 * not on the staff list get no access, and roles always come from our own tables.
 */
const COOKIE = "adhira_google";
const PATH = "/api/admin/google";

const settings = () => {
  const base = env("SUPABASE_URL");
  const key = env("SUPABASE_PUBLISHABLE_KEY");
  return adminMode() === "database" && base && key ? { base, key } : null;
};
export const googleOn = () => settings() !== null;

const verifierCookie = (request: Request, value: string, seconds: number) =>
  `${COOKIE}=${value}; Path=${PATH}; HttpOnly; SameSite=Lax; Max-Age=${seconds}${isHttps(request) ? "; Secure" : ""}`;

function leave(location: string, cookies: string[]) {
  const headers = new Headers({ ...HEADERS, location });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(null, { status: 303, headers });
}

/** Step 1: to Google. The secret in the cookie ties the answer to this browser. */
export async function startGoogle(on: Db, request: Request) {
  const s = settings();
  if (!s) throw new AdminError("Google sign-in is not set up.", 404);
  await limit(on, `google:${ipOf(request)}`, 30, 15);
  const verifier = newToken();
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const to = new URL("/auth/v1/authorize", s.base);
  to.search = new URLSearchParams({
    provider: "google",
    redirect_to: `${isHttps(request) ? "https" : "http"}://${host}${PATH}/callback`,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "s256",
    prompt: "select_account",
  }).toString();
  return leave(to.toString(), [verifierCookie(request, verifier, 600)]);
}

type Answer = {
  access_token?: string;
  user?: {
    identities?: {
      provider: string;
      identity_data?: { email?: string; email_verified?: boolean };
    }[];
  };
};

/** The address Google confirmed, or null. */
async function googleEmail(code: string, verifier: string) {
  const s = settings()!;
  const headers = { apikey: s.key, "content-type": "application/json" };
  const res = await fetch(`${s.base}/auth/v1/token?grant_type=pkce`, {
    method: "POST",
    headers,
    body: JSON.stringify({ auth_code: code, code_verifier: verifier }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) return null;
  const { access_token: token, user } = (await res.json()) as Answer;
  if (!token) return null;
  // We keep our own session, so the one at Supabase is closed at once.
  await fetch(`${s.base}/auth/v1/logout?scope=local`, {
    method: "POST",
    headers: { ...headers, authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
  const claims = JSON.parse(
    Buffer.from(token.split(".")[1] ?? "", "base64url").toString() || "{}",
  ) as { amr?: { method: string }[] };
  if (!claims.amr?.some((a) => a.method === "oauth")) return null;
  const google = user?.identities?.find((i) => i.provider === "google")?.identity_data;
  return google?.email && google.email_verified === true ? google.email.toLowerCase() : null;
}

/** Step 2: back from Google. */
export async function finishGoogle(on: Db, request: Request) {
  const done = verifierCookie(request, "", 0);
  const back = (why: "failed" | "unknown") => leave(`/admin?google=${why}`, [done]);
  if (!settings()) return back("failed");
  await limit(on, `google-back:${ipOf(request)}`, 30, 15);
  const params = new URL(request.url).searchParams;
  const code = params.get("code");
  const verifier = cookie(request, COOKIE);
  if (!code || !verifier)
    // Supabase refuses addresses it does not know, because sign-ups are switched off there.
    return back(/signup/i.test(params.get("error_description") ?? "") ? "unknown" : "failed");
  const email = await googleEmail(code.slice(0, 200), verifier).catch(() => null);
  if (!email) return back("failed");
  const [u] = await on.query<{ id: string; status: string }>(
    "select id::text, status from adhira.users where lower(email) = $1",
    [email],
  );
  const guest = new Actor(u?.id ?? "", email.slice(0, 200), "", [], new Set(), ipOf(request));
  if (!u || !["active", "invited"].includes(u.status)) {
    await audit(on, guest, "sign-in failed", "users", u?.id ?? "", "Google sign-in refused");
    return back("unknown");
  }
  return on.tx(async (tx) => {
    // Google has shown that an invited person owns the address, which is what the link is for.
    if (u.status === "invited") {
      await tx.query(
        "update adhira.users set status = 'active', updated_at = now() where id = $1::text::uuid and status = 'invited'",
        [u.id],
      );
      await tx.query(
        "update adhira.access_links set used_at = now() where user_id = $1::text::uuid and used_at is null",
        [u.id],
      );
      await audit(tx, guest, "activated", "users", u.id, "Accepted the invitation with Google");
    }
    const session = await startSession(tx, request, u.id);
    await audit(tx, guest, "sign-in", "users", u.id, "Signed in with Google");
    return leave("/admin", [done, session]);
  });
}

/**
 * Sign-ups are off in Supabase, so it has to know a colleague's address before Google works for
 * them. Failing here must not stop the invitation: the link still works.
 */
export async function allowGoogle(email: string) {
  const s = settings();
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!s || !key) return;
  await fetch(`${s.base}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ email, email_confirm: true }),
    signal: AbortSignal.timeout(10_000),
  }).then(
    // 422: already known.
    (r) => r.ok || r.status === 422 || console.error("Google sign-in not prepared:", r.status),
    () => console.error("Google sign-in could not be prepared for a new user."),
  );
}
