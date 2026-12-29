// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { db } from "@/lib/cms/db.server";
import { finishGoogle, startGoogle } from "@/lib/cms/google.server";
import { call, ORIGIN } from "./media-helper";

type Reply = { email?: string; verified?: boolean; method?: string; provider?: string };
const calls: { url: string; body: string }[] = [];
const google = ({ email, verified = true, method = "oauth", provider = "google" }: Reply) =>
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    calls.push({ url, body: String(init.body ?? "") });
    if (!url.includes("/token")) return new Response(null, { status: 204 });
    if (!email) return new Response("{}", { status: 400 });
    const claims = Buffer.from(JSON.stringify({ amr: [{ method }] })).toString("base64url");
    return Response.json({
      access_token: `a.${claims}.c`,
      user: { identities: [{ provider, identity_data: { email, email_verified: verified } }] },
    });
  });
const back = async (query = "code=abc", cookie = "adhira_google=verifier") =>
  finishGoogle(
    await db(),
    new Request(`${ORIGIN}/api/admin/google/callback?${query}`, { headers: { cookie } }),
  );
const session = (r: Response) =>
  /adhira_admin=[^;]+/.exec(r.headers.get("set-cookie") ?? "")?.[0] ?? "";

beforeEach(async () => {
  await db();
  Object.assign(process.env, {
    ADMIN_MODE: "database",
    DATABASE_URL: "unused",
    SUPABASE_URL: "https://auth.test",
    SUPABASE_PUBLISHABLE_KEY: "public",
  });
  calls.length = 0;
});
afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(process.env, { ADMIN_MODE: "local", DATABASE_URL: "", SUPABASE_URL: "" });
});

it("sends the browser to Google with a secret only this browser holds", async () => {
  const r = await startGoogle(
    await db(),
    new Request(`${ORIGIN}/api/admin/google`, { headers: { host: "localhost:8080" } }),
  );
  const to = new URL(r.headers.get("location")!);
  expect(to.origin).toBe("https://auth.test");
  expect(to.searchParams.get("redirect_to")).toBe(`${ORIGIN}/api/admin/google/callback`);
  const secret = /adhira_google=([^;]+)/.exec(r.headers.get("set-cookie")!)![1]!;
  expect(r.headers.get("set-cookie")).toContain("HttpOnly");
  expect(to.toString()).not.toContain(secret);
});

it("lets in staff only, by the address Google confirmed", async () => {
  google({ email: "Tester@adhira.test" });
  const r = await back();
  expect(r.headers.get("location")).toBe("/admin");
  const me = await (await call("session", "GET", undefined, { cookie: session(r) })).json();
  expect(me.user.email).toBe("tester@adhira.test");

  for (const reply of [
    { email: "stranger@gmail.test" },
    { email: "tester@adhira.test", verified: false },
    { email: "tester@adhira.test", method: "otp" },
    { email: "tester@adhira.test", provider: "email" },
    {},
  ]) {
    google(reply);
    const refused = await back();
    expect(refused.headers.get("location")).toMatch(/^\/admin\?google=(unknown|failed)$/);
    expect(session(refused)).toBe("");
  }
});

it("refuses an answer that did not start in this browser", async () => {
  google({ email: "tester@adhira.test" });
  expect(session(await back("code=abc", ""))).toBe("");
  expect(calls).toHaveLength(0);
  expect(
    (await back("error=x&error_description=Signups+not+allowed")).headers.get("location"),
  ).toBe("/admin?google=unknown");
});

it("activates an invited person, and never a suspended one", async () => {
  const on = await db();
  await on.query(
    "insert into adhira.users (name, email) values ('New', 'new@adhira.test'), ('Gone', 'gone@adhira.test')",
  );
  await on.query("update adhira.users set status = 'suspended' where email = 'gone@adhira.test'");
  google({ email: "new@adhira.test" });
  expect(session(await back())).not.toBe("");
  const [u] = await on.query<{ status: string }>(
    "select status from adhira.users where email = 'new@adhira.test'",
  );
  expect(u!.status).toBe("active");
  google({ email: "gone@adhira.test" });
  expect(session(await back())).toBe("");
});
