import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/media/$")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { serveLocalMedia } = await import("@/lib/media/api.server");
        return serveLocalMedia(request);
      },
    },
  },
});
