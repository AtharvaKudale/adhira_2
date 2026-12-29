## Project rules

- One-page site: every section is a component in `src/components/site/`, assembled in `src/routes/index.tsx`. Why: the brief is a single landing page with in-page anchors.
- All company, project, FAQ and review copy and the built-in images live in `src/lib/content.ts`. Why: one place to correct client facts.
- Images published from `/admin` replace the built-in ones through `useSiteImages()`. A new public image needs a slot in `src/lib/media/slots.ts`. Why: every image must be changeable without code. See `docs/IMAGES.md`.
- The admin panel manages images only (V3.1 addendum, sections 39 to 53). The enquiry form only opens WhatsApp via `src/lib/enquiry.ts`. Why: stated in the brief.
- The admin look (navy sidebar, Plus Jakarta Sans, colours) is set in `src/features/admin/admin.css`, scoped to `.admin-root`; screens are listed in `src/features/admin/sections.ts`. Why: it follows the owner's existing Adhira CMS and must not leak into the public site.
- The public design is locked. Changes under `/admin` must not alter public markup, classes or layout. Why: stated in V3.1.
- Motion is CSS inside `prefers-reduced-motion: no-preference`; ScrollReveals only observes visibility after hydration and reveals content once. Why: cross-browser reveals without hiding content when JavaScript or motion is unavailable.
- Photos are WebP in several widths and rendered through `Picture` in `src/components/site/ui.tsx`. Why: lazy loading and srcset in one place.

<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->
