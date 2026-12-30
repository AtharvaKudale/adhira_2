# Adhira Realtors UI fix checklist

Use this with the [UI/UX audit report](UI_UX_AUDIT_REPORT.md). Check off each item after recording the build, test account or role, viewport, and an observed result. Use disposable staging data for writes.

## Phase 1 — Mandatory launch fixes

- [ ] **UX-01 · P1 · M** — Make the mobile menu scroll within its viewport and keep its close control accessible. At 320×568 and 667×375, reach all menu items, CTA, phone and email by touch and keyboard. Verify Escape and close return focus to Open menu.
- [ ] **UX-02 · P1 · M** — Add a WhatsApp fallback link and explicit lead-save recovery. Test a normal submit, blocked popup, aborted POST and retry with the same values. Verify exactly one lead for the retry sequence and confirm WhatsApp requires a manual Send.
- [ ] **UX-18 · P1 · M** — Support legitimate rapid autofill submissions without silently dropping CRM leads. Verify sub-two-second, keyboard and ordinary typing cases with capture on, and rerun duplicate and spam handling cases.
- [ ] **UX-03 · P1 · S** — Connect Media Library to explicit loading, error, retry and ready states. Return 503 once, restore the endpoint, select Try again, and confirm that the grid loads without a refresh.
- [ ] **UX-04 · P1 · M** — Protect dirty edits on sign-out and show sign-out failure or session-expiry recovery. Test cancel and confirm with unsaved Hero changes, a logout 503, ordinary logout, and expiry during both a view and a write.
- [ ] **UX-05 · P1 · M** — Restore focus after closing project, article and gallery dialogs. For Project → Book a Site Visit, verify that the selected property, scroll destination and keyboard focus all move into the enquiry context. Cover direct project share links and category entry points.
- [ ] **UX-06 · P1 · S** — Give normal-size project facts, section labels, CTA text and company facts foreground/background pairings that reach 4.5:1 in each preset. Repeat axe and verify the actual state in Chrome. Check gallery overlay text using representative images.

## Phase 2 — Mandatory completion checks

- [ ] **UX-07 · P2 · M** — Implement accessible shared tabs. Verify that Tab enters at the selected tab and arrows and Home/End traverse tabs. Confirm each active panel is named and arrow navigation works in Leads, Catalog, person detail, SEO and image sources.
- [ ] **UX-08 · P2 · S** — Gate deep links by destination permission. Content Editor should have no Open properties shortcut and Sales Agent should have no Open the Projects section shortcut. Verify authorized roles still see the links and direct unavailable URLs explain what happened.
- [ ] **UX-09 · P2 · S** — Mark required enquiry fields and focus the first invalid input. Check blank, bad phone, invalid or past date, correction, and successful resubmission with keyboard and mobile input.
- [ ] **UX-10 · P2 · M** — If the public Theme Studio stays enabled, reflow the editing and preview controls at 320 CSS px. Fix unsupported swatch labels and the unnamed JSON input. Check keyboard navigation, increased text size, and axe in both the preset picker and Studio.

## Phase 3 — Recommended improvements

- [ ] **UX-11 · P2 · S** — Match each project card's accessible name to its action and preserve representative photo disclosure. Verify six seeded tiles with axe and keyboard.
- [ ] **UX-12 · P2 · S** — Make Website Pages' View and Back retain the selected context. Verify Homepage, Property details, Article and Privacy, plus empty collection states.
- [ ] **UX-13 · P2 · S** — Allow full CMS header titles and preserve the menu and View Site actions at 320 CSS px and with enlarged text.
- [ ] **UX-14 · P2 · M** — Measure initial image requests and first-paint theme restoration in a production build. Defer secondary hero images if the trace supports it and verify the carousel stays smooth.
- [ ] **UX-15 · P2 · L** — Benchmark 1,000 media assets and 41 leads in one stage. Avoid eager library retrieval for unrelated screens where practical, make excess cards discoverable, and keep keyboard focus stable during search or filtering.
- [ ] **UX-16 · P3 · M** — Add a named sign-in loading state and align the admin loading and empty-state tokens. Verify slow startup, explicit retry, and static appearance with reduced motion.
- [ ] **UX-17 · P2 · M** — Detect published nav and CTA links to optional sections that are disabled. Keep existing protected sections available. Check that hiding Projects or Blogs produces a clear CMS warning or deliberate destination handling.

## Release regression checklist

### Public and accessibility

- [ ] Verify public links, phone and footer actions, project filters, category CTAs, direct project details, articles, gallery keyboard and physical swipe, location map, FAQ, privacy and 404.
- [ ] Verify portrait and landscape at 320×568, 390×844 and 667×375, tablet at 768×1024, desktop at 1366×900, and real iOS Safari and Android Chrome. Check keyboard appearance, safe areas, long labels, 200% text resize and 320 CSS px reflow.
- [ ] Re-run keyboard and screen reader checks for landmarks and heading order, visible focus, dialog announcements, form errors and recovery, tabs, photo context, and new-window actions.
- [ ] Verify preset persistence on reload. Verify Theme Studio local save, reopen, duplicate, delete, preview sizes and color updates, invalid HEX, JSON import/export, PDF and device sharing where enabled. Exercise browser storage errors.
- [ ] On staging, confirm the WhatsApp deep link reaches the correct recipient with the expected draft, browser fallback is reachable, and the lead appears in the CMS with the expected property, source and preferred date.

### CMS workflows and roles

- [ ] Exercise all twelve built-in roles with real disposable staging accounts. Compare visible navigation, action buttons, deep links and record scope. Include a least-privilege custom role, an agent with an assigned lead, an unassigned lead, and one assigned to a different agent.
- [ ] Verify invited, active, suspended and password-reset flows, standard and Google sign-in, logout, password changes and session revocation across two browser contexts.
- [ ] Exercise document, property and article draft/save/preview/publish, version conflict, scheduled publish/unpublish, discard, history/restore, archive/trash/restore and any authorized purge in test data. Verify public values after publish.
- [ ] Verify property lists and Featured order including long content, media upload and URL import, image slot selection and publishing, media errors, SEO metadata, Maps and Embeds, and redirects.
- [ ] Verify all CRM record create/edit and detail flows. Cover lead progression, activity, conversion, merge, shortlist, private documents, tasks, calendar, site visits, deals, commissions, reports, exports and role-based data visibility.
- [ ] Verify audit filters and export, notifications read state, System Health retry, integration status, backup download and recovery with disposable data, and Website Settings toggles.
- [ ] At 320 CSS px, check every CMS editor, drawer, table and parent scroll container with populated rows. Check keyboard-only operation and clear error states. Repeat under slow network with reduced motion enabled.
- [ ] Run the repository tests and TypeScript check after the fixes. On a production-style build, capture comparable cold mobile and large-data traces before sign-off.

## Sign-off

Full release requires all Phase 1 and Phase 2 items applicable to the enabled feature set, correct enquiry and lead behavior in staging, passing core role and publishing workflows, and physical-device and assistive-technology evidence. Record any optional Phase 3 deferrals and the owner responsible for each one.

