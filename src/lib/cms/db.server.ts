import { mkdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { AdminError, adminMode, env } from "@/lib/media/config.server";
import { MIGRATIONS } from "./schema.server";

/** Rows come back as plain JSON: numbers as numbers, times as ISO text. */
export type Row = Record<string, unknown>;
export interface Db {
  /** Runs a statement. Wrap values in $1, $2…; pass objects through `json()`. */
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
  /** All or nothing. Statements inside must use the `tx` it is given. */
  tx<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

/** For `$n::text::jsonb`. The text step stops drivers from encoding the value twice. */
export const json = (v: unknown) => (v === undefined || v === null ? null : JSON.stringify(v));

let open: Promise<Db> | null = null;
let closer: (() => Promise<void>) | null = null;

export function db(): Promise<Db> {
  open ??= connect().catch((error) => {
    open = null;
    throw error;
  });
  return open;
}

/** Only used by tests, to show that data survives a restart. */
export async function closeDb() {
  await closer?.();
  open = null;
  closer = null;
}

async function connect(): Promise<Db> {
  const mode = adminMode();
  if (mode === "disabled") throw new AdminError("The admin panel is not switched on here.", 503);
  const raw = mode === "local" ? await local() : await hosted();
  await migrate(raw);
  const { seed } = await import("./seed.server");
  await seed(raw);
  return raw;
}

/**
 * Test mode: a real Postgres engine that keeps its files in .data/db on this computer. It never
 * reads DATABASE_URL, so testing can't reach the live database.
 */
async function local(): Promise<Db> {
  const dir = env("DB_DIR") ?? ".data/db";
  // Loaded at run time and kept out of the build: hosted sites never use it.
  const load = createRequire(resolve(process.cwd(), "package.json"));
  const { PGlite } = load("@electric-sql/pglite") as typeof import("@electric-sql/pglite");
  if (dir !== "memory://") await mkdir(dirname(resolve(dir)), { recursive: true });
  const pg = await PGlite.create(dir === "memory://" ? dir : resolve(dir));
  closer = () => pg.close();
  type Runner = Pick<typeof pg, "query">;
  const wrap = (on: Runner, inTx: boolean): Db => ({
    query: async <T>(text: string, params: unknown[] = []) =>
      (await on.query<T & object>(text, params)).rows as T[],
    tx: (work) => (inTx ? work(wrap(on, true)) : pg.transaction((t) => work(wrap(t, true)))),
  });
  return wrap(pg, false);
}

async function hosted(): Promise<Db> {
  const url = env("DATABASE_URL");
  if (!url) throw new AdminError("The database is not set up.", 503);
  const { default: postgres } = await import("postgres");
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  const sql = postgres(url, {
    max: 4,
    idle_timeout: 20,
    connect_timeout: 10,
    // Supabase's pooler does not keep prepared statements between queries.
    prepare: false,
    ssl: local ? false : "require",
    onnotice: () => {},
  });
  closer = () => sql.end();
  type Runner = { unsafe: typeof sql.unsafe };
  const wrap = (on: Runner, inTx: boolean): Db => ({
    query: async <T>(text: string, params: unknown[] = []) =>
      [...(await on.unsafe(text, params as never[]))] as T[],
    tx: <T>(work: (tx: Db) => Promise<T>) =>
      inTx ? work(wrap(on, true)) : (sql.begin((t) => work(wrap(t, true))) as Promise<T>),
  });
  return wrap(sql, false);
}

async function migrate(raw: Db) {
  await raw.query("create schema if not exists adhira");
  await raw.query(
    "create table if not exists adhira.migrations (id text primary key, at timestamptz not null default now())",
  );
  const have = async (on: Db) =>
    new Set((await on.query<{ id: string }>("select id from adhira.migrations")).map((r) => r.id));
  const done = await have(raw);
  if (MIGRATIONS.every((m) => done.has(m.id))) return;
  await raw.tx(async (tx) => {
    // Two servers starting together: the second waits, then finds nothing left to do.
    await tx.query("select pg_advisory_xact_lock(7234801)");
    const now = await have(tx);
    for (const m of MIGRATIONS.filter((m) => !now.has(m.id))) {
      for (const statement of split(m.sql)) await tx.query(statement);
      await tx.query("insert into adhira.migrations (id) values ($1)", [m.id]);
    }
  });
}

/** One statement at a time; `$f$ … $f$` function bodies stay whole. */
const split = (sql: string) =>
  sql
    .split(/;\s*\n(?=(?:[^$]|\$(?!f\$)|\$f\$[\s\S]*?\$f\$)*$)/)
    .map((s) => s.trim().replace(/;$/, ""))
    .filter(Boolean);

/** One row as JSON, so both drivers return the same shapes. */
export const asJson = (alias: string, more = "") => `to_jsonb(${alias})${more} as row`;
export const rows = async (on: Db, text: string, params?: unknown[]) =>
  (await on.query<{ row: Row }>(text, params)).map((r) => r.row);
