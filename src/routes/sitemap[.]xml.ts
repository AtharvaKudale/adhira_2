import { createFileRoute } from "@tanstack/react-router";
import { sitemap } from "@/lib/cms/site.server";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        new Response(await sitemap(request), {
          headers: { "Content-Type": "application/xml; charset=utf-8" },
        }),
    },
  },
});
