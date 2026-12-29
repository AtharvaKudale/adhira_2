import { categories, siteCopy } from "@/lib/content";
import { env } from "@/lib/media/config.server";
import {
  builtInArticles,
  builtInProperties,
  masterRefs,
  slugify,
  type MasterKind,
} from "./catalog";
import { json, type Db } from "./db.server";
import { DEFAULTS, DOC_KEYS } from "./documents";
import { hashPassword } from "./password.server";
import { DEFAULT_ROLES, SUPER_ADMIN } from "./permissions";
import { importLocalMedia } from "./seed-media.server";

/**
 * Copies the content the site launched with into an empty database. Runs on every start and only
 * adds what has never been there, so it can't undo an edit or bring back something deleted.
 */
export async function seed(raw: Db) {
  await raw.tx(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(7234802)");
    const done = new Set(
      (
        await tx.query<{ key: string }>(
          "select key from adhira.media_state where key like 'seed.%'",
        )
      ).map((r) => r.key),
    );
    const once = async (name: string, work: () => Promise<void>) => {
      if (done.has(`seed.${name}`)) return;
      await work();
      await tx.query("insert into adhira.media_state (key, value) values ($1, 'true')", [
        `seed.${name}`,
      ]);
    };

    // This runs at every server start, so each part is one query: the database can be far away.
    const added = new Set(
      (
        await tx.query<{ id: string }>(
          `insert into adhira.roles (id, name, description, system)
           select r->>'id', r->>'name', r->>'description', true
           from jsonb_array_elements($1::text::jsonb) r on conflict do nothing returning id`,
          [json(DEFAULT_ROLES)],
        )
      ).map((r) => r.id),
    );
    // System roles can't be edited, so they follow the code when a new permission appears.
    const permissions = DEFAULT_ROLES.filter((r) => added.has(r.id) || r.id === SUPER_ADMIN);
    await tx.query(
      `insert into adhira.role_permissions
       select r->>'id', p from jsonb_array_elements($1::text::jsonb) r,
         jsonb_array_elements_text(r->'permissions') p on conflict do nothing`,
      [json(permissions)],
    );

    await tx.query(
      `insert into adhira.documents (id, draft, live, published_at, published_by)
       select d->>'id', d->'data', d->'data', now(), 'Original website'
       from jsonb_array_elements($1::text::jsonb) d on conflict do nothing`,
      [json(DOC_KEYS.map((id) => ({ id, data: DEFAULTS[id] })))],
    );

    await once("catalog", async () => {
      let position = 0;
      const add = (id: string, kind: MasterKind, name: string, filter = false) =>
        tx.query(
          "insert into adhira.master_items (id, kind, name, filter, position) values ($1, $2, $3, $4, $5) on conflict do nothing",
          [id, kind, name, filter, position++],
        );
      for (const c of categories) await add(c.id, "category", c.name);
      for (const s of ["Ongoing", "Pre-Launch"])
        await add(`construction-${slugify(s)}`, "construction", s, true);
      for (const b of ["1 BHK", "2 BHK", "3 BHK", "4 BHK"])
        await add(`bhk-${slugify(b)}`, "bhk", b);
      for (const f of ["Unfurnished", "Semi-furnished", "Fully furnished"])
        await add(`furnishing-${slugify(f)}`, "furnishing", f);
      await add("city-pune", "city", "Pune");
      const waiting: [string, MasterKind, string][] = [];
      const items = builtInProperties((kind, name) => {
        const id = `${kind}-${slugify(name)}`;
        if (!waiting.some(([x]) => x === id)) waiting.push([id, kind, name]);
        return id;
      });
      for (const w of waiting) await add(...w);
      let order = 0;
      for (const p of items) {
        await tx.query(
          `insert into adhira.properties (id, slug, name, status, position, draft, live, published_at, published_by)
           values ($1, $2, $3, 'published', $4, $5::text::jsonb, $5::text::jsonb, now(), 'Original website') on conflict do nothing`,
          [p.id, p.data.slug, p.data.name, order++, json(p.data)],
        );
        for (const item of new Set(masterRefs(p.data)))
          await tx.query(
            "insert into adhira.property_items values ($1, $2) on conflict do nothing",
            [p.id, item],
          );
      }
      order = 0;
      for (const a of builtInArticles(siteCopy.guideTitles))
        await tx.query(
          `insert into adhira.articles (id, slug, name, status, position, draft, live, published_at, published_by)
           values ($1, $1, $2, 'published', $3, $4::text::jsonb, $4::text::jsonb, now(), 'Original website') on conflict do nothing`,
          [a.id, a.data.title, order++, json(a.data)],
        );
    });

    await once("media", () => importLocalMedia(tx));

    // The sample login for trying the panel. Local test mode only.
    const email = env("ADMIN_LOCAL_EMAIL");
    const password = env("ADMIN_LOCAL_PASSWORD");
    if (env("ADMIN_MODE") === "local" && email && password)
      await once("owner", async () => {
        const [user] = await tx.query<{ id: string }>(
          "insert into adhira.users (name, email, password_hash, status) values ('Test owner', $1, $2, 'active') returning id",
          [email.trim().toLowerCase(), await hashPassword(password)],
        );
        await tx.query("insert into adhira.user_roles values ($1, $2)", [user!.id, SUPER_ADMIN]);
      });
  });
}
