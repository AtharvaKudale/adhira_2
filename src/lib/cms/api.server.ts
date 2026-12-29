import { z } from "zod";
import { mediaRoute } from "@/lib/media/api.server";
import { AdminError, adminMode } from "@/lib/media/config.server";
import type { Session } from "@/lib/media/types";
import {
  changePassword,
  currentActor,
  limit,
  linkOwner,
  login,
  logout,
  sampleLogin,
  sessionCookie,
  useLink as acceptLink,
  ipOf,
  type Actor,
} from "./auth.server";
import {
  addActivity,
  board,
  bulk,
  calendar,
  convertLead,
  matches,
  mergeLeads,
  moveStage,
  NOTE_KINDS,
  profile,
  setShortlist,
} from "./crm.server";
import { rows, asJson, db, type Db } from "./db.server";
import { addFile, listFiles, OWNERS, readFile, removeFile } from "./files.server";
import { attachment, body, checkOrigin, HEADERS, json, text } from "./http.server";
import { allowGoogle, finishGoogle, googleOn, startGoogle } from "./google.server";
import { readState } from "./media-store.server";
import { remind } from "./notify.server";
import {
  endSessions,
  inviteUser,
  listRoles,
  listUsers,
  resetLink,
  roleAction,
  roleInput,
  saveRole,
  setUserStatus,
  updateUser,
  USER_STATUS,
  userInput,
} from "./people.server";
import {
  cancelSchedule,
  createEntry,
  discardDraft,
  ENTRY_ACTIONS,
  entryAction,
  isKind,
  listRevisions,
  load,
  publish,
  reorder,
  restoreRevision,
  runDue,
  saveDraft,
  schedule,
  setFlags,
  slotsOf,
  type Kind,
} from "./publish.server";
import {
  act,
  exportCsv,
  list,
  options,
  open,
  RECORD_ACTIONS,
  reorderList,
  save,
  type Query,
} from "./records.server";
import { dashboard, drafts, report, reportCsv, reportList, scheduled } from "./reports.server";
import {
  auditCsv,
  auditLog,
  contentOverview,
  createBackup,
  downloadBackup,
  embeds,
  health,
  integrations,
  listBackups,
  markRead,
  notifications,
  restoreBackup,
  security,
  seoReport,
} from "./system.server";
import { DOCS, type DocKey } from "./documents";
import { exportProperties, importFile } from "./transfer.server";

const isLocalhost = (request: Request) =>
  /^(localhost|127\.0\.0\.1|\[::1\])$/.test(new URL(request.url).hostname);
const ids = z.array(z.string().max(100)).min(1).max(500);
const when = z.iso.datetime({ offset: true }).nullable();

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
  const url = new URL(request.url);
  const parts = url.pathname
    .replace(/^\/api\/admin\/?/, "")
    .split("/")
    .map(decodeURIComponent);
  const at = `${request.method} ${parts[0] ?? ""}`;
  const mode = adminMode();
  const sample = isLocalhost(request) ? sampleLogin() : null;

  if (mode === "disabled") {
    if (at === "GET session")
      return json({ mode, user: null, sample: null, google: false } satisfies Session);
    throw new AdminError("The admin panel is not switched on here.", 503);
  }
  const on = await db();
  const actor = await currentActor(on, request);
  if (at === "GET session")
    return json({
      mode,
      user: actor && {
        id: actor.id,
        name: actor.name,
        email: actor.email,
        roles: actor.roles,
        isSuper: actor.isSuper,
        permissions: actor.list(),
      },
      sample: actor ? null : sample,
      google: googleOn(),
    } satisfies Session);
  if (at === "POST login") {
    const b = await body(request, z.object({ email: text(200), password: z.string().max(200) }));
    return json({ ok: true }, 200, [await login(on, request, b.email, b.password)]);
  }
  if (at === "GET google")
    return parts[1] === "callback" ? finishGoogle(on, request) : startGoogle(on, request);
  if (at === "POST logout") {
    await logout(on, request);
    return json({ ok: true }, 200, [sessionCookie(request, "", 0)]);
  }
  if (at === "POST welcome") {
    const b = await body(
      request,
      z.object({ token: z.string().max(100), password: z.string().max(200).optional() }),
    );
    if (b.password === undefined) {
      await limit(on, `link:${ipOf(request)}`, 20, 15);
      const { name, email, kind } = await linkOwner(on, b.token);
      return json({ name, email, kind });
    }
    return json({ ok: true }, 200, [await acceptLink(on, request, b.token, b.password)]);
  }
  if (!actor) throw new AdminError("Sign in to continue.", 401);
  const answer =
    (await contentRoutes(request, url, on, actor, parts)) ??
    (await recordRoutes(request, url, on, actor, parts)) ??
    (await adminRoutes(request, url, on, actor, parts)) ??
    (await mediaRoute(request, on, actor, parts));
  if (answer) return answer;
  throw new AdminError("Not found.", 404);
}

const ok = (value: unknown = { ok: true }) => json(value);

/** Website text, properties and articles. */
async function contentRoutes(
  request: Request,
  url: URL,
  on: Db,
  actor: Actor,
  [area = "", kind = "", id = "", action = "", extra = ""]: string[],
) {
  const at = `${request.method} ${area}`;
  if (at === "GET overview") {
    await runDue(on);
    return ok(await contentOverview(on, actor));
  }
  if (area !== "content" || !isKind(kind)) return null;
  const catalog = kind !== "documents" ? kind : null;
  const permission = catalog ?? (id in DOCS ? DOCS[id as DocKey].perm : "sections");

  if (request.method === "GET" && !id && catalog) {
    actor.need(`${catalog}.view`);
    await runDue(on);
    const { draft, live } = await readState(on);
    const items = await rows(
      on,
      `select ${asJson("t", " - 'live' - 'scheduled' - 'fallback' - 'draft'")} from adhira.${catalog} t order by t.position, t.created_at, t.id`,
    );
    const more = await on.query<{
      id: string;
      changed: boolean;
      place: string | null;
      category: string | null;
      type: string | null;
      construction: string | null;
      featured_now: boolean;
    }>(
      catalog === "properties"
        ? "select id, live is not null and draft is distinct from live as changed, draft->>'place' as place, draft->>'category' as category, draft->>'type' as type, draft->>'construction' as construction, featured and (featured_from is null or featured_from <= now()) and (featured_until is null or featured_until > now()) as featured_now from adhira.properties"
        : "select id, live is not null and draft is distinct from live as changed, null as place, null as category, null as type, null as construction, false as featured_now from adhira.articles",
    );
    const by = new Map(more.map((m) => [m.id, m]));
    return ok({
      items: items.map((r) => {
        const rowId = r["id"] as string;
        const slots = slotsOf(catalog, rowId, {});
        const images = slots.some((s) => JSON.stringify(draft[s]) !== JSON.stringify(live[s]));
        const m = by.get(rowId);
        return {
          ...r,
          ...m,
          changed: Boolean(m?.changed) || (images && r["status"] === "published"),
          cover:
            draft[`project.${rowId}.thumb`]?.[0]?.mediaId ??
            draft[`project.${rowId}.cover`]?.[0]?.mediaId ??
            null,
        };
      }),
    });
  }
  if (request.method === "POST" && !id && catalog) {
    const b = await body(
      request,
      z.object({ name: text(80), from: z.string().max(100).optional() }),
    );
    return ok(
      await createEntry(on, actor, catalog, { name: b.name, ...(b.from ? { from: b.from } : {}) }),
    );
  }
  if (request.method === "POST" && catalog && id === "bulk") {
    const b = await body(request, z.object({ ids, action: z.enum(["publish", ...ENTRY_ACTIONS]) }));
    if (b.action === "purge") throw new AdminError("Delete forever works on one entry at a time.");
    let done = 0;
    const errors: string[] = [];
    for (const one of b.ids)
      try {
        if (b.action === "publish")
          await publish(on, actor, catalog, one, (await load(on, catalog, one)).version);
        else await entryAction(on, actor, catalog, one, b.action);
        done++;
      } catch (error) {
        if (!(error instanceof AdminError)) throw error;
        errors.push(error.message);
      }
    return ok({ done, failed: errors.length, errors: [...new Set(errors)].slice(0, 5) });
  }
  if (request.method === "POST" && catalog && id === "order") {
    await reorder(on, actor, catalog, (await body(request, z.object({ ids }))).ids);
    return ok();
  }
  if (request.method === "GET" && id && !action) {
    actor.need(`${permission}.view`);
    await runDue(on);
    const entry = await load(on, kind as Kind, id);
    const state = await readState(on);
    const slots = slotsOf(kind as Kind, id, entry.draft);
    return ok({
      ...entry,
      scheduled: entry.scheduled ? true : null,
      fallback: entry.fallback ? true : null,
      slots,
      imagesChanged: slots.some(
        (s) => JSON.stringify(state.draft[s]) !== JSON.stringify(state.live[s]),
      ),
    });
  }
  if (request.method === "GET" && action === "revisions")
    return ok(await listRevisions(on, actor, kind as Kind, id));
  if (request.method === "PUT" && id && !action) {
    const b = await body(
      request,
      z.object({ data: z.record(z.string(), z.unknown()), version: z.number().int() }),
    );
    return ok(await saveDraft(on, actor, kind as Kind, id, b.data, b.version));
  }
  if (request.method === "PATCH" && catalog === "properties" && id) {
    const b = await body(
      request,
      z.strictObject({
        availability: text(40).optional(),
        visible: z.boolean().optional(),
        featured: z.boolean().optional(),
        featured_from: when.optional(),
        featured_until: when.optional(),
        manager_id: z.uuid().nullable().optional(),
      }),
    );
    await setFlags(
      on,
      actor,
      id,
      Object.fromEntries(Object.entries(b).filter(([, v]) => v !== undefined)),
    );
    return ok(await load(on, "properties", id));
  }
  if (request.method !== "POST") return null;
  switch (action) {
    case "publish":
      return ok(
        await publish(
          on,
          actor,
          kind as Kind,
          id,
          (await body(request, z.object({ version: z.number().int() }))).version,
        ),
      );
    case "schedule": {
      const b = await body(
        request,
        z.object({ version: z.number().int(), publishAt: when, unpublishAt: when }),
      );
      return ok(await schedule(on, actor, kind as Kind, id, b.version, b.publishAt, b.unpublishAt));
    }
    case "cancel-schedule":
      return ok(await cancelSchedule(on, actor, kind as Kind, id));
    case "discard":
      return ok(await discardDraft(on, actor, kind as Kind, id));
    case "revisions":
      return ok(await restoreRevision(on, actor, kind as Kind, id, extra));
  }
  if (catalog && (ENTRY_ACTIONS as readonly string[]).includes(action)) {
    const b = await body(request, z.object({ confirm: z.string().max(200).optional() }));
    await entryAction(on, actor, catalog, id, action as (typeof ENTRY_ACTIONS)[number], b.confirm);
    return ok();
  }
  return null;
}

const readQuery = (url: URL): Query => {
  const p = url.searchParams;
  const filters = Object.fromEntries(
    [...p].filter(([k]) => k.startsWith("f.")).map(([k, v]) => [k.slice(2), v]),
  );
  const show = p.get("show");
  return {
    q: p.get("q") ?? "",
    filters,
    sort: p.get("sort") ?? "",
    dir: p.get("dir") ?? "",
    page: Number(p.get("page")) || 1,
    size: Math.min(Number(p.get("size")) || 25, 200),
    show: show === "trash" || show === "archived" ? show : "active",
    ...(p.get("ids") ? { ids: p.get("ids")!.split(",").slice(0, 500) } : {}),
  };
};
const today = () => new Date().toISOString().slice(0, 10);

/** Leads, customers, tasks, visits, deals, commissions, redirects and the property lists. */
async function recordRoutes(
  request: Request,
  url: URL,
  on: Db,
  actor: Actor,
  [area = "", key = "", id = "", action = ""]: string[],
) {
  const at = `${request.method} ${area}`;
  if (at === "GET options")
    return ok(await options(on, actor, key, url.searchParams.get("q") ?? ""));
  if (at === "GET board")
    return ok(
      await board(on, actor, url.searchParams.get("q") ?? "", url.searchParams.get("owner") ?? ""),
    );
  if (at === "GET calendar") {
    const range = z
      .object({ from: z.iso.datetime({ offset: true }), to: z.iso.datetime({ offset: true }) })
      .safeParse(Object.fromEntries(url.searchParams));
    if (!range.success) throw new AdminError("Choose valid dates.");
    return ok(await calendar(on, actor, range.data.from, range.data.to));
  }
  if (at === "GET dealhistory") {
    await open(on, actor, "deals", key);
    return ok(
      await rows(
        on,
        `select ${asJson("t")} from adhira.activities t where t.deal_id::text = $1 order by at desc limit 200`,
        [key],
      ),
    );
  }
  if (area === "person" && (key === "leads" || key === "customers")) {
    if (request.method === "GET" && !action) return ok(await profile(on, actor, key, id));
    if (request.method === "GET" && action === "matches")
      return ok(await matches(on, actor, key, id));
    if (request.method === "POST" && action === "activity") {
      const b = await body(
        request,
        z.object({ kind: z.enum(NOTE_KINDS), body: text(3000).min(1, "Write something first.") }),
      );
      await addActivity(on, actor, key, id, b.kind, b.body);
      return ok();
    }
    if (request.method === "POST" && action === "shortlist") {
      const b = await body(
        request,
        z.object({
          property: z.string().max(100),
          remove: z.boolean().optional(),
          feedback: text(1000).optional(),
          reaction: z.enum(["Shortlisted", "Liked", "Not interested"]).optional(),
        }),
      );
      await setShortlist(on, actor, key, id, b.property, b);
      return ok();
    }
    if (request.method === "POST" && key === "leads") {
      if (action === "convert") return ok(await convertLead(on, actor, id));
      if (action === "merge") {
        await mergeLeads(on, actor, id, (await body(request, z.object({ other: z.uuid() }))).other);
        return ok();
      }
      if (action === "stage") {
        const b = await body(request, z.object({ stage: text(40), reason: text(300) }));
        return ok(await moveStage(on, actor, id, b.stage, b.reason));
      }
    }
    return null;
  }
  if (area === "files") {
    if (request.method === "GET" && key === "open") {
      const f = await readFile(on, actor, id);
      return new Response(new Uint8Array(f.data), {
        headers: {
          ...HEADERS,
          "content-type": f.type,
          "content-security-policy": "sandbox",
          "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(f.name)}`,
        },
      });
    }
    if (request.method === "DELETE") {
      await removeFile(on, actor, key);
      return ok();
    }
    const kind = OWNERS.find((o) => o === key);
    if (kind && request.method === "GET") return ok(await listFiles(on, actor, kind, id));
    if (kind && request.method === "PUT")
      return ok(await addFile(on, actor, kind, id, url.searchParams.get("name") ?? "", request));
    return null;
  }
  if (at === "GET export") {
    const picked = readQuery(url);
    if (key === "properties")
      return attachment(
        await exportProperties(on, actor, picked.ids),
        `properties-${today()}.csv`,
        "text/csv",
      );
    return attachment(
      await exportCsv(on, actor, key, picked),
      `${key.replace(":", "-")}-${today()}.csv`,
      "text/csv",
    );
  }
  if (at === "POST importfile" && (key === "properties" || key === "leads")) {
    const b = await body(request, z.object({ text: z.string(), commit: z.boolean() }));
    return ok(await importFile(on, actor, key, b.text, b.commit));
  }
  if (area !== "data" || !key) return null;
  if (request.method === "GET")
    return ok(id ? await open(on, actor, key, id) : await list(on, actor, key, readQuery(url)));
  if (request.method === "POST" && id === "bulk") {
    const b = await body(
      request,
      z.object({
        ids,
        action: z.string().max(20),
        value: z.string().max(100).nullable().optional(),
      }),
    );
    return ok(await bulk(on, actor, key, b.ids, b.action, b.value));
  }
  if (request.method === "POST" && id === "order") {
    await reorderList(on, actor, key, (await body(request, z.object({ ids }))).ids);
    return ok();
  }
  if (request.method === "POST" && !id) {
    const b = await body(
      request,
      z.object({ data: z.record(z.string(), z.unknown()), force: z.boolean().optional() }),
    );
    return ok(await save(on, actor, key, null, b.data, undefined, b.force));
  }
  if (request.method === "PUT" && id) {
    const b = await body(
      request,
      z.object({
        data: z.record(z.string(), z.unknown()),
        version: z.number().int(),
        force: z.boolean().optional(),
      }),
    );
    return ok(await save(on, actor, key, id, b.data, b.version, b.force));
  }
  if (request.method === "POST" && (RECORD_ACTIONS as readonly string[]).includes(action)) {
    await act(
      on,
      actor,
      key,
      id,
      action as (typeof RECORD_ACTIONS)[number],
      (await body(request, z.object({ confirm: z.string().max(100).optional() }))).confirm,
    );
    return ok();
  }
  return null;
}

/** People, reports and the running of the panel itself. */
async function adminRoutes(
  request: Request,
  url: URL,
  on: Db,
  actor: Actor,
  [area = "", id = "", action = ""]: string[],
) {
  const p = Object.fromEntries(url.searchParams);
  switch (`${request.method} ${area}`) {
    case "GET dashboard":
      await runDue(on);
      return ok(await dashboard(on, actor));
    case "GET drafts":
      actor.need("dashboard.view");
      return ok({ drafts: await drafts(on, actor), scheduled: await scheduled(on, actor) });
    case "GET reports":
      actor.need("reports.view");
      return ok(
        id ? await report(on, actor, id, p["from"] ?? "", p["to"] ?? "") : reportList(actor),
      );
    case "GET reportfile":
      return attachment(
        await reportCsv(on, actor, id, p["from"] ?? "", p["to"] ?? ""),
        `report-${id}-${today()}.csv`,
        "text/csv",
      );
    case "GET users":
      return ok(await listUsers(on, actor));
    case "POST users": {
      if (!id) {
        const input = await body(request, userInput);
        const made = await inviteUser(on, actor, input);
        await allowGoogle(input.email);
        return ok({ ...made, google: googleOn() });
      }
      if (action === "status") {
        await setUserStatus(
          on,
          actor,
          id,
          (await body(request, z.object({ status: z.enum(USER_STATUS) }))).status,
        );
        return ok();
      }
      if (action === "sessions") {
        await endSessions(on, actor, id);
        return ok();
      }
      if (action === "reset") return ok(await resetLink(on, actor, id));
      return null;
    }
    case "PUT users": {
      const input = await body(request, userInput);
      await updateUser(on, actor, id, input);
      await allowGoogle(input.email);
      return ok();
    }
    case "GET roles":
      return ok(await listRoles(on, actor));
    case "POST roles": {
      if (!id) return ok(await saveRole(on, actor, null, await body(request, roleInput)));
      if (action === "archive" || action === "restore" || action === "delete") {
        await roleAction(on, actor, id, action);
        return ok();
      }
      return null;
    }
    case "PUT roles":
      return ok(await saveRole(on, actor, id, await body(request, roleInput)));
    case "POST password": {
      const b = await body(
        request,
        z.object({ current: z.string().max(200), next: z.string().max(200) }),
      );
      await changePassword(on, actor, b.current, b.next);
      return ok();
    }
    case "GET notifications":
      await runDue(on);
      await remind(on);
      return ok(await notifications(on, actor, p["all"] === "1"));
    case "POST notifications":
      await markRead(on, actor, id || null);
      return ok();
    case "GET audit":
      return ok(await auditLog(on, actor, { ...p, page: Number(p["page"]) || 1, size: 50 }));
    case "GET auditfile":
      return attachment(await auditCsv(on, actor, p), `audit-${today()}.csv`, "text/csv");
    case "GET security":
      return ok(await security(on, actor));
    case "GET integrations":
      return ok(await integrations(on, actor));
    case "GET health":
      return ok(await health(on, actor));
    case "GET seo":
      return ok(await seoReport(on, actor));
    case "GET embeds":
      return ok(await embeds(on, actor));
    case "GET backups":
      return ok(await listBackups(on, actor));
    case "GET backupfile":
      return attachment(
        await downloadBackup(on, actor, id),
        `adhira-backup-${today()}.json`,
        "application/json",
      );
    case "POST backups": {
      if (!id)
        return ok(
          await createBackup(on, actor, (await body(request, z.object({ note: text(200) }))).note),
        );
      if (action === "restore") {
        await restoreBackup(
          on,
          actor,
          id,
          (await body(request, z.object({ confirm: z.string().max(20) }))).confirm,
        );
        return ok();
      }
      return null;
    }
  }
  return null;
}
