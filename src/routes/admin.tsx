import { createFileRoute } from "@tanstack/react-router";
import { AdminApp } from "@/features/admin/AdminApp";
import adminCss from "@/features/admin/admin.css?url";
import { isSection, type SectionId } from "@/features/admin/sections";

export const Route = createFileRoute("/admin")({
  ssr: false,
  validateSearch: (
    search: Record<string, unknown>,
  ): { section?: SectionId; id?: string; welcome?: string; google?: "failed" | "unknown" } => {
    const text = (v: unknown) =>
      v === undefined || v === "" ? undefined : String(v).slice(0, 200);
    const id = text(search["id"]);
    const welcome = text(search["welcome"]);
    const google = search["google"];
    return {
      ...(isSection(search["section"]) ? { section: search["section"] } : {}),
      ...(id ? { id } : {}),
      ...(welcome ? { welcome } : {}),
      ...(google === "failed" || google === "unknown" ? { google } : {}),
    };
  },
  head: () => ({
    meta: [{ title: "Admin | Adhira Realtors" }, { name: "robots", content: "noindex, nofollow" }],
    links: [
      { rel: "stylesheet", href: adminCss },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  component: AdminApp,
});
