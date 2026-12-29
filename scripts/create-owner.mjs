/**
 * Creates the first Super Admin of a hosted website and prints a one-time link for choosing a
 * password. Run it on your own computer:
 *   node scripts/create-owner.mjs "Full name" name@example.com https://your-site.example
 * It reads DATABASE_URL from .env.local. Nothing secret is printed except the link itself.
 */
import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import postgres from "postgres";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const [name, email, site = "http://localhost:8080"] = process.argv.slice(2);
const url = process.env.DATABASE_URL;
const stop = (message) => {
  console.error(message);
  process.exit(1);
};
if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? ""))
  stop('Use: node scripts/create-owner.mjs "Full name" name@example.com https://your-site.example');
if (!url) stop("DATABASE_URL is not set in .env.local.");

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
const sql = postgres(url, {
  max: 1,
  prepare: false,
  ssl: local ? false : "require",
  onnotice: () => {},
});
try {
  const [ready] = await sql`select to_regclass('adhira.users') is not null as yes`;
  if (!ready.yes)
    stop("Open the website once with ADMIN_MODE=database first, so the tables are created.");
  const token = randomBytes(32).toString("base64url");
  await sql.begin(async (tx) => {
    const owners =
      await tx`select 1 from adhira.users u join adhira.user_roles r on r.user_id = u.id
      where r.role_id = 'super-admin' and u.status = 'active'`;
    if (owners.length)
      throw new Error("There already is an active Super Admin. Ask them for an invitation.");
    let [user] = await tx`select id from adhira.users where lower(email) = ${email.toLowerCase()}`;
    user ??= (
      await tx`insert into adhira.users (name, email, created_by) values (${name}, ${email.toLowerCase()}, 'Setup') returning id`
    )[0];
    await tx`insert into adhira.user_roles values (${user.id}, 'super-admin') on conflict do nothing`;
    await tx`update adhira.access_links set used_at = now() where user_id = ${user.id} and used_at is null`;
    await tx`insert into adhira.access_links (token_hash, user_id, kind, created_by, expires_at)
      values (${createHash("sha256").update(token).digest("hex")}, ${user.id}, 'invite', 'Setup', now() + interval '24 hours')`;
    await tx`insert into adhira.audit_logs (actor, action, resource, record_id, summary)
      values ('Setup', 'created', 'users', ${user.id}, 'Created the first Super Admin')`;
  });
  console.log(
    `Open this link within 24 hours to choose a password. It works once.\n${site.replace(/\/+$/, "")}/admin?welcome=${token}`,
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : "It did not work.");
  process.exitCode = 1;
} finally {
  await sql.end();
}
