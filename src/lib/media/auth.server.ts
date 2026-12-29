import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { AdminError, adminMode, env } from "./config.server";
import { LocalStore, SupabaseStore, type Store } from "./store.server";

const COOKIE = "adhira_admin";
const REFRESH = "adhira_admin_refresh";
const LOCAL_HOURS = 12;
const EDITOR_ROLES = ["SUPER_ADMIN", "EDITOR"];

/** Signs local sessions. Restarting the server signs everyone out, which is fine for a test login. */
const localSecret = randomBytes(32);

export type Staff = { email: string; store: Store; cookies: string[] };

const equal = (a: string, b: string) => {
  const h = (s: string) => createHmac("sha256", localSecret).update(s).digest();
  return timingSafeEqual(h(a), h(b));
};

function cookie(request: Request, name: string) {
  const found = (request.headers.get("cookie") ?? "")
    .split(/;\s*/)
    .find((c) => c.startsWith(`${name}=`));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : null;
}

function setCookie(request: Request, name: string, value: string, seconds: number) {
  const https =
    new URL(request.url).protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  return `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${seconds}${https ? "; Secure" : ""}`;
}

export const clearCookies = (request: Request) =>
  [COOKIE, REFRESH].map((n) => setCookie(request, n, "", 0));

export function sampleLogin() {
  const email = env("ADMIN_LOCAL_EMAIL");
  const password = env("ADMIN_LOCAL_PASSWORD");
  return adminMode() === "local" && email && password ? { email, password } : null;
}

function supabase(path: string, init: RequestInit & { token?: string }) {
  const headers = new Headers(init.headers);
  headers.set("apikey", env("SUPABASE_PUBLISHABLE_KEY") ?? "");
  if (init.token) headers.set("authorization", `Bearer ${init.token}`);
  if (init.body) headers.set("content-type", "application/json");
  return fetch(env("SUPABASE_URL") + path, {
    ...init,
    headers,
    signal: AbortSignal.timeout(10_000),
  });
}

type Tokens = { access_token: string; refresh_token: string; expires_in: number };

const tokenCookies = (request: Request, t: Tokens) => [
  setCookie(request, COOKIE, t.access_token, t.expires_in),
  setCookie(request, REFRESH, t.refresh_token, 60 * 60 * 24 * 7),
];

/** Returns the email only for an active staff member who may edit images. */
async function editorEmail(token: string): Promise<string | null> {
  const user = await supabase("/auth/v1/user", { token });
  if (!user.ok) return null;
  const { id } = (await user.json()) as { id: string };
  const res = await supabase(`/rest/v1/profiles?select=email,role,is_active&id=eq.${id}`, {
    token,
  });
  const [profile] = res.ok
    ? ((await res.json()) as { email: string; role: string; is_active: boolean }[])
    : [];
  return profile?.is_active && EDITOR_ROLES.includes(profile.role) ? profile.email : null;
}

export async function login(request: Request, email: string, password: string): Promise<Staff> {
  const wrong = new AdminError("That email or password is not right.", 401);
  if (adminMode() === "local") {
    const sample = sampleLogin();
    if (
      !sample ||
      !equal(email.trim().toLowerCase(), sample.email.toLowerCase()) ||
      !equal(password, sample.password)
    )
      throw wrong;
    const payload = Buffer.from(
      JSON.stringify({ email: sample.email, until: Date.now() + LOCAL_HOURS * 3_600_000 }),
    ).toString("base64url");
    const mac = createHmac("sha256", localSecret).update(payload).digest("base64url");
    return {
      email: sample.email,
      store: new LocalStore(),
      cookies: [setCookie(request, COOKIE, `${payload}.${mac}`, LOCAL_HOURS * 3600)],
    };
  }
  const res = await supabase("/auth/v1/token?grant_type=password", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw wrong;
  const tokens = (await res.json()) as Tokens;
  const allowed = await editorEmail(tokens.access_token);
  if (!allowed) throw new AdminError("This account can't edit website images.", 403);
  return {
    email: allowed,
    store: new SupabaseStore(tokens.access_token),
    cookies: tokenCookies(request, tokens),
  };
}

export async function currentStaff(request: Request): Promise<Staff | null> {
  const mode = adminMode();
  const token = cookie(request, COOKIE);
  if (mode === "local") {
    const [payload, mac] = token?.split(".") ?? [];
    if (
      !payload ||
      !mac ||
      !equal(mac, createHmac("sha256", localSecret).update(payload).digest("base64url"))
    )
      return null;
    const { email, until } = JSON.parse(Buffer.from(payload, "base64url").toString()) as {
      email: string;
      until: number;
    };
    return until > Date.now() ? { email, store: new LocalStore(), cookies: [] } : null;
  }
  if (mode === "disabled") return null;
  const email = token ? await editorEmail(token) : null;
  if (token && email) return { email, store: new SupabaseStore(token), cookies: [] };
  const refresh = cookie(request, REFRESH);
  if (!refresh) return null;
  const res = await supabase("/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    body: JSON.stringify({ refresh_token: refresh }),
  });
  if (!res.ok) return null;
  const tokens = (await res.json()) as Tokens;
  const again = await editorEmail(tokens.access_token);
  return again
    ? {
        email: again,
        store: new SupabaseStore(tokens.access_token),
        cookies: tokenCookies(request, tokens),
      }
    : null;
}

const hits = new Map<string, number[]>();

/** Per server instance. Supabase also limits sign-in attempts across all instances. */
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
  if (recent.length >= max)
    throw new AdminError("Too many attempts. Wait a few minutes and try again.", 429);
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5_000) hits.clear();
}
