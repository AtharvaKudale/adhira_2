# Technical reference

## How content flows

Admin form → check against the field definitions → permission check → `adhira` schema → published version → `getSite` → the existing public components through `useSite()`.

| Part | File |
| --- | --- |
| Website forms and their built-in values | `src/lib/cms/documents.ts` |
| Property, article and list forms | `src/lib/cms/catalog.ts` |
| Leads, customers, tasks, visits, deals, commissions, redirects | `src/lib/cms/resources.ts` |
| Permissions and built-in roles | `src/lib/cms/permissions.ts` |
| Tables | `src/lib/cms/schema.server.ts` |
| Drafts, publishing, schedules, history | `src/lib/cms/publish.server.ts` |
| What the public site receives | `src/lib/cms/site.server.ts` |
| Sign-in, sessions, audit | `src/lib/cms/auth.server.ts` |
| Admin screens | `src/features/admin/`, listed in `sections.ts` |

To make a new text editable, add a field to its form in `documents.ts` with a built-in value, and read it in the component. Validation, history, comparison and the admin form follow from the definition.

A published change appears the next time a page loads, with no redeployment. If the database can't be reached, the site keeps showing the last content it read. A server that has not read any yet shows the built-in texts without projects, because it can't know which are still public.

## Tables (schema `adhira`)

| Area | Tables |
| --- | --- |
| Staff | `users`, `roles`, `role_permissions`, `user_roles`, `sessions`, `access_links`, `rate_limits`, `audit_logs` |
| Website | `documents`, `articles`, `revisions`, `redirects`, `missing_pages`, `media_assets`, `media_state` |
| Properties | `properties`, `property_items` (amenities and tags), `master_items` (all lists) |
| Customers and sales | `leads`, `customers`, `activities`, `tasks`, `visits`, `shortlists`, `deals`, `commissions`, `files` |
| Running the panel | `notifications`, `backups` |

Schedules are columns on the content they belong to. SEO settings are part of the page or property. Row-level security is on for every table with no policies, so the public Supabase keys can read nothing.

`supabase/migrations/` and `drizzle/` are not used, because Lovable manages those folders.

## API

All addresses start with `/api/admin/`. Every one needs a signed-in user except `session`, `login`, `google` and `welcome`, and each checks its own permission. Writes must come from the same site.

| Address | What it does |
| --- | --- |
| `GET session`, `POST login`, `logout`, `welcome`, `password` | Signing in, one-time links, changing your password |
| `GET google`, `GET google/callback` | Sign in with Google, for people on the staff list |
| `GET overview`, `GET drafts` | What is changed or scheduled |
| `GET, POST content/{properties,articles}`; `POST …/bulk`, `…/order` | List, create, bulk actions, order |
| `GET, PUT content/{documents,properties,articles}/<id>` | Read and save a draft. `PUT` needs the version it was read with |
| `PATCH content/properties/<id>` | Availability, visibility, featured, manager |
| `POST content/…/<id>/{publish,schedule,cancel-schedule,discard}` | Publishing |
| `POST content/{properties,articles}/<id>/{unpublish,archive,restore,trash,untrash,purge}` | Lifecycle |
| `GET, POST content/…/<id>/revisions` | History and going back |
| `GET, POST, PUT data/<type>[/<id>]`; `POST data/<type>/{bulk,order}`, `data/<type>/<id>/{archive,restore,trash,purge}` | Leads, customers, tasks, visits, deals, commissions, redirects and `master:<list>` |
| `GET board`, `calendar`, `options/<list>`, `dealhistory/<id>` | Views and choices |
| `GET person/{leads,customers}/<id>[/matches]`; `POST …/{activity,shortlist,convert,merge,stage}` | One person |
| `GET, PUT files/<owner>/<id>`; `GET files/open/<id>`; `DELETE files/<id>` | Private documents |
| `GET export/<type>`; `POST importfile/{properties,leads}` | CSV out and in. Import checks first and saves only drafts |
| `GET dashboard`, `reports[/<id>]`, `reportfile/<id>` | Figures |
| `GET, POST, PUT users`; `POST users/<id>/{status,sessions,reset}` | Staff |
| `GET, POST, PUT roles`; `POST roles/<id>/{archive,restore,delete}` | Roles |
| `GET, POST notifications` | Messages |
| `GET audit`, `auditfile`, `security`, `integrations`, `health`, `seo`, `embeds` | Checks and records |
| `GET, POST backups`; `GET backupfile/<id>`; `POST backups/<id>/restore` | Backups |
| `GET library`, `file/<id>/<width>`; uploads, import, assets, slots, `POST publish`, `POST revisions/<id>` | Images |

Public: the page itself, `/sitemap.xml`, `/robots.txt`, and the enquiry function used by the existing form.

## Security

| Risk | Protection |
| --- | --- |
| Stolen or guessed passwords | scrypt hashes, limits on attempts, hashed session tokens in HttpOnly cookies |
| Staff doing more than allowed | Permissions are read from the database on every request. Nobody can give a permission they lack. The last Super Admin can't be removed |
| Seeing other agents' records | Without "View everyone's", lists, pages, reports and exports hold only the person's own records |
| Requests from other sites | The origin must match on every write |
| Injection and scripts | Values are bound, never joined into SQL. Text is shown as text. Embeds keep only an address from an allowed service |
| Bad uploads and addresses | Contents are checked, not the file name. Private network addresses are refused |
| Spam and double sending | Limits per address and phone, a minimum typing time, repeated enquiries ignored |
| Spreadsheet formulas | Neutralised in exports |
| Changing history | The database refuses to change or delete audit rows |
