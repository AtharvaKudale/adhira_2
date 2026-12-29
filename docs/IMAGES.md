# Website images

Every image on the public site can be changed at `/admin`: upload a file, import it from an address, or pick one from the Media Library. Images become WebP, wait as a draft, and go live when you publish. Until something is published in a section, the site shows its built-in photo.

## Try it on a computer

1. Copy `.env.example` to `.env.local`, set `ADMIN_MODE=local`, and choose a test email and password.
2. Run `npm run dev` and open `http://localhost:8080/admin`. The sample login is shown on that page.

Test images are kept in `.data/`, which git ignores. This mode refuses to run on Vercel or Cloudflare.

## Switch it on for the live site

1. Run `docs/supabase-images.sql` in the Supabase SQL editor. It adds two tables and one private bucket and changes nothing that exists.
2. In Vercel, set `ADMIN_MODE=supabase`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, then deploy.
3. Sign in at `/admin` with a staff account whose role is `SUPER_ADMIN` or `EDITOR`.

Conversion needs a Node host such as Vercel. The image library does not run on Cloudflare Workers.

## Cloudinary (optional)

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` on the server. Newly published images are then delivered by Cloudinary as WebP. Main storage always keeps a copy. The site stops sending images to Cloudinary at 90% of any plan limit, or if Cloudinary fails, and uses main storage instead.

## How it works

| Part | File |
| --- | --- |
| Which images can be changed | `src/lib/media/slots.ts` |
| Size and quality targets | `src/lib/media/types.ts` |
| Checking and converting files | `src/lib/media/pipeline.server.ts` |
| Importing from an address | `src/lib/media/import-url.server.ts` |
| Storage: this computer or Supabase | `src/lib/media/store.server.ts` |
| Cloudinary | `src/lib/media/cloudinary.server.ts` |
| Drafts, publishing, saved versions, deletion | `src/lib/media/service.server.ts` |
| Admin screens | `src/features/admin/` |

- Accepted: PNG, JPG, WebP, AVIF and TIFF, up to 20 MB and 60 megapixels. HEIC, BMP and GIF are refused with an explanation because the image library can't read them safely here.
- File names contain a hash of the contents, so a replaced image always has a new address and no cache needs clearing. Visitors see a change within 30 seconds.
- Originals and drafts are private. Published WebP files are public.
- An image can't be deleted while the site, a draft or one of the last 20 saved versions uses it.
- Request limits are counted per server instance, so on Vercel they are approximate.

## Results of tests 66 to 110 (29 December 2026)

"Automated" means `npm test`. "Browser" means checked in Chrome.

| Tests | Result | Evidence |
| --- | --- | --- |
| 66 to 69 | Pass | Automated: each output is decoded and confirmed as WebP |
| 70 | Import passes; account not tested | Images were imported from Cloudinary's public demo address. Uploading to and delivering from your own Cloudinary account has only run against a stand-in server, because no credentials exist |
| 71 | Pass | Automated, plus a real import from Pexels |
| 72 to 78 | Pass | Automated: bad, temporary, private-network and metadata addresses; disguised, damaged and oversized files; a 144-megapixel bomb |
| 79 to 81 | Pass | Automated: shape, exact transparency, rotation; GPS data removed |
| 82 to 87 | Pass | Automated and browser |
| 88 to 92 | Pass | Automated and browser |
| 93 to 95, 109 | Pass | Old and new builds compared at 1440, 820 and 390 px wide: same markup, same position and styling for all 22 images, no pixel changes attributable to this work |
| 96, 97 | Pass | The first hero photo loads first at high priority; photos below the fold load lazily. Already true before this work, and unchanged |
| 98 to 101 | Pass | Automated |
| 102 | Pass | Automated, plus row-level security checked on a local Supabase with editor, sales and signed-out access |
| 103 | Pass | No built-in image was changed; see `image-audit.md` |
| 104 | Pass | Automated and browser: any saved version, or all original photos, can be restored |
| 105 | Pass | Automated: the secret never appears in a response or an upload |
| 106 | Pass | Automated: Cloudinary failing and storage failing both keep the published image |
| 107 | Pass | Nothing was bought, upgraded or activated |
| 108 | Pass | Below |
| 110 | Pass | All sections use one editor with the three methods |

## Performance

Lighthouse, mobile, middle of three runs, on a local production build:

| | Before | After |
| --- | --- | --- |
| Performance score | 96 | 96 |
| Largest Contentful Paint | 2.18 s | 2.19 s |
| Cumulative Layout Shift | 0 | 0 |
| Total Blocking Time | 54 ms | 58 ms |
| Image requests | 5 | 5 |
| Image transfer | 261 KB | 261 KB |
| Slowest image (local server) | 10 ms | 12 ms |
| Page transfer | 1,125 KB | 1,134 KB |

There is no speed gain, because the built-in photos already were optimized WebP. The benefit is that new photos get the same treatment automatically. Interaction to Next Paint needs real visitors, so it was not measured. The largest remaining cost is JavaScript and web fonts, not images.
