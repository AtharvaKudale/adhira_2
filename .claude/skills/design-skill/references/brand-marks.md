# Logos and marks

Load when asked for a logo, app icon, favicon or social image. If the brand has a mark, use it as supplied and stop here.

### Start from one idea
**Pattern.** Write what the mark says in under eight words, using the name or what the product does: "a D with an S cut through it", "a stack seen from above". No idea, no mark: set the name well in one typeface instead. A good wordmark beats a vague symbol.

### Offer real choices
**Pattern.** Draw three different ideas, not three versions of one. Show each at 16px, 32px and 200px, in one colour, on light and dark, and beside the name in the actual header. Let the owner choose. If they liked an earlier one, go back to it.

### Draw it properly
**Requirement.**
- Work on a 64 unit grid with a 4 unit margin. Use whole numbers and true arcs.
- Two or three shapes. Gaps and strokes at least 4 units, or they close up at 16px.
- One path with `fill="currentColor"`, so it works in one colour before it has any.
- Balance by eye: round shapes slightly larger than square ones, centred by weight rather than by box.
- No gradients, shadows, thin lines, sparkles, hexagons or swooshes to make it "tech".

### Check it is not someone else's
**Requirement.** Think of well-known marks with the same letter or shape and compare. Say that you have not done a trademark search; you cannot clear a name or a logo.

### Set the lockup
**Pattern.** The symbol is about 1.2 times the cap height of the name, with a gap of about half the symbol's width. Clear space all round equals that gap. Record the smallest size it still reads at.

### Ship the set
**Requirement.** Use one source path everywhere:

| File | Spec |
| --- | --- |
| Header mark | Inline SVG, `currentColor` |
| `icon.svg` | Works on light and dark tabs; use `prefers-color-scheme` inside the SVG if needed |
| `apple-icon.png` | 180×180, solid ground, no transparency |
| Social image | 1200×630 PNG. Name, one line, one picture. Legible at 300px wide |

When a mark changes, search the project for the old path and replace every copy.
