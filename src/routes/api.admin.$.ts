import { createFileRoute } from "@tanstack/react-router";

const handle = async ({ request }: { request: Request }) => {
  const { handleAdmin } = await import("@/lib/media/api.server");
  return handleAdmin(request);
};

export const Route = createFileRoute("/api/admin/$")({
  server: { handlers: { GET: handle, POST: handle, PUT: handle, PATCH: handle, DELETE: handle } },
});
