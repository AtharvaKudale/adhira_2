# Adhira Realtors UI/UX audit

## Executive summary

**Production readiness: hold full rollout. Overall UI/UX score: 71/100, provisional.** The one-page site has a clear visual hierarchy and the CMS has a consistent desktop structure. Launch blockers are concentrated in mobile navigation, keyboard continuity, enquiry recovery, and CMS session and draft handling. No P0 was confirmed in the tested local environment.

The public landing page rendered all 13 seeded sections. The CMS rendered all 32 top-level sections as Super Admin at desktop and 320 CSS px. All 12 built-in roles were exercised in independent browser sessions. Standard sign-in, invite acceptance, draft save, comparison, preview entry, history entry, and publish were exercised locally. The existing test suite passed **102/102 tests**. TypeScript checking and the production build passed.

This was an audit-only review. The runtime used disposable local test data. The checkout already had changes in package.json and package-lock.json. Those changes were outside the audit.

## Scope and evidence

- Source inspected across public sections, root route, theme switching and Studio, shared dialogs, CMS screens and primitives, and the permission and publishing paths needed to explain UI behavior. Browser evidence below includes reproducible steps and measured DOM or axe results.
- Windows headless Chrome with Playwright. Public layout sweeps at 320×568, 375×667, 390×844, 667×375, 768×1024, 1024×768, 1366×900, and 1440×900 CSS px. Super Admin route sweeps at 1366×900 and 320×568. Width, height, and rotation were emulated. Real phone keyboards, platform insets, mobile assistive technology, and browser-specific rendering remain open.
- axe-core on the landing page, representative public dialogs, Theme Studio, and seven CMS desktop screens. Automated results are scoped to the exercised state. Keyboard tests included Tab/Enter/Escape, tab arrow keys, and focus inspection. Manual screen reader output and complete zoom, text-spacing, and focus-obscuring checks remain open.
- External calls were blocked in browser automation. WhatsApp popup creation was checked without sending a message. Maps selection changed the iframe title and target, while third-party rendering, Google sign-in, and hosted storage remain open. No production credentials or data were used.
- Browser route coverage means the screen shell and available seeded state were exercised. It does not confer coverage of every mutation, permission combination, external integration, or long-list state. Source-confirmed mechanisms and unmeasured risks are distinguished from browser reproductions below.
- Priority is rollout urgency. Severity is user impact. Complexity is S for a localized change, M for a shared component or flow, and L for changes spanning several screens or requiring a broader integration change.

## Prioritized findings

### Mandatory before production

| ID | Priority · severity | Module | Decision |
| --- | --- | --- | --- |
| UX-01 | P1 · High | Public mobile navigation | Restore access to all menu actions at short viewport heights. |
| UX-02 | P1 · High | Site visit enquiry | Provide a reliable WhatsApp fallback and visible recovery when the hand-off or lead save fails. |
| UX-18 | P1 · High | Site visit lead capture | Correct the silent lead drop on rapid valid form entry. |
| UX-03 | P1 · High | CMS Media Library | Surface the loading failure and offer a working retry. |
| UX-04 | P1 · High | CMS sessions and drafts | Protect edits on sign-out and recover from expired sessions and sign-out failures. |
| UX-05 | P1 · High | Public dialogs and booking | Keep keyboard focus at the opener or at the destination form. |
| UX-06 | P1 · High | Public contrast | Correct contrast on project facts, labels, and primary actions across presets. |
| UX-07 | P2 · Medium | CMS tabs | Implement the expected tab keyboard and screen-reader interaction. |
| UX-08 | P2 · Medium | CMS restricted navigation | Remove actionable shortcuts to screens the role cannot open. |
| UX-09 | P2 · Medium | Public enquiry validation | Focus the first invalid field and make required fields discoverable. |
| UX-10 | P2 · Medium | Theme Studio | Repair narrow-screen reflow and inaccessible swatch and import controls if the Studio remains publicly enabled. |

### Recommended improvements

| ID | Priority · severity | Module | Decision |
| --- | --- | --- | --- |
| UX-11 | P2 · Medium | Public project tile naming | Align the tile's visible cue and accessible name. |
| UX-12 | P2 · Medium | CMS public preview and back navigation | Keep the selected page context and give View a correct destination. |
| UX-13 | P2 · Medium | CMS mobile header | Preserve the full screen title at narrow widths. |
| UX-14 | P2 · Medium | Public media and theme startup | Reduce initial image contention and measure first-paint theme consistency. |
| UX-15 | P2 · Medium | CMS large collections | Measure and bound media-grid rendering and make board limits explicit. |
| UX-16 | P3 · Low | CMS loading and design tokens | Add initial sign-in feedback and centralize repeated state and control styles. |
| UX-17 | P2 · Medium | CMS layout and public anchors | Catch CMS changes that leave CTAs and links pointing to hidden sections. |

## Issue register

### UX-01 — Short viewports clip the mobile navigation
**P1 · High · M · Browser verified.** Header, mobile menu. **Code:** src/components/site/Header.tsx:71–99.

- **Evidence and current behavior.** At 667×375, open the menu. Its content extends to 601 px, the dialog is 375 px tall, and computed overflow-y is visible. Contact and the booking CTA lie below the viewport. At 320×568, the final email ends at 601 px. The landscape screenshot showed Blogs partially clipped and Contact absent.
- **Expected / root cause.** Every item should remain reachable. The full-height dialog uses fixed large padding and stacks its contents without a scrollable inner area.
- **Fix / acceptance.** Make menu content scroll within the dialog, retain an accessible close control, and include mobile safe-area padding. In both reproductions, touch and Tab can reach every link, booking, phone and email, and Escape returns focus to Open menu.

### UX-02 — Enquiry status can report success without confirming the hand-off
**P1 · High · M · Browser failure injection and source verified.** Site Visit. **Code:** src/components/site/Visit.tsx:40–57, 124; src/lib/cms/site.functions.ts:26; src/lib/cms/enquiry.server.ts:18–47.

- **Evidence and current behavior.** With valid input, Chrome created a popup and observed a local POST response. Force the browser popup to fail or block the lead POST and submit again. With the popup stubbed to return null, Chrome still displayed “WhatsApp has opened.” The UI uses the same note regardless of lead persistence. The background call suppresses its rejection.
- **Expected / root cause.** A visitor can recover the prepared message and understand the next action. One unconditional boolean controls the status, while lead save has no surfaced outcome.
- **Fix / acceptance.** Show an explicit WhatsApp link as a fallback and differentiate hand-off from lead-save feedback. Keep typed details available and use the existing deduplication path for retry. With popup denied, offline, failed POST, and retry, the UI offers a working recovery action, creates at most one local lead per retry sequence, and still requires the visitor to press Send in WhatsApp.

### UX-03 — Media Library can load indefinitely after a failed request
**P1 · High · S · Browser verified with injected failure.** CMS Media Library. **Code:** src/features/admin/context.tsx:49–56; src/features/admin/AdminApp.tsx:178–182; src/features/admin/ui.tsx:173–189.

- **Evidence and current behavior.** Return HTTP 503 for the local Library request and open Media Library. The Loading status remained present after the response and no Try again button appeared.
- **Expected / root cause.** Show a useful error and retry. The provider swallows the request error, and the screen maps a null library to loading unconditionally.
- **Fix / acceptance.** Track the request state explicitly and reuse the CMS State component's error and retry path. A failed request announces an error. Restoring the endpoint and selecting Try again loads the grid without refreshing the page.

### UX-04 — CMS sign-out and session interruption can lose work or strand staff
**P1 · High · M · Browser verified, including injected failures.** CMS auth and editors. **Code:** src/features/admin/AdminApp.tsx:34–65; src/features/admin/context.tsx:58–61, 79–97; src/features/admin/api.ts:12–23; src/features/admin/ui.tsx:134–183.

- **Evidence and current behavior.** Edit Hero without saving, select Sign out, then sign back in. No leave prompt appeared and the original value returned. A simulated sign-out 503 left the user signed in with no alert. A simulated dashboard 401 displayed the error and Try again but offered no sign-in path.
- **Expected / root cause.** Dirty sign-out offers a way to stay or deliberately leave. Failed and expired sessions have clear recovery. Sign-out changes session state outside the navigation blocker, and the signed-in tree does not render the outer action error or interpret 401 as reauthentication.
- **Fix / acceptance.** Reuse the dirty-state guard for sign-out, expose progress and errors, and coordinate session-expiry recovery centrally. At minimum, preserve input through a failed logout and offer a safe route back to sign-in and the original destination on expiry. Test confirmation, cancellation, 503, and expired session while viewing and editing.

### UX-05 — Closing public detail dialogs loses keyboard focus
**P1 · High · M · Browser verified.** Project details, article dialog and gallery. **Code:** src/components/site/Projects.tsx:57, 90, 163; src/components/site/Blogs.tsx:38, 47; src/components/site/Gallery.tsx:58, 72; src/routes/index.tsx:83–95.

- **Evidence and current behavior.** Focus a project, guide, or photo opener, press Enter, then Escape. Chrome reports document.body as active in all three cases. Privacy policy and Website themes returned focus to their trigger in the same test. Booking sets interest and scrolls by timer without moving focus to the form.
- **Expected / root cause.** Escape, close, and backdrop dismissal restore the actual opener. A booking action places focus in the form context. These controlled dialogs lack a linked DialogTrigger or shared return-focus handler, and the booking callback only scrolls.
- **Fix / acceptance.** Record the initiating control and use the dialog close lifecycle for restoration. Focus the visit heading or first form field on a booking transition, with a stable fallback for a direct project URL. Verify keyboard continuity for card, category, article, and gallery entry points on close and Escape.

### UX-06 — Public labels and primary actions have insufficient contrast
**P1 · High · S · Browser and axe verified.** Projects. **Code:** src/components/site/Projects.tsx:75–87; src/components/site/Intro.tsx:132; src/components/site/Header.tsx:57–64; src/components/site/ui.tsx:9–21; src/styles.css:92–241.

- **Evidence and current behavior.** The seeded default desktop axe scan found 12 project fact labels, including Total area and Plot sizes. The measured example was 3.97:1 for 12 px text, below the 4.5:1 normal-text target. Selecting each official preset via Website themes yielded 12 failing nodes in V1, 19 in V2, and 124 in V3 in the desktop scan. Examples included a V2 small section label at 2.03:1 and V3 primary CTA text at 4.04:1.
- **Expected / root cause.** Facts remain legible in every enabled preset. V1 uses a 55% paper foreground on a themed panel. V2 and V3 also use shared foreground and surface pairings that fall below the target in those presets.
- **Fix / acceptance.** Use a tested semantic foreground for muted text on dark panels and preserve the existing hierarchy. Normal-size project facts, section labels, CTA text and company facts reach 4.5:1 in all enabled presets. Verify nearby text surfaced by the preset axe scans. Recheck gallery counter and overlay text separately on representative images.

### UX-07 — Shared CMS tabs do not support arrow-key navigation
**P2 · Medium · M · Browser verified.** Leads; shared by catalog, people, SEO and slot editing. **Code:** src/features/admin/ui.tsx:199–231; src/features/admin/People.tsx:642–661; src/features/admin/SlotField.tsx:179–180.

- **Evidence and current behavior.** Open Leads and focus Board. ArrowRight leaves Board focused and selected. That view had zero tabpanels. Shared tabs expose tab roles and selection but do not bind a panel or implement a roving tab stop.
- **Expected / root cause.** Tabs behave as a single composite with predictable keyboard movement and a named active panel. The shared implementation provides click handling only.
- **Fix / acceptance.** Reuse a primitive that provides the full interaction, or extend the shared implementation. Tab enters the selected tab, arrow keys move between tabs, Home/End work, and the panel is named by its tab. Verify Board/Table, property editor, person page, SEO, and image sources.

### UX-08 — Restricted roles see shortcuts that end in access denial
**P2 · Medium · S · Browser verified.** Website Pages and Featured and Order. **Code:** src/features/admin/Website.tsx:86–92; src/features/admin/Catalog.tsx:797–804; src/features/admin/AdminApp.tsx:72–105; src/features/admin/sections.ts:57–251.

- **Evidence and current behavior.** Content Editor can select Property details and click Open properties, which leads to “Your role does not include this screen.” Sales Agent sees Open the Projects section in Featured and Order with the same result.
- **Expected / root cause.** In-context shortcuts should obey the same destination rules as the sidebar, including specific document permissions. Those buttons render without checking destination availability. The denied screen was shown as expected when approached by direct URL.
- **Fix / acceptance.** Resolve shortcuts through the same section and document access checks as the destination. The two links disappear for those roles, stay available to authorized staff, and direct denied URLs retain an understandable recovery message.

### UX-09 — Enquiry validation leaves focus on the submit button
**P2 · Medium · S · Browser verified.** Site Visit. **Code:** src/components/site/Visit.tsx:40–49, 85–119.

- **Evidence and current behavior.** Submit a blank form at 390×844. Two fields receive aria-invalid and associated alert text, but focus remains on the last button with no ID. The required name and phone controls lack a required indicator or required semantics.
- **Expected / root cause.** People can find the first correction immediately and tell which fields are required before submission. The validation handler updates state and returns without directing focus, and requiredness exists only in custom validation.
- **Fix / acceptance.** Keep the existing inline messages and link them to the inputs. Mark required fields in visible copy and semantics, then focus the first invalid field after submission. On mobile and keyboard-only desktop, blank name/phone and invalid dates are discoverable and the corrected submission works.

### UX-10 — Theme Studio overflows at 320 px and has unnamed controls
**P2 · Medium · M · Browser and axe verified.** Website themes and Studio. **Code:** src/components/site/ThemeSwitcher.tsx:66–86; src/features/theme-studio/ThemeStudio.tsx:648–656; src/styles.css:575–652, 690–732, 803–815.

- **Evidence and current behavior.** At 320×568, open Website themes and create a custom theme. The Studio measured 257 px client width and 308 px scroll width. At 390, 768 and 1366 px the Studio's measured client and scroll widths matched. axe flagged 14 spans using unsupported aria-label in the official palette cards and the focusable visually hidden JSON file input without a label.
- **Expected / root cause.** Editing, preview mode selection and import fit the available width and read clearly to assistive technology. Several nested controls have fixed size or flex width assumptions, and decorative and actionable color elements use inconsistent naming semantics.
- **Fix / acceptance.** Reflow controls against the actual modal content width and keep the preview within the panel. Give named swatch context using valid markup and expose one labeled import action. At 320 px and enlarged text, menus, HEX inputs, copy/reset and preview actions are reachable with no horizontal document scrolling or unlabeled tab stops.

### UX-11 — Project image buttons have mismatched visible and accessible labels
**P2 · Medium · S · Browser and axe verified.** Projects. **Code:** src/components/site/Projects.tsx:54–66; src/components/site/ui.tsx:49–55.

- **Evidence and current behavior.** axe reported six label-content-name mismatches. For example, the button named Explore Vanbhoomi contains visible Representative image text. The separate Explore Project button conveys the actual action.
- **Expected / root cause.** The visible action phrase and spoken name correspond, and the photo disclosure remains associated with the image. The card nests the disclosure as text inside a button with an overriding aria-label.
- **Fix / acceptance.** Treat the disclosure as image context and give the interactive region a matching visible and accessible action. Preserve the representative-photo disclosure. All six cards pass the name-matching check, and their accessible names identify the project.

### UX-12 — Website Pages loses context on Back and points View to the homepage
**P2 · Medium · S · Browser and source verified.** CMS Website Pages. **Code:** src/features/admin/Website.tsx:36–46, 84–101; src/lib/cms/documents.ts:983–1029.

- **Evidence and current behavior.** Select Property details. Its View control targets / even though the card describes /?project=…. The generic View link is identical for Homepage, Property details, Article and Privacy. Browser Back from the collection restores the Homepage selection because the selected page is component-local state.
- **Expected / root cause.** A preview action takes staff to a meaningful example or the related destination. Back restores the preceding selection. The View href is fixed and the selected page is not in route state.
- **Fix / acceptance.** Persist the selected page in route state and use context-aware preview labels and targets. Confirm View and Back from all four page types with seeded content and with an empty property or article collection.

### UX-13 — CMS mobile header truncates long screen names
**P2 · Medium · S · Browser verified.** CMS shell. **Code:** src/features/admin/AdminShell.tsx:79–105.

- **Evidence and current behavior.** At 320×568, Drafts and Publishing has 128 px available against 176 px text scroll width. CSS truncates the only page h1 next to the menu and View Site.
- **Expected / root cause.** Staff can see the full screen name while retaining both actions. The fixed single-row header gives its remaining width to a truncating heading.
- **Fix / acceptance.** Allow long headings to wrap or give them a full-width row on short widths. At 320 px with enlarged text, Drafts and Publishing, Business Information, and Roles and Permissions are legible without overlapping buttons.

### UX-14 — Startup downloads secondary hero images and restores theme after mount
**P2 · Medium · M · Image loading verified; first-paint flash is a source-based risk.** Public hero and theme provider. **Code:** src/components/site/Intro.tsx:19–45; src/components/site/ui.tsx:30–44; src/context/ThemeProvider.tsx:21–41.

- **Evidence and current behavior.** The DOM contains three eager hero images. One has high priority and two inactive images have low priority. At a 390 px emulated viewport, the two inactive 800 px WebP responses totalled roughly 167 KB encoded in the dev trace. The provider starts with the default and applies a saved preset in an effect. This audit did not establish a field LCP, CLS, or flash duration.
- **Expected / root cause.** Give the initially visible image network precedence, and paint a stored preset consistently on return. The slideshow mounts all images eagerly, and theme restoration occurs after render.
- **Fix / acceptance.** Defer secondary image fetching until needed or after the active image is ready. Verify slideshow transitions and responsive candidates before changing the strategy. In a production build with a cold mobile throttle, compare request order and LCP against baseline, check the first frame on a saved nondefault preset, and confirm no blank slide or flash.

### UX-15 — CMS collections need large-data safeguards
**P2 · Medium · L · Source-confirmed behavior, load impact unmeasured.** Media Library and Leads Board. **Code:** src/features/admin/context.tsx:49–56; src/features/admin/MediaLibrary.tsx:44–64, 116–144; src/lib/cms/media-store.server.ts:43–52; src/lib/cms/crm.server.ts:390–418; src/features/admin/People.tsx:725–805.

- **Evidence and current behavior.** The provider retrieves the library for media-enabled staff even on screens that do not show it. The grid maps every filtered asset into the DOM. The Leads API returns a total per stage and caps returned cards at 40 per stage. Small seeded lists cannot establish delay or scrolling cost.
- **Expected / root cause.** Large libraries keep first navigation and filtering responsive, and an incomplete board makes its cap discoverable. Current retrieval and rendering scale with media count, and stage totals and visible cards use different limits.
- **Fix / acceptance.** Load media from consumers that need it and paginate or virtualize if profiler data warrants it. Expose a way to see all filtered leads from a capped stage. With 1,000 local media items and 41 matching leads in a stage, report scripting and response budgets, retain stable keyboard focus, and make the 41st lead reachable without guessing.

### UX-16 — Loading and visual tokens vary across CMS states
**P3 · Low · M · Source verified; slow-session presentation follows directly from the rendered branch.** CMS shell and primitives. **Code:** src/features/admin/AdminApp.tsx:34–42, 186–191; src/features/admin/ui.tsx:27–60, 166–194; src/features/admin/admin.css; src/styles.css:359–425.

- **Evidence and current behavior.** Before the session resolves, the empty Centered panel hides itself. Other screens render an animated slate skeleton and use raw slate for an empty-state border alongside scoped CMS tokens. A slow initial response can therefore look blank.
- **Expected / root cause.** Startup and content loading share recognizable, accessible states. Skeleton motion and colors follow the admin theme and motion preference. Initial auth and content each implement loading independently.
- **Fix / acceptance.** Share the admin loading and recovery treatment and replace repeated raw state colors with scoped tokens as affected screens change. A delayed session shows a named status and retry on failure, and reduced-motion users see a static placeholder.

### UX-17 — CMS section visibility can leave dangling public anchors
**P2 · Medium · M · Source-confirmed configuration risk; defaults verified.** Website layout and public links. **Code:** src/routes/index.tsx:91–120; src/components/site/Header.tsx:35, 48–95; src/lib/cms/documents.ts:840–845, 1042–1057.

- **Evidence and current behavior.** All seeded public anchor links resolved in the default homepage. The renderer removes disabled sections, while navigation and CTA targets use editable copy or literal IDs. Turning off Projects or Blogs while leaving those targets enabled can create no-op links. CMS validation already requires Hero and Visit to stay visible.
- **Expected / root cause.** Publishable configuration keeps navigation and conversion destinations discoverable. Layout visibility and link references are evaluated independently.
- **Fix / acceptance.** Validate or warn about broken internal destinations for optional sections. In a disposable dataset, disable Blogs and Projects one at a time. Public links either reach valid destinations or are intentionally omitted, and the admin explains affected links before publishing.


### UX-18 — Rapid valid form entry can silently skip CRM capture
**P1 · High · M · Browser verified.** Site Visit and CMS Leads. **Code:** src/components/site/Visit.tsx:33, 51–57, 85; src/lib/cms/enquiry.server.ts:11–19; src/lib/cms/site.functions.ts:26–32.

- **Evidence and current behavior.** Fill valid name and phone values and submit within two seconds of first focusing the form, as can happen with autofill. In a disposable browser run, submission took 152 ms from the first fill. The POST returned HTTP 200, the hand-off note appeared, and the matching lead count was zero. The slower control submission returned HTTP 200 and created one matching lead.
- **Expected / root cause.** Legitimate autofill users can submit a valid enquiry and get a recoverable outcome if lead capture fails. The client measures time from first form focus. The server silently ignores submissions below its minimum and the wrapper always returns an OK result for that branch.
- **Fix / acceptance.** Adjust the interaction and response contract to support legitimate autofill while preserving server-side abuse protection. Reproduce with browser autofill, a fast keyboard flow and ordinary typing. One CRM lead exists after each valid accepted submission with capture enabled, and rejected or failed capture never presents as a saved lead. Verify duplicate and spam handling in staging.


## Screen-by-screen coverage

**Rendered** means the screen or section appeared and its visible controls were inspected. **Exercised** means the named interaction was driven in Chrome. Open items remain in the regression checklist.

### Public website

| Screen or component | Coverage and result |
| --- | --- |
| Header, desktop navigation, skip link | Rendered at desktop and mobile sizes. All initial internal anchor targets resolved. Mobile menu opened and closed by keyboard, with clipping reproduced in short views. UX-01 and UX-17. |
| Hero and carousel | Rendered in the visual and responsive sweep. The initial photo uses high priority. Every slide has accessible controls and reduced motion starts with the slideshow stopped. Secondary eager requests verified; autoplay timing on a physical device remains open. UX-14. |
| Company facts and About | Rendered with seeded facts, copy, imagery and leadership content. Long CMS copy and screen reader reading order remain open. |
| Projects and category cards | Project filter returned six All, three Ongoing and three Pre-Launch cards. From a card, the detail dialog opened with the property title, and the booking action scrolled to Visit with Vanbhoomi populated. Direct /?project=vanbhoomi opened the correct dialog, and Escape removed the query. From keyboard, close and booking left focus on the body. Contrast and accessible naming confirmed. Category-to-form prefill for non-project categories remains open. UX-05, UX-06, UX-11 and UX-17. |
| Why Adhira, buying journey and reviews | Rendered at desktop, tablet and mobile viewport sizes. No targeted interaction applies to the seeded static content. Profile, testimonial or typography stress with longer edited copy remains open. |
| Gallery | A photograph dialog opened with caption and labeled navigation. Escape lost focus. Physical swipe, image rotation and every photo asset remain open. UX-05 and UX-06. |
| Blogs and article reader | Two guide buttons rendered. A guide opened with its title and closed with Escape. Focus returned to the body. All in-body external links and guide-to-enquiry paths remain open. UX-05. |
| Locations | Selecting Our office changed the map frame title to the office. Embedded map rendering and external directions remain open. |
| FAQ | The first item toggled and aria-expanded changed on open and close. Full screen reader and multiple-item traversal remain open. |
| Visit / WhatsApp and lead capture | Empty submission exposed two linked errors and left focus at submit. A valid local conversion yielded HTTP 200 and exactly one matching lead, and its detail opened in the CMS. A separate browser run observed popup creation. A rapid-entry trial produced zero matching leads. No message was sent. UX-02, UX-09 and UX-18. |
| Footer, floating WhatsApp and privacy | Footer targets resolved; Privacy opened and restored trigger focus. Floating WhatsApp navigation and outbound destinations require real browser/device checks. |
| Preset themes and Theme Studio | All three presets applied and V2 persisted after reload. Studio opened with the live iframe. Mobile preview selection, invalid HEX feedback, local save, palette JSON download and locally prepared submission were exercised. Reopen, JSON import, PDF, cross-browser persistence and device sharing remain open. UX-06 and UX-10. |
| Not Found, error and preview boundaries | A made-up URL returned HTTP 404 with the Not Found content. Generic rendering-error recovery was source reviewed. Admin preview opened an iframe pointing to the correct draft URL; per-content preview fidelity and signed-out preview recovery remain open. |

### CMS

| Section | Coverage and result |
| --- | --- |
| Staff Sign In, welcome links and shell | Wrong password feedback, local sign-in, eleven one-time invites accepted against the local endpoint, role-specific sessions, sign-out and return to sign-in verified. The invitation drawer opened. Reset-link completion, Google OAuth, suspended accounts, and initial offline recovery remain open. UX-04, UX-13 and UX-16. |
| Dashboard | Seeded summary rendered under all roles. Injected 401 exposed no sign-in action. Counts and dashboard links on assigned production-like data remain open. UX-04. |
| Drafts and Publishing | Seeded empty states rendered. Hero save, comparison, history drawer, preview and publish exercised independently. Scheduling time zones, conflict recovery, and due dates remain open. UX-13. |
| Notifications | Seeded empty state rendered. Notification rules, unread counter changes, mark read, and permission changes after receipt remain open. |
| Properties | Seeded list, Vanbhoomi editor, create drawer and CSV import drawer rendered. Bulk action, CSV commit, file attachments, archive/restore and purge remain open. Shared editor tabs are covered by UX-07. |
| Featured and Order | Seeded order and featured controls rendered. Sales Agent shortcut reproduced. Reordering persistence and the homepage collection order remain open. UX-08. |
| Property Lists | Seeded category view and list chooser rendered. Individual master-list permissions, image editing and in-use archive behavior require extended mutation coverage. |
| Website Pages | All four page types were visible. Property detail selection, View URL and Back were checked. All 21 CMS document editor entries rendered, including both SEO documents. UX-08, UX-12 and UX-17. |
| Hero, Header and Menu, Footer, Business Information | Individual sections and the corresponding document editors rendered. Hero mutation workflow was exercised on disposable data. Header, footer, business updates and cross-site propagation remain open. |
| Articles | Seeded article list, create drawer and an existing article editor opened. Full article lifecycle, scheduling and search performance remain open. |
| Media Library | Seeded grid loaded. A local WebP upload reached Ready and Converted to WebP. The URL import panel opened. An injected outage reproduced perpetual loading. Hosted upload, actual URL import, asset lifecycle and publish require additional runs. UX-03 and UX-15. |
| Maps and Embeds | Seeded list and checker controls rendered. Hosted previews, unsupported URL errors and role-specific Edit destinations remain open. |
| SEO | Overview rendered and both homepage and site metadata editors opened. Share-card output, metadata after publish and property-specific controls remain open. |
| Redirects | Seeded empty state and add drawer rendered. Create, target validation, hit counts and browser redirects remain open. |
| Leads | Board and Table controls, seeded state, add drawer, one captured lead detail and Sales Agent scoped empty list verified. Board keyboard behavior failed. CRM interactions including activity, stage move, convert, merge, shortlist and private documents remain open. UX-07 and UX-15. |
| Customers | Seeded empty state and add drawer rendered. Customer detail, activity, shared files and back navigation with seeded records remain open. |
| Follow-ups and Tasks; Site Visits | Lists, filters, empty states and both add drawers rendered. Completion, assignment, reschedule and records in the Calendar remain open. |
| Calendar | Month controls and visit/task filters rendered at desktop and narrow size. Populated day overflow, navigation, and date-zone boundaries remain open. |
| Bookings and Deals; Commissions | Lists and both add drawers rendered. Stage changes, approval, financial scope, exports, and completed records remain open. |
| Reports | Reports selector and seeded state rendered. Report correctness with role-scoped data, filtering and CSV downloads remain open. |
| Users | List, filters and invite drawer rendered. Role accounts were provisioned using the same local invite endpoint and accepted through the local welcome endpoint. User editing, account suspension and reset flow remain open. |
| Roles and Permissions | Built-in role list and Add a role drawer rendered. Role editing on a custom role and delegated permission boundaries remain open. |
| Audit Log | Populated from audit sign-ins and invitations. Event detail, date filtering and exports remain open. |
| Security | Password form and session controls rendered. Clean sign-out and simulated expiry tested in the shell. Password change, reset, and revocation across two authenticated browsers remain open. UX-04. |
| Integrations | Status cards rendered in isolated local mode. Hosted status and external service behavior remain open. |
| Backup and Recovery | Seeded screen and role-visible controls inspected. Backup content, export and restore remain open pending an isolated staging round trip. |
| System Health | Local database and migration status rendered. Hosted connection failures and retry behavior remain open. |
| Website Settings | Document editor rendered. Theme switcher, enquiry save and sign-in duration toggles remain open for end-to-end staging checks. |

### Role coverage

Each role opened Dashboard and the allowed sidebar destinations, then a representative unavailable destination where applicable. Counts include Dashboard, Notifications and Security. Evidence covers discoverability of sections and selected action visibility, with broader combinations and row-level operations remaining open.

| Built-in role | Visible sections | Role-specific browser observation |
| --- | ---: | --- |
| Super Admin | 32 | Full route sweep, sample content editors, sign-in/out, Hero draft and publish. |
| Admin | 32 | Full menu and route sweep. Backup restore authorization with an existing backup remains open. |
| Website Content Manager | 17 | Website, publishing and media areas visible; Property Lists denied. |
| Content Editor | 12 | Hero Save draft visible and Publish absent. Properties denied, although a Website Pages shortcut was shown. |
| Property Manager | 12 | Properties, media, lists and related work visible; Website Pages denied. |
| Sales Manager | 16 | Sales and staff lookup areas visible; Property Lists denied. |
| Sales Agent | 14 | The same lead search returned one unassigned record for the owner and zero for Sales Agent. Featured shortcut led to a denied Website screen. Explicit two-user row assignment and reassignment remain open. |
| CRM Manager | 15 | CRM areas visible; Property Lists denied. |
| SEO Manager | 11 | SEO and redirect areas visible; sampled unavailable section denied. SEO save/publish remains open. |
| Media Manager | 9 | Media access visible; Property Lists denied. |
| Accountant | 8 | Customers, deals, commissions and reports visible; Properties denied. |
| Read-Only User | 16 | Hero fields disabled and save/publish controls absent; Redirects denied. |

## Design system recommendations

- Keep the approved public editorial treatment and scoped navy CMS styling. Define reusable foreground tokens for text on tinted panels, over photographs, and on status surfaces. Verify each public preset separately and keep admin overrides inside the existing admin scope.
- Use the existing shared CMS button, field, notice, drawer and state components as the consolidation points. Standardize action hierarchy, minimum size, focus styling, pending labels and error recovery. Use the same tab and dialog behavior across their current consumers.
- Keep the public CTA styling and editor-controlled copy. Add new public instructions or recovery text to the CMS document definitions, and add any new public image through the established slots if needed.
- Establish a small visual matrix with default and alternate palettes, compact and wide widths, increased text size, errors, disabled controls and the keyboard-focus state. Use representative data and long edited text. Avoid unrelated visual changes in the initial release.

## Performance assessment

Responsive WebP candidates and explicit image dimensions were present, and most public images use lazy loading. The hero request strategy and whole-library fetching are the most concrete optimization candidates. Shared CMS tables use table containers and several record lists use pagination. The production build emitted a 76.14 kB gzip main index chunk, a 57.13 kB gzip admin chunk, and a 21.27 kB gzip global stylesheet. These are individual output sizes, and browser interaction measurements came from Vite dev and a local database. Production route transfer totals and field conversion latency remain unmeasured. Profile a production build on a throttled mobile browser and with a populated CMS. Save comparable cold-load and navigation traces for LCP, CLS, interaction latency, transfer size and record counts. UX-14 and UX-15 define the target experiments.

## Roadmap and release gate

1. **Phase 1 — Restore critical user journeys.** Fix UX-01 through UX-06 and UX-18. Re-run booking, keyboard modal transitions, sign-out while dirty, expired session recovery, media outage recovery and official preset contrast.
2. **Phase 2 — Complete accessibility and role checks.** Deliver UX-07 through UX-10. If Theme Studio stays public, include its 320 px and keyboard acceptance tests in the gate. Re-run the role matrix with populated, assigned records and direct URL checks.
3. **Phase 3 — Improve polish and scale.** Resolve UX-11 through UX-17, benchmark the production build, and address work revealed by large-data and device checks.
4. **Staging sign-off.** Use the [implementation and regression checklist](UI_FIX_CHECKLIST.md) with a staging environment, disposable role accounts, test storage, a configured Google account, iOS Safari and Android Chrome. Verify OAuth, map rendering, WhatsApp app hand-off, mobile keyboards and safe areas, provisioned storage and backup recovery. Keep the rollout on hold until the mandatory fixes and these integration checks have evidence.

## Overall score

| Area | Available | Awarded | Basis |
| --- | ---: | ---: | --- |
| Visual design and hierarchy | 20 | 17 | Coherent public and admin styles; small text and mobile heading limitations. |
| Navigation and task completion | 20 | 14 | Core local conversion and CMS content paths operate; mobile menu, misleading shortcuts and missing recovery cost points. |
| Responsive behavior | 15 | 11 | Baseline widths render; short-height menu, Studio and admin title fail targeted checks. |
| Accessibility | 20 | 12 | Many labeled controls and modal primitives; focus loss, contrast, tab conventions and naming need changes. |
| Components and design system | 10 | 8 | Shared primitives and semantic tokens exist with gaps in state and behavior consistency. |
| Performance | 10 | 6 | Responsive images and lazy loading are present. Initial image contention and large library behavior need profiling. |
| Role and session UX | 5 | 3 | Main menu filtering worked across sampled roles; permission shortcuts and session recovery remain open. |
| **Total** | **100** | **71** | **Provisional local audit score.** |

### Evidence required to close remaining coverage

Please provide a staging URL with disposable Google OAuth and storage configurations, plus access to iOS Safari and Android Chrome on physical devices. A screen reader pass should cover VoiceOver or TalkBack on mobile and NVDA on Windows. Share access through your normal credential process. The local audit covered twelve built-in roles without requiring production accounts.

