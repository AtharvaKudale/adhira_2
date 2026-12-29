# Materials, light and depth

Load when a surface should feel like something: paper, light, print, glass, stacked plates. Also load when a texture or glow looks cheap.

### Give the material a job
**Taste hypothesis.** Pick one material for the page and name what it does: paper makes a reading page calm, a lit edge marks the start and the end, plates show layers. Use it in one or two places. If you cannot finish "it is there because…", use a plain ground.

### Measure the strength
**Pattern.** Texture should be noticed second. Judge it at the owner's zoom and pixel density, since a 1.25 scale laptop shows grain very differently from a 2x screenshot. When someone says "too heavy", halve it, then compare the two side by side.

## Recipes

### Paper grain
Fine noise over a flat colour. Two numbers in the last matrix row control it: strength (`.16`) and cut-off (`-.062`). Start here; go up only if it disappears.

```css
.paper {
  --grain: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320'%3E%3Cfilter id='g' x='0' y='0' width='100%25' height='100%25' color-interpolation-filters='sRGB'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.7' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .16 0 0 0 -.062'/%3E%3C/filter%3E%3Crect width='320' height='320' filter='url(%23g)'/%3E%3C/svg%3E");
  background: var(--grain), #efeeea;
}
```

- Draw the tile at its own size. Adding `background-size` to shrink it leaves rough and smooth patches at fractional scales.
- `stitchTiles` hides the joins. 320px is large enough that the repeat is not seen.
- On dark grounds use white noise (`0 0 0 0 1` in the first three rows) at about two thirds of the strength.
- Keep it on the ground. Grain over text lowers contrast.

### Lit horizon
A curved edge with light behind it, for the top or bottom of a page.

```css
.horizon { position: absolute; inset: 0; overflow: hidden; z-index: -1; }
.horizon::before {
  --halo: 210px;
  --rim: calc(100% - var(--halo));
  content: "";
  position: absolute;
  left: 50%;
  top: calc(var(--rise, 84px) - var(--halo));
  width: calc(max(2100px, 150vw) + 2 * var(--halo));
  aspect-ratio: 1;
  translate: -50% 0;
  background: radial-gradient(circle closest-side,
    #04070d calc(var(--rim) - 110px), #0f3474 calc(var(--rim) - 1px),
    #d9efff var(--rim), #4a9cfb calc(var(--rim) + 7px),
    #1c5cea calc(var(--rim) + 17px), rgb(15 54 216 / .44) calc(var(--rim) + 62px),
    rgb(14 50 214 / 0) 100%);
}
```

- Paint large glows as gradients. A `box-shadow` blurred over 100px on a very large element can render in tiles, with straight seams through the light.
- Fade to the same hue at zero alpha, not to `transparent` through grey.
- A little grain over the gradient hides banding.
- Change the hues to suit the subject: amber for a bakery at dawn, green for an aurora.

### Pressed type
Large, silent lettering pushed into the ground. Fill it with the page colour and light it from below.

```css
.pressed {
  color: #efeeea;
  filter: drop-shadow(0 1px .5px rgb(255 255 255 / .85)) drop-shadow(0 -1px .8px rgb(5 8 15 / .3));
}
```

It is decoration, so mark it `aria-hidden` and keep the words elsewhere.

### Stacked plates
Isometric layers for a system with real parts. Draw bottom to top so upper plates cover lower ones; give each plate a face, two darker sides and its own colour; keep that colour wherever the layer is mentioned. Pair it with a real list or tabs. See [SVG diagrams](svg-animations.md).

### Glass
Only over something worth seeing through. Panel at 70–85% opacity with 12–20px of blur and a 1px light edge. Measure text over the brightest and darkest things that can pass beneath it.

## Check
**Requirement.** Text over any texture, picture or glow still needs 4.5:1, measured at the worst spot. Look at 1x, 1.25x and 2x, in both themes, for seams, banding and patches. Scrolling stays smooth on a modest laptop.
