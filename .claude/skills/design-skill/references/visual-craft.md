# Visual craft baseline

Load for any screen where visual quality matters. It is a floor, not a style: a brand, a design system or the chosen [direction](style-directions.md) overrides any number here. When nothing is set, use these instead of guessing.

## Type

**Pattern.** One family does 90% of the work, with at most one partner: a display face or a mono. Without a brand font, use one named by the direction, or Inter, Geist, Instrument Sans, Manrope or DM Sans. Check the licence, the languages and the numerals. Once chosen, record it; do not change it later without asking ([feedback and record](feedback-and-record.md)).

| Role | Size | Weight | Line height | Tracking |
| --- | --- | --- | --- | --- |
| Display | 48–64px, 36–42px on phones | 400–500 | 1.0–1.08 | −0.04em |
| Section heading | 32–44px, 28–32px | 400–500 | 1.1 | −0.03em |
| Card heading | 18–24px | 500 | 1.3 | −0.015em |
| Lead | 17–18px | 400 | 1.55 | 0 |
| Body | 15–16px | 400 | 1.6 | 0 |
| Control, nav | 14px | 500 | 1.2 | 0 |
| Caption | 12–13px | 400–500 | 1.4 | 0 |

**Pattern.** Use at most ten sizes on a page. Half-pixel steps (13.5, 14.5, 15.5) mean nobody decided. Headlines take two lines, `text-wrap: balance`, and never leave one word alone.

## Space

**Pattern.** A 4px scale: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96. Container 1120–1200px with 24px gutters, 20px on phones. Section padding 72–96px on desktop and 56–64px on phones, the same everywhere. Prose 60–70 characters wide.

**Pattern.** Size for the laptop, not the monitor. If the reader says "too big", padding and headings are usually both a step too high.

## Surfaces

**Pattern.** One radius family: controls 8–10px, cards 16px, frames 20px, or all square. Inner radius is the outer one minus the padding. Borders 1px at 8–16% of the text colour. Use a shadow only on something that floats.

**Pattern.** Prefer a rule, a gap or a change of ground to another box. A page of cards has no hierarchy.

## Colour

**Pattern.** Neutrals carry most of the page; one accent marks the main action and links; status colours mean status. A set of real, named categories (layers, tags, routes) may each own a colour if the same colour follows that thing everywhere. See [colour](core-color-rules.md).

## Controls

**Requirement.** Button height 40px, 44px where touch comes first. Inputs match. One primary style. Label 14–15px. Focus shows a 2px ring with a 2px gap. Hover shifts the fill slightly; press moves 1px or scales to 0.98.

## The main visual

**Requirement.** It must look finished at 2x. In order of preference:

1. The real product, in code, with believable data.
2. Photography the owner supplied or licensed.
3. A material or light effect with a job ([materials](background-rules.md)).
4. Type as the picture.

Never ship hand-drawn SVG objects, clip-art, emoji as icons, or a dashboard whose numbers mean nothing.

## Motion

**Pattern.** Entrance: opacity and 8–16px of travel, 500–700ms, `cubic-bezier(.2,.7,.2,1)`, once. Hover 150ms. Nothing moves under `prefers-reduced-motion`. See [motion](motion-rules.md).

## Look at it

Open the page at 1440×780 and 390×844, in each theme, and answer:

1. Can a stranger say what this is and what to do, without scrolling?
2. What would they describe to a friend? If it is "clean", keep going. Does the bottom half of the page hold up without the top?
3. Do buttons, radii, borders and section gaps match everywhere?
4. Is any band empty, any card half full, any label pointless?
5. At 100% zoom on a 2x screen, are edges, glows and textures clean? Look for seams.
6. Is every number, name and quote true or labelled?

Say which of these you checked in a render and which you did not.
