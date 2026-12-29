# Feedback and the design record

Load when the user reacts to work you showed ("too big", "looks bad", "did you change the font?"), and at the end of any task that set or changed the look.

## Reading feedback

### Fix the named thing, then its cause
**Requirement.** Change what they pointed at and leave the rest alone. Look at the same screen they did, at their size: a phone photo or a 1536×776 laptop tells you more than your own window.

| They say | Usually means | Do first |
| --- | --- | --- |
| "Too big" | Headings and padding are sized for a tall monitor | View at 780px tall; drop type and padding one step together |
| "Too heavy", "too much" | Contrast or texture, not size | Halve the strength; compare side by side |
| "Looks bad", "off" | One element fights the rest | Find which: colour, edge, alignment. Say what you think it is |
| "Boring", "add colour" | Nothing to look at | Give colour a job on one element before touching the page |
| "Looks AI" | A template under the paint | Change the layout and the content, not the hue |
| "The old one was better" | You removed something they valued | Restore it, then make the smaller change |
| "Did you change X?" | You did not tell them | Answer yes or no first, then why, and offer it back |
| "Make it pop" | The main action or message is lost | Remove what competes with it |

### Report the change
**Requirement.** Show before and after of the same view. Say what changed, what did not, and anything you changed that they did not ask for. Never let someone discover a new font on their own.

### Two rounds, then ask
**Pattern.** If the same area comes back twice, stop adjusting numbers. Offer two clearly different versions and let them choose.

## The design record

Decisions live in chats and get lost, so the next session picks a new font. Keep them in a `DESIGN.md` at the project root. It is an [open format from Google Labs](https://github.com/google-labs-code/design.md) (alpha), and several tools read it. If the project has one, read it before designing and follow it.

**Pattern.** Write it when the look is settled, from what the page really uses. Keep it under a page.

```markdown
---
version: alpha
name: Crumb & Co.
colors:
  ground: "#f4ede2"
  ink: "#2b1e17"
  accent: "#a9482a"
typography:
  display:
    fontFamily: Fraunces
    fontSize: 60px
    fontWeight: 420
  body:
    fontFamily: Figtree
    fontSize: 16px
rounded:
  md: 24px
spacing:
  section: 96px
---

## Overview
A bakery page that leads with the bread and the opening hours.

## Colors
Accent is for the order button and links. Nothing else.

## Typography
Fraunces for headings only.

## Do's and Don'ts
- Owner asked for smaller headings on laptops (12 May). Do not go above 60px.
- Owner rejected a dark hero. Keep the page light.
- Never use stock bread.
```

The last section is the valuable one: what the owner asked for, what they turned down, and when. Sections may be left out, but keep the order: Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Motion, Voice & Content Strategy, Components, Do's and Don'ts.

**Requirement.** Ask before changing a recorded font, colour, logo or layout. When they agree, change the record in the same commit. The [checker](verification.md) reports any font on the page that the record does not name.
