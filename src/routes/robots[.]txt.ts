import { createFileRoute } from "@tanstack/react-router";
import { robots } from "@/lib/cms/site.server";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: async ({ request }) =>
        new Response(await robots(request), {
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        }),
    },
  },
});
