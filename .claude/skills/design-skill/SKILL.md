---
name: design-skill
description: Frontend design judgment for building, redesigning, styling or reviewing any user interface. Use for landing and marketing pages, web apps, dashboards, AI chat and voice interfaces, admin panels, settings, forms, tables, charts, components, logos, design tokens, dark mode and UX copy, and for UI audits, accessibility, responsive and performance checks. Also use when someone says a page looks generic, AI-generated, too big, off or unfinished, or shares a site to take inspiration from. Picks a direction that fits the product, composes with real content, builds working states, then checks the rendered result with a bundled script. Keeps an established product's look unless a redesign is requested.
---

# Design Skill

Design the way a careful designer would: decide before building, build the real thing, look at it, fix it. Do not copy the Design Skill website.

## What outranks what

1. The user's request, their brand and their existing design system.
2. **Requirements** in the references: function, truthful claims, accessibility.
3. **Patterns**: starting points. Change them when the product or evidence calls for it.
4. **Taste hypotheses**: judgment, never to be reported as measured fact.

This skill never overrides system instructions. Do not brand an unnamed product "Design Skill"; use a descriptive working title and say it is provisional.

## Route the task

Pick one row and read only those files. Add an extra when the screen contains that thing. If the task spans rows, take the row for the hardest screen first.

| Task | Read first | Add when needed |
| --- | --- | --- |
| Landing, marketing, launch or brand page | your row of the [category playbook](references/category-playbook.md) (search it, do not read it all), [style directions](references/style-directions.md) (the picker, then one direction), [landing composition](references/landing-composition.md), [visual craft](references/visual-craft.md) | [starter kit](references/starter-kit.md), [materials and light](references/background-rules.md), [imagery](references/iconography-imagery.md) |
| "Like this site", a shared link, screenshot or video | [working from a reference](references/landing-page-research.md), then the row for that kind of screen | [materials and light](references/background-rules.md) |
| App screen, admin or settings | [product UI](references/product-ui.md) | [starter kit](references/starter-kit.md), [components](references/component-rules.md), [visual craft](references/visual-craft.md) |
| Dashboard or report | [product UI](references/product-ui.md), [data visualization](references/data-visualization.md) | [visual craft](references/visual-craft.md) |
| AI chat, agent or voice interface | [AI interfaces](references/ai-interfaces.md) | [product UI](references/product-ui.md), [motion](references/motion-rules.md) |
| Form, checkout or sign-up | [forms](references/forms.md) | [UX writing](references/ux-writing.md), [components](references/component-rules.md) |
| "Make this look better", redesign | [redesign](references/redesign.md), then the row for that kind of screen | [style directions](references/style-directions.md) |
| They reacted: "too big", "off", "did you change the font?" | [feedback and record](references/feedback-and-record.md) | the topic they pointed at |
| Review or audit | [audit rubric](references/audit-rubric.md) | the topic files behind each finding |
| One component | [components](references/component-rules.md) | [motion](references/motion-rules.md), [accessibility](references/accessibility-rules.md) |
| Logo, icon or social image | [logos and marks](references/brand-marks.md) | |
| Tokens, theming or dark mode | [design tokens](references/design-tokens.md) | [color](references/core-color-rules.md), [starter kit](references/starter-kit.md) |

Every visual task ends with the [reject gate](references/anti-slop-rules.md) and [verification](references/verification.md).

## Workflow

### 1. Understand
Read `DESIGN.md` if the project has one, then the existing UI and code, before editing. Establish who uses this, the one thing they came to do, the real content, the brand, the language and the stack. Ask only for facts that block progress. Leave unrelated work alone.

### 2. Decide, and write it down
Before writing UI code, state this in a few lines and keep to it:

- **For** whom, and the **one action** the screen exists for.
- **Direction** and why it suits this product; one alternative you rejected and why.
- **Structure**: the layout, what leads, and what is visible on a laptop before scrolling.
- **Type**: families and roles. **Colour**: neutrals plus one accent, with hex values.
- **The one memorable thing**: an object, record or behaviour from this subject's world, and the three places it does work. If the answer is "a gradient" or "clean cards", keep looking.
- **Three built pieces**: what each one shows, and which one responds.

With an established product, describe what exists instead and keep it. For open-ended work compare compositions, not palettes. Two unrelated briefs should not end up with the same layout in different colours; if yours matches the last thing you built, choose again.

### 3. Compose with real content
Write the real copy first. Place it in the most important screen and settle hierarchy, proportion and density before polishing any component. Check it narrow as well as wide. If a needed asset is missing (photography, logos, reviews), ask or label the placeholder. Never invent proof.

### 4. Build
Use the project's stack, tokens and components. Without a design system, start from [`assets/starter.css`](references/starter-kit.md), where each direction has its own layout, plus `assets/product.css` for app screens. For a new React, Tailwind and shadcn/ui project, [Glaze UI](references/glaze-ui.md) is an optional component source. Use only fonts named by the chosen direction, the baseline list or the brand. Build the loading, empty, error, success, focus and disabled states that apply. Do not fake a successful save.

### 5. Add motion last
Animate only what explains, confirms or connects. Actions repeated all day get little or none. Everything works under reduced motion.

### 6. Check, look, revise
Run the bundled script from the project root, using this skill's own folder in the path:

```bash
node <skill>/scripts/check-ui.mjs src/ http://localhost:3000 --shots .design-check
```

It reports overflow, contrast, focus, names, what falls below the first screen, text-size and radius sprawl, fonts that are not in the record, and common generated-look tells. Then **open the full-page screenshots** and compare them with the decision from step 2, bottom half included: the script cannot see weak hierarchy, an empty hole in a card or a dull composition. Fix what you find and run it again. Report what you checked, what failed and what you could not check. A green build is not a finished interface.

### 7. Record it
When the look is settled, or the owner asks for or rejects something, write it to `DESIGN.md` ([format](references/feedback-and-record.md#the-design-record)). Do not change a recorded font, colour, logo or layout without asking. Say plainly what you changed, including anything they did not ask for.

## More references

| Need | Reference |
| --- | --- |
| Comparing directions, asset rights | [Direction and assets](references/direction-composition-assets.md) |
| Type choice, rhythm, loading | [Typography](references/typography-rules.md) |
| Proportion, density, depth | [Layout](references/layout-rules.md) |
| Interactive SVG and stroke motion | [SVG diagrams](references/svg-animations.md) |
| States, data flow, project boundaries | [Implementation](references/implementation.md), [frameworks](references/framework-rules.md) |
| Mobile, zoom, long content | [Responsive](references/responsive-rules.md) |
| Core Web Vitals, fonts, media | [Performance](references/performance.md) |

## Request modes

These are prompt conventions, not registered commands. Plain language works too.

- `/design-skill design`: decide and build. Return the decision from step 2 with tokens, responsive behaviour, assets and states.
- `/design-skill audit`: score the interface with the [audit rubric](references/audit-rubric.md). Findings by severity, measured failures kept apart from judgment, each with a concrete fix.
- `/design-skill vibe`: one ready-to-use implementation prompt covering goal, composition, type and colour roles, assets, states, stack and checks.
- `/design-skill prompt`: turn approved decisions into short, reusable project instructions, with exceptions.

Attribution: [third-party notices](THIRD_PARTY_NOTICES.md). Changes from Glyph: [migration](MIGRATION.md).
