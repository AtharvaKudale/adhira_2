import { z } from "zod";
import { limit, type Actor } from "@/lib/cms/auth.server";
import { audit } from "@/lib/cms/auth.server";
import type { Db } from "@/lib/cms/db.server";
import { body, HEADERS, json, text } from "@/lib/cms/http.server";
import { DbStore } from "@/lib/cms/media-store.server";
import { slotFor } from "@/lib/cms/slots";
import { AdminError, adminMode } from "./config.server";
import { MediaService } from "./service.server";
import { PROFILE_IDS } from "./types";

const profile = z.enum(PROFILE_IDS as [(typeof PROFILE_IDS)[number], ...typeof PROFILE_IDS]);
const describe = z.object({ alt: text(300), caption: text(300) });
const placement = z.object({
  mediaId: z.uuid(),
  alt: text(300),
  caption: text(300),
  sitePhoto: z.boolean(),
});

/** Who may change the image in a place: media staff, or whoever edits that part of the site. */
function slotPermission(slot: string, action: "edit" | "publish"): string[] {
  const area = slot.split(".")[0];
  const owner =
    area === "project"
      ? "properties"
      : area === "hero"
        ? "hero"
        : area === "logo" || area === "favicon"
          ? "header"
          : area === "seo"
            ? "seo"
            : "sections";
  return [`media.${action}`, `${owner}.${action}`];
}

/** Image routes. Returns null when the address is not one of them. */
export async function mediaRoute(
  request: Request,
  on: Db,
  actor: Actor,
  [area = "", id = "", action = ""]: string[],
): Promise<Response | null> {
  const store = new DbStore(on);
  const media = new MediaService(store, actor.email);
  const ok = (value: unknown = { ok: true }) => json(value);
  const log = (what: string, record: string, summary: string) =>
    audit(on, actor, what, "media", record, summary);
  const nameOf = async (asset: string) => (await store.getAsset(asset))?.fileName ?? "an image";

  switch (`${request.method} ${area}`) {
    case "GET library":
      actor.need("media.view");
      return ok(await media.library());
    case "GET file": {
      actor.need("media.view", "sections.view", "properties.view", "hero.view");
      const file = await media.file(id, action);
      if (!file) throw new AdminError("That file does not exist.", 404);
      const download = new URL(request.url).searchParams.has("download");
      return new Response(new Uint8Array(file.data), {
        headers: {
          ...HEADERS,
          "content-type": file.type,
          "content-security-policy": "default-src 'none'; sandbox",
          "content-disposition": `${download ? "attachment" : "inline"}; filename="${file.name.replace(/[^\w.-]+/g, "-")}"`,
        },
      });
    }
    case "POST uploads": {
      actor.need("media.create");
      if (action === "process") return ok(await media.process(id));
      await limit(on, `upload:${actor.id}`, 120, 10);
      const b = await body(
        request,
        describe.extend({ fileName: text(255).min(1), size: z.number().int().positive(), profile }),
      );
      const started = await media.startUpload(b.fileName, b.size, b.profile, {
        alt: b.alt,
        caption: b.caption,
      });
      await log("uploaded", started.asset.id, `Uploaded ${started.asset.fileName}`);
      return ok(started);
    }
    case "PUT uploads":
      actor.need("media.create");
      await media.receive(id, request);
      return ok();
    case "POST import": {
      actor.need("media.create");
      await limit(on, `import:${actor.id}`, 30, 10);
      const b = await body(request, z.object({ url: text(2000).min(1), profile }));
      const result = await media.importUrl(b.url, b.profile);
      await log("imported", result.asset.id, `Imported ${result.asset.fileName}`);
      return ok(result);
    }
    case "PATCH assets":
      actor.need("media.edit");
      return ok(await media.describe(id, await body(request, describe)));
    case "POST assets": {
      if (action === "replace") {
        actor.need("media.edit");
        const { newId } = await body(request, z.object({ newId: z.uuid() }));
        const slots = await media.replace(id, newId);
        await log(
          "replaced",
          id,
          `Replaced ${await nameOf(id)} with ${await nameOf(newId)} as a draft`,
        );
        return ok({ slots });
      }
      if (action === "archive" || action === "restore") {
        actor.need("media.archive");
        const asset = await media.setArchived(id, action === "archive");
        await log(`${action}d`, id, `${asset.fileName} was ${action}d`);
        return ok(asset);
      }
      return null;
    }
    case "DELETE assets": {
      actor.need("media.delete");
      const name = await nameOf(id);
      await media.remove(id, (await body(request, z.object({ confirm: z.string() }))).confirm);
      await log("deleted forever", id, `Deleted ${name}`);
      return ok();
    }
    case "PUT slots": {
      actor.need(...slotPermission(id, "edit"));
      const { items } = await body(
        request,
        z.object({ items: z.array(placement).max(40).nullable() }),
      );
      await media.place(id, items);
      await log("draft saved", id, `Changed the image draft for ${slotFor(id)?.section ?? id}`);
      return ok();
    }
    case "POST publish": {
      const { slots } = await body(
        request,
        z.object({ slots: z.array(z.string().max(120)).max(300).optional() }),
      );
      if (slots) for (const s of slots) actor.need(...slotPermission(s, "publish"));
      else actor.need("media.publish");
      const changed = await media.publish(slots);
      await log(
        "published",
        "",
        `Published ${changed.length} image ${changed.length === 1 ? "change" : "changes"}`,
      );
      return ok({ changed });
    }
    case "POST revisions":
      actor.need("media.publish");
      await media.restoreRevision(id);
      await log("version restored", id, "Restored an earlier set of images");
      return ok();
  }
  return null;
}

/** Serves published images in local mode. Hosted sites use the storage provider's own addresses. */
export async function serveLocalMedia(request: Request): Promise<Response> {
  const { LocalStore } = await import("./store.server");
  const key = new URL(request.url).pathname.replace(/^\/media\//, "");
  let data: Buffer | null = null;
  try {
    data =
      adminMode() === "local" && key.endsWith(".webp")
        ? await new LocalStore().get("public", key)
        : null;
  } catch {
    // An invalid name is simply not found.
  }
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "content-type": "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
