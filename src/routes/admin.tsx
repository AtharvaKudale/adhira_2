import { createFileRoute } from "@tanstack/react-router";
import { AdminApp } from "@/features/admin/AdminApp";
import adminCss from "@/features/admin/admin.css?url";
import { isSection, type SectionId } from "@/features/admin/sections";

export const Route = createFileRoute("/admin")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { section?: SectionId } =>
    isSection(search["section"]) ? { section: search["section"] } : {},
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
