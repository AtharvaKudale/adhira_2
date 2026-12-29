# Verify rendered results

Load before reporting work as done: rendered checks, measurement and honest evidence.

## The checker

`scripts/check-ui.mjs` ships with this skill. It needs only Node, reads files, opens the URLs you give it and changes nothing. Run it from the project root:

```bash
node <skill>/scripts/check-ui.mjs src/                                   # source scan
node <skill>/scripts/check-ui.mjs http://localhost:3000 --shots .design-check   # rendered page
```

Page checks run at 390×844 and 1440×780 (a common laptop, once the browser takes its share) in light and dark; `--widths` and `--themes` change that. They use the project's own Playwright. If it is missing, those checks are reported as skipped: ask before installing it, or inspect the page another way. Do not report a skipped check as passed. Keep the screenshot folder out of commits.

| Reads source for | Measures on the page |
| --- | --- |
| `purple-blue`, `gradient-text`, `sparkle-icon`, `side-stripe`, `eyebrow-spam` | `overflow`, `clipped-text`, `tiny-text`, `contrast` on solid surfaces |
| `em-dash`, `buzzword`, `placeholder-copy`, `dead-link` | `first-screen`, `tall-section`, `section-rhythm`, `long-headline`, `orphan` |
| `focus-removed`, `reduced-motion`, `img-alt`, `click-div` | `type-sizes`, `font-count`, `font-drift`, `control-heights`, `radius-mix` |
| `tiny-text` | `no-name`, `small-target`, `focus-invisible`, `reduced-motion`, `h1-count`, `broken-image`, `console-error` |

`font-drift` compares the page with the fonts named in `DESIGN.md` in the folder you run it from ([the design record](feedback-and-record.md#the-design-record)).

Failures are defects or strong tells; fix them. Warnings are prompts to look. When a finding is a deliberate choice, such as a brand that really is purple and blue, add `design-skill-ignore <rule>` in a comment on that line with the reason. Do not silence a finding to get a clean run.

It cannot judge composition, spot an empty hole in a layout, measure text over images or test a screen reader. A clean run is a floor, not a verdict.

## Beyond the script

### Inspect, revise, repeat
* **Confidence Level**: Requirement
* **Purpose**: Check the actual interface against its direction.
* **Reasoning**: Source review and a green build do not reveal every visual or interaction failure.
* **Constraint**: Inspect desktop, laptop-height and small mobile renders in each supported theme, at the same zoom and pixel density the owner uses if you know it. Exercise the primary task, states, keyboard, touch alternatives, anchors, copy, theme persistence and long content. Revisit hierarchy, proportions and assets. Record what was actually inspected and revise failures.
* **Example**:
  * **Bad**: Call a build production-ready without opening its screens.
  * **Good**: Show actual screenshots, test interactions and list remaining limitations.

### Measure and qualify
* **Confidence Level**: Requirement
* **Purpose**: Keep performance and accessibility claims honest.
* **Reasoning**: One fast local load or a token contrast check is limited evidence.
* **Constraint**: Measure contrast of actual text/UI pairs; test focus, names, reflow, reduced motion and loading. Check links, fonts/images, console errors and production output. Measure performance with stated conditions and distinguish lab from field data. Do not imply full WCAG certification from partial checks.
* **Example**:
  * **Bad**: It feels fast, so advertise a performance score.
  * **Good**: Record device/browser, viewport, run conditions and measured metrics with limits.

### Evaluate the skill fairly
* **Confidence Level**: Pattern
* **Purpose**: Improve judgment without rewarding extra polish.
* **Reasoning**: Unequal assets, content or iteration budgets confound comparisons.
* **Constraint**: Use fixed briefs for a data-heavy dashboard, expressive landing and personal portfolio. Compare current and candidate under comparable model, content, assets and iteration budgets; add a no-skill baseline when practical. Record revisions and failures. Score task clarity, composition, fit, distinctness, responsive behavior, accessibility, states and implementation. Investigate repeated templates. A few runs do not prove universal quality.
* **Example**:
  * **Bad**: Compare a neglected baseline with a heavily revised candidate.
  * **Good**: Retain all outputs and revision budgets; report failures and unrun conditions.
