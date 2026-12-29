import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

/** Published content for the page, or one draft when a signed-in member of staff asks for a preview. */
export const getSite = createServerFn({ method: "GET" })
  .validator(
    z.object({ project: z.string().max(100).optional(), preview: z.string().max(120).optional() }),
  )
  .handler(async ({ data }) => {
    const { loadSite } = await import("./site.server");
    return loadSite(getRequest(), data);
  });

export const enquiryInput = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().max(20),
  project: z.string().trim().max(120),
  date: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/),
  /** Made once per form fill, so a repeated send is not saved twice. */
  key: z.uuid(),
  /** Seconds from opening the page to sending. Programs that fill forms are much faster than people. */
  seconds: z.number().min(0).max(1e7),
});

export const sendEnquiry = createServerFn({ method: "POST" })
  .validator(enquiryInput)
  .handler(async ({ data }) => {
    const { saveEnquiry } = await import("./enquiry.server");
    await saveEnquiry(getRequest(), data);
    return { ok: true };
  });
