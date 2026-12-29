# Implementation progress

Updated 29 December 2026. Branch `cms-v4`. Nothing has been pushed or deployed, and the live Supabase database has not been changed.

| | |
| --- | --- |
| Completed | 36 of 38 feature areas; see [feature-gap-audit.md](feature-gap-audit.md) |
| Partly completed | None |
| Missing | None |
| Current task | Owner review |
| Next task | Go live, after the owner says yes; see [SETUP.md](SETUP.md) |
| Last verified commit | The one that contains this file |

## Test results

| Check | Result |
| --- | --- |
| Admin database tests | 27 of 27 pass on the local engine and on PostgreSQL 17 |
| Image tests on PostgreSQL 17 | Pass. Two that only apply to local test mode are skipped |
| Other tests | One fails: `enquiry.test.ts` expects WhatsApp number 8956393483, but the site uses 9265904773. It failed before this work. The owner has to say which is right |
| 12 acceptance scenarios | Pass |
| All admin screens at 1440 and 390 pixels | Open without errors |
| Type check, production build, Vercel build | Pass |

## Blockers

| Needed from the owner | Unlocks |
| --- | --- |
| Approval to go live | Database, Vercel settings, push |
| Supabase service-role key, set on the server | Image and document storage on the live site |
| Cloudinary values | Cloudinary delivery |
| The correct WhatsApp number | The failing test, and possibly the live number |
| The V3.0 brief | It was never found, so its items were judged from what V4.0 repeats |
