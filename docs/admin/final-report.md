# Final report, V4.0

29 December 2026, branch `cms-v4`. Everything below ran on this computer. Nothing was pushed or deployed, the live database was not changed, and nothing was bought.

**Coverage: 36 of 38 feature areas are implemented and verified (94%).** The other two are written but need the owner: Cloudinary delivery, and the live Supabase database with its storage.

| Asked for in section 39 | Where |
| --- | --- |
| 1 to 4 Gap audit, what was missing, what was completed, what was kept | [feature-gap-audit.md](feature-gap-audit.md) |
| 5 Admin screens and the coverage matrix | [feature-gap-audit.md](feature-gap-audit.md) |
| 6 Content inventory | [content-inventory.md](content-inventory.md) |
| 7 to 11 Workflows | Below |
| 12, 13, 16 Database, API, security | [technical.md](technical.md) |
| 14, 15, 17 Migration, website binding, images | Below, and [IMAGES.md](../IMAGES.md) |
| 18, 19 Design comparison | [feature-gap-audit.md](feature-gap-audit.md); screenshots were sent with this report |
| 20, 21 Tests and builds | [implementation-progress.md](implementation-progress.md) |
| 22, 23 Public files changed, and why | [feature-gap-audit.md](feature-gap-audit.md) |
| 24 Commits | `git log main..cms-v4` |
| 25, 26, 28, 29 Setup, first administrator, deployment, costs | [SETUP.md](SETUP.md) |
| 27 What is still needed | [implementation-progress.md](implementation-progress.md) |

## Workflows

- **Property.** Properties, Add property, fill in the form, Save draft, Preview, then Publish or Schedule. It appears in the lists, filters, map, enquiry form and sitemap. "Move back to draft" removes it from all of them and keeps its data. Sold, booked and similar states are separate from publication.
- **Users.** Users, Invite, choose roles, copy the one-time link and send it. The person chooses their own password. Suspending someone signs them out at once.
- **Roles.** Roles, New role or Duplicate, tick permissions, save. The change applies to the person's next request. Nobody can give a permission they don't have, and the last Super Admin is protected.
- **SEO.** SEO, edit the site or a page, watch the length guidance and the search preview, publish. Each property has its own SEO part. The same screen lists missing and repeated titles and descriptions.
- **Customers and sales.** An enquiry on the website becomes a lead and still opens WhatsApp. Assign it, add follow-ups, match properties, book a visit, convert to a customer, open a deal and record the commission. The panel never sends a message by itself.

## Content migration

An empty database is filled once with all present texts, properties, articles, lists and images. An automated test compares the result with the original content, and the browser comparison found the same words and layout. A second start changes nothing. Original images were not deleted.

## Website binding

For 273 text values in 23 editors, a change was saved as a draft, checked as invisible to a visitor, published, seen by a visitor, and restored. Afterwards the page was identical to the page before.

## Images

PNG, JPG and an image imported from a public Cloudinary address were converted to WebP in several sizes. A broken file left the published image in place. No Cloudinary account was used, so delivery through Cloudinary is not claimed as tested.

## What the design does not have

These can be recorded but are not shown to visitors, because the design has no place for them: property videos, virtual tours, brochures for download, extra offices, and the property fields marked "Team only". Brand new public pages are not offered. Each needs a design decision from the owner.
