# Feature gap audit and coverage

Checked on 29 December 2026 against the V4.0 brief. The first audit found working image management and little else. The "Before" column keeps that finding.

**36 of 38 feature areas are implemented and verified (94%).** The others are written but blocked by something only the owner can provide. This is not a claim of 100%: nothing has run on the live site.

Admin screens open at `/admin?section=<screen>`. Endpoints start with `/api/admin/`. Tables are in the schema `adhira`.

## Coverage

| Feature | Brief | Before | Screen | Endpoint | Tables | On the website | Tested by | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Dashboard | 28 | Image counts only | `dashboard` | `GET dashboard` | all | - | Automated, browser | Fully implemented and verified |
| Property management | 12, 13 | Missing | `properties` | `content/properties` | properties, property_items, revisions | Cards, details, filters, map, form, sitemap | Scenarios 3 and 4, automated | Fully implemented and verified |
| Property lists | 14 | Missing | `lists` | `data/master:*` | master_items | Filters, domain cards, facts | Automated | Fully implemented and verified |
| Featured properties and order | 15 | Missing | `featured` | `content/properties/order, PATCH` | properties | Project section | Automated | Fully implemented and verified |
| Website CMS, page and section management | 6, 7, 16 | Missing | `website` | `content/documents` | documents, revisions | Every section | Scenario 9: 273 values | Fully implemented and verified |
| Hero | 8 | Images only | `hero` | `content/documents/hero` | documents, media_state | Hero | Scenario 2 | Fully implemented and verified |
| Header and navigation | 9 | Missing | `header` | `content/documents/header` | documents | Header, phone menu | Scenario 9 | Fully implemented and verified |
| Footer | 10 | Missing | `footer` | `content/documents/footer` | documents | Footer, chat button | Scenario 9 | Fully implemented and verified |
| Business and contact information | 11 | Missing | `business` | `content/documents/business` | documents | Header, contact, footer, map, buttons, search data | Scenarios 1 and 8 | Fully implemented and verified |
| Google Maps and embeds | 17 | Missing | `embeds` | `GET embeds` | documents, properties | Map frames | Scenario 8, automated | Fully implemented and verified |
| Articles | 16 | Missing | `articles` | `content/articles` | articles | Blogs section | Scenario 9, automated | Fully implemented and verified |
| Media library and WebP | 27 | Working, kept | `media` | `library, uploads, import, assets, slots` | media_assets, media_state | Every image | Scenario 10, automated | Fully implemented and verified |
| Cloudinary delivery | 27 | Written, no account | `integrations` | `publish` | media_assets | Image addresses | Only against a stand-in server | Blocked by an external dependency |
| SEO | 21 | Missing | `seo` | `GET seo, content/documents/seo.*` | documents, properties, missing_pages | Titles, descriptions, sharing, structured data, sitemap, robots | Scenario 7, automated | Fully implemented and verified |
| Redirects | 21 | Missing | `redirects` | `data/redirects` | redirects | Old addresses | Browser, automated | Fully implemented and verified |
| Users | 18 | One shared test login | `users` | `users` | users, sessions, access_links | - | Scenario 5, automated | Fully implemented and verified |
| Custom roles | 19 | Missing | `roles` | `roles` | roles, user_roles | - | Scenarios 5 and 6, automated | Fully implemented and verified |
| Permission matrix | 20 | Missing | `roles` | every endpoint | role_permissions | - | 10 direct requests refused, automated per role | Fully implemented and verified |
| Leads and enquiry capture | 23 | Form opened WhatsApp only | `leads` | `data/leads, board, person/leads` | leads, activities | Existing form | Scenario 3, automated | Fully implemented and verified |
| Customers | 24 | Missing | `customers` | `data/customers, person/customers` | customers, files | - | Browser, automated | Fully implemented and verified |
| Follow-ups and tasks | 25 | Missing | `tasks` | `data/tasks` | tasks | - | Browser, automated | Fully implemented and verified |
| Site visits and calendar | 25 | Missing | `visits, calendar` | `data/visits, calendar` | visits | - | Browser, automated | Fully implemented and verified |
| Property matching and shortlists | 26 | Missing | `leads, customers` | `person/.../matches, shortlist` | shortlists | Links to published properties | Browser, automated | Fully implemented and verified |
| Bookings and deals | 26 | Missing | `deals` | `data/deals, dealhistory` | deals, files | - | Browser, automated | Fully implemented and verified |
| Commissions | 26 | Missing | `commissions` | `data/commissions` | commissions | - | Browser, automated | Fully implemented and verified |
| Notifications | 29 | Missing | `notifications` | `notifications` | notifications | - | Automated | Fully implemented and verified |
| Reports | 28 | Missing | `reports` | `reports, reportfile` | leads, visits, deals, commissions | - | Browser, automated | Fully implemented and verified |
| Drafts, preview and publishing | 22 | Images only | `drafts` | `content/.../publish, schedule` | columns on content | Published version only | Scenarios 1 to 9 | Fully implemented and verified |
| Scheduling | 22 | Missing | `drafts` | `schedule, cancel-schedule` | publish_at, unpublish_at | Applied by the next visit | Browser: waited for a real start time | Fully implemented and verified |
| Revision history | 22 | Images only | `in each editor` | `revisions` | revisions | - | Automated | Fully implemented and verified |
| Audit log | 29 | Missing | `audit` | `audit, auditfile` | audit_logs | - | Scenario 6, automated | Fully implemented and verified |
| Website settings | 5 | Missing | `settings` | `content/documents/settings` | documents | Chat button, theme switcher, saving enquiries | Browser, automated | Fully implemented and verified |
| Integrations | 5 | Missing | `integrations` | `integrations` | - | - | Automated | Fully implemented and verified |
| Security | 34 | Basic | `security` | `security, password` | sessions, rate_limits | - | Automated, browser | Fully implemented and verified |
| Backup and recovery | 5 | Missing | `backups` | `backups` | backups | Restored content | Browser, automated | Fully implemented and verified |
| System health | 5 | Missing | `health` | `health` | - | - | Automated | Fully implemented and verified |
| Content migration | 31 | Missing | - | first start | documents, properties, articles, master_items | Same site as before | Scenario 12, automated | Fully implemented and verified |
| Hosted database and storage | 30 | Missing | `health` | - | all | - | Database suite passes on PostgreSQL 17. Your Supabase and its storage not used yet | Blocked by an external dependency |

## Limits and blockers

| Feature | What remains |
| --- | --- |
| Property management | Subtitle to tags marked Team only, video, tour and visitor brochures have no place in the design |
| Featured properties and order | The site has no separate recommended or latest section |
| Website CMS, page and section management | New public pages need a design |
| Business and contact information | Other offices are kept for the team; the site shows one |
| Google Maps and embeds | Only the map frame exists publicly, so other embeds are team only |
| Cloudinary delivery | Your three Cloudinary values |
| Users | Links are sent by you, because no email service is connected |
| Leads and enquiry capture | Four of the 13 stages can be switched off. Names are fixed |
| Bookings and deals | Records only, no payments |
| Notifications | Shown inside the panel only |
| Reports | No visitor numbers without an analytics service |
| Integrations | Shows status. Email, SMS and analytics need your approval |
| Hosted database and storage | Your go-ahead and the service-role key |

## What each gap needed

| Gap | Database | API | Admin screen | Public binding |
| --- | --- | --- | --- | --- |
| Texts fixed in code | `documents`, `revisions` | `content/documents` | Website, Hero, Header, Footer, Business | Components read `useSite()` instead of `content.ts` |
| Properties fixed in code | `properties`, `property_items`, `master_items` | `content/properties`, `data/master:*` | Properties, Featured, Lists | Project cards, details, filters, map, form, sitemap |
| One shared login | `users`, `roles`, `role_permissions`, `sessions` | `users`, `roles` | Users, Roles, Security | None |
| Enquiries not kept | `leads`, `customers`, `activities` | `data/*`, `person/*` | Leads, Customers | The existing form also saves a lead |
| No sales records | `tasks`, `visits`, `shortlists`, `deals`, `commissions`, `files` | `data/*`, `files` | Tasks, Visits, Calendar, Deals, Commissions | None |
| Fixed SEO | Fields in `documents` and `properties`, `redirects`, `missing_pages` | `seo`, `data/redirects` | SEO, Redirects | Page head, sitemap, robots.txt |
| No record of changes | `audit_logs`, `notifications`, `backups` | `audit`, `notifications`, `backups` | Audit log, Notifications, Backups | None |

Main files for every area are listed in [technical.md](technical.md). Every field is listed in [content-inventory.md](content-inventory.md).

## Owner acceptance scenarios

Run in Chrome against a production build with a throwaway database.

| Scenario | Result |
| --- | --- |
| 1 Phone number | Pass. The draft stayed private, then every call link changed |
| 2 Hero | Pass. Text, button, target and image changed; font and size did not |
| 3 New property | Pass, including the enquiry arriving as a lead |
| 4 Back to draft | Pass. Gone from lists, address and sitemap; data and enquiry kept; republished |
| 5 Custom role | Pass. Ten direct requests to restricted endpoints were refused |
| 6 Remove a permission | Pass. The next request was refused and the change is in the audit log |
| 7 SEO | Pass |
| 8 Address and map | Pass. Map size and style unchanged |
| 9 Every text | Pass. 273 values changed in 23 editors, seen by a visitor, and restored exactly. 20 needed a second check with other fields cleared, because those fields take priority |
| 10 Images | Pass. PNG and JPG became WebP; a broken file did not disturb the published image |
| 11 Restart | Pass. The server was stopped by force and all records were still there. A property with a linked enquiry can be trashed but not erased, on purpose |
| 12 Design | Pass. See below |

## Design comparison

The original build and this one were compared at 1440, 820 and 390 pixels wide, with the project window and the photo viewer open.

- All 22 images have the same position, size and style. Page heights are identical.
- The two windows match exactly. On the full page 49 pixels differ, at the edges of single letters in four labels. The words are the same; browsers space letters slightly differently when a label is one piece of text.
- `Footer` gained `id="footer"` so that preview can scroll to it. It has no visual effect.

## Public files changed, and why

| Files | Reason |
| --- | --- |
| `src/components/site/*.tsx` | Read managed content instead of constants. Classes and layout are unchanged |
| `src/components/site/Visit.tsx`, `src/lib/enquiry.ts` | Also save the enquiry as a lead |
| `src/routes/index.tsx` | Load published content, section order, preview, property addresses, search data |
| `src/routes/sitemap[.]xml.ts`, `robots[.]txt.ts` | Built from published content |
| `src/start.ts` | Redirects |

One public text was changed: the first privacy paragraph now says that enquiries are saved, because they are. It is editable.
