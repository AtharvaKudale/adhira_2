import type { z } from "zod";
import { normalisePhone } from "@/lib/enquiry";
import { AdminError, adminMode } from "@/lib/media/config.server";
import { audit, Actor, ipOf, limit } from "./auth.server";
import { db } from "./db.server";
import { DEFAULTS, type Docs } from "./documents";
import { notify, notifyWho } from "./notify.server";
import type { enquiryInput } from "./site.functions";

/** Saves an enquiry from the website as a lead. The visitor's WhatsApp message does not depend on it. */
export async function saveEnquiry(request: Request, input: z.infer<typeof enquiryInput>) {
  if (adminMode() === "disabled") return;
  const phone = normalisePhone(input.phone);
  if (!phone) throw new AdminError("The phone number is not valid.");
  // Filled in faster than a person can type: accepted politely, but not saved.
  if (input.seconds < 2) return;
  const on = await db();
  await limit(on, `enquiry-ip:${ipOf(request)}`, 8, 10);
  await limit(on, `enquiry-phone:${phone}`, 5, 60);
  const [s] = await on.query<{ live: Docs["settings"] }>(
    "select live from adhira.documents where id = 'settings'",
  );
  const settings = { ...DEFAULTS.settings, ...s?.live };
  if (!settings.saveEnquiries) return;
  await on.tx(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(hashtext($1))", [`lead:${phone}`]);
    const repeat = await tx.query(
      `select 1 from adhira.leads where request_key = $1 or (phone = $2 and source = 'Website' and interest = $3 and created_at > now() - make_interval(mins => $4::int)) limit 1`,
      [input.key, phone, input.project, settings.duplicateMinutes ?? 0],
    );
    if (repeat.length) return;
    const [property] = await tx.query<{ id: string }>(
      "select id from adhira.properties where status = 'published' and live->>'name' = $1 limit 1",
      [input.project],
    );
    const [owner] = settings.leadOwner
      ? await tx.query<{ id: string }>(
          "select id::text from adhira.users where id::text = $1 and status = 'active'",
          [settings.leadOwner],
        )
      : [];
    const earlier = await tx.query(
      "select 1 from adhira.leads where phone = $1 and deleted_at is null limit 1",
      [phone],
    );
    const [lead] = await tx.query<{ id: string }>(
      `insert into adhira.leads (name, phone, source, property_id, interest, preferred_date, message, assigned_to, request_key, created_by)
       values ($1, $2, 'Website', $3, $4, $5::text::date, $6, $7::text::uuid, $8, 'Website') returning id::text`,
      [
        input.name,
        phone,
        property?.id ?? null,
        input.project,
        input.date || null,
        "Asked for a site visit on the website.",
        owner?.id ?? null,
        input.key,
      ],
    );
    const id = lead!.id;
    await tx.query(
      "insert into adhira.activities (lead_id, kind, body, by) values ($1::text::uuid, 'created', $2, 'Website')",
      [
        id,
        `Enquiry from the website about ${input.project}${earlier.length ? ". This phone number has enquired before" : ""}`,
      ],
    );
    const visitor = new Actor("", "Website visitor", "", [], new Set(), "");
    await audit(tx, visitor, "created", "leads", id, "Enquiry from the website");
    const n = {
      kind: "lead",
      title: `New enquiry: ${input.name}`,
      body: input.project,
      link: `leads:${id}`,
      dedupe: `lead:${id}`,
    };
    await notify(tx, owner?.id, n);
    await notifyWho(tx, "leads.viewAll", "", n);
  });
}
