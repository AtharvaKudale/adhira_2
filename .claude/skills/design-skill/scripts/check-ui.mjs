#!/usr/bin/env node
/*
 * Design Skill checker. Reads source files, or measures a rendered page.
 *
 *   node check-ui.mjs src/                          static scan of a folder or file
 *   node check-ui.mjs http://localhost:3000         measure a running page
 *   node check-ui.mjs src/ http://localhost:3000 --shots shots/
 *
 * Options: --json  --shots <dir>  --widths 390,1440  --themes light,dark
 * No dependencies for the static scan. Page checks use the project's own
 * Playwright if it has one; without it they are reported as skipped.
 * If the folder you run it from has a DESIGN.md, fonts on the page are compared with it.
 * It only reads files and opens the URLs you pass. Exit code 1 means failures.
 *
 * Silence a deliberate choice with a comment on the same or previous line:
 *   design-skill-ignore gradient-text
 * or for a whole file: design-skill-ignore-file purple-blue
 *
 * Licence: MIT, as part of Design Skill.
 */
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const args = process.argv.slice(2);
const flags = { widths: "390,1440", themes: "light,dark" };
const targets = [];
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === "--json") flags.json = true;
  else if (a === "--help" || a === "-h") flags.help = true;
  else if (/^--(shots|widths|themes)$/.test(a)) flags[a.slice(2)] = args[++i];
  else if (a.startsWith("--")) {
    console.error(`Unknown option ${a}`);
    process.exit(2);
  } else targets.push(a);
}
if (flags.help || !targets.length) {
  console.log("Usage: node check-ui.mjs <folder|file|url>... [--json] [--shots dir] [--widths 390,1440] [--themes light,dark]");
  process.exit(flags.help ? 0 : 2);
}

const findings = [];
const notes = [];
// One entry per problem, with every place it was seen.
const add = (level, rule, where, message) => {
  const same = findings.find((f) => f.rule === rule && f.message === message);
  if (!same) findings.push({ level, rule, message, where: [where] });
  else if (!same.where.includes(where)) same.where.push(where);
};

/* ---------- Static scan ---------- */

const EXT = /\.(html?|css|scss|jsx|tsx|vue|svelte|astro)$/;
const SKIP = new Set(["node_modules", ".git", ".next", "dist", "build", "out", "coverage", ".svelte-kit", ".nuxt"]);

function walk(p, out = []) {
  if (statSync(p).isFile()) return EXT.test(p) ? [...out, p] : out;
  for (const e of readdirSync(p, { withFileTypes: true })) {
    if (SKIP.has(e.name) || e.name.startsWith(".")) continue;
    const full = path.join(p, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (EXT.test(e.name)) out.push(full);
  }
  return out;
}

function hue(hex) {
  let h = hex.slice(1);
  if (h.length < 6) h = [...h.slice(0, 3)].map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d < 0.12) return null; // close to neutral
  const x = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (x * 60 + 360) % 360;
}
const isBlue = (h) => h !== null && h >= 185 && h < 240;
const isPurple = (h) => h !== null && h >= 240 && h < 315;
const PURPLE_TW = /\b(?:from|via|to)-(?:purple|violet|indigo|fuchsia)-\d/;
const BLUE_TW = /\b(?:from|via|to)-(?:blue|sky|cyan)-\d/;
const BUZZ = /\b(unlock(?:s|ing)?|seamless(?:ly)?|supercharge[sd]?|elevate[sd]?|revolutioni[sz]\w+|next-level|game-chang\w+|effortless(?:ly)?|cutting-edge|best-in-class)\b/i;

// Text a visitor can read: between tags, or in quoted strings that hold a sentence.
function copyIn(line) {
  const parts = [...line.matchAll(/>([^<>{}]*[A-Za-z][^<>{}]*)</g)].map((m) => m[1]);
  if (!/^\s*(import|export .* from)\b|class(Name)?=/.test(line)) {
    for (const m of line.matchAll(/(["'`])((?:(?!\1).)*[A-Za-z] (?:(?!\1).)*)\1/g)) parts.push(m[2]);
  }
  if (/^\s*[A-Z][^<>{}=;]*$/.test(line)) parts.push(line);
  return parts.join(" \n ");
}

function scanSource(files) {
  let moves = null;
  let respectsMotion = false;
  for (const file of files) {
    const raw = readFileSync(file, "utf8");
    // Blank out comments but keep line numbers, so rules never match prose about rules.
    const text = raw.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " "));
    const rawLines = raw.split("\n");
    const lines = text.split("\n");
    const off = new Set([...raw.matchAll(/design-skill-ignore-file ([\w-]+)/g)].map((m) => m[1]));
    const css = /\.s?css$/.test(file);
    const rel = path.relative(process.cwd(), file) || file;
    const hit = (level, rule, i, message) => {
      const tag = `design-skill-ignore ${rule}`;
      if (off.has(rule) || rawLines[i]?.includes(tag) || rawLines[i - 1]?.includes(tag)) return;
      add(level, rule, `${rel}:${i + 1}`, message);
    };
    const lineAt = (index) => text.slice(0, index).split("\n").length - 1;

    if (/prefers-reduced-motion|motion-reduce:|motion-safe:|useReducedMotion/.test(text)) respectsMotion = true;
    if (!moves && /@keyframes|\banimate-(?!none)|\.animate\(|gsap\.|from ["'](?:framer-motion|motion\/react)/.test(text)) moves = rel;

    for (const m of text.matchAll(/(?:linear|radial|conic)-gradient\(((?:[^()]|\([^()]*\))*)\)/g)) {
      const hues = (m[1].match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).map(hue);
      if (hues.some(isBlue) && hues.some(isPurple)) hit("fail", "purple-blue", lineAt(m.index), "Gradient mixes purple and blue");
    }
    const hasFocus = /focus-visible|:focus\b[^{]*\{[^}]*(outline|box-shadow|border)|focus:(ring|outline|border)/.test(text);
    let eyebrows = 0;

    lines.forEach((line, i) => {
      if (PURPLE_TW.test(line) && BLUE_TW.test(line)) hit("fail", "purple-blue", i, "Gradient mixes purple and blue");
      if (/bg-clip-text/.test(line) && /text-transparent/.test(line)) hit("fail", "gradient-text", i, "Gradient text");
      if (/(?<!-webkit-)background-clip:\s*text/.test(line)) hit("fail", "gradient-text", i, "Gradient text");
      if (/\b(Sparkles?|Wand2|WandSparkles|MagicWand)\b/.test(line) && /import|<|icon/i.test(line)) hit("fail", "sparkle-icon", i, "Sparkle or wand icon");
      if (/\u2728/.test(line)) hit("fail", "sparkle-icon", i, "Sparkle emoji");
      if (/lorem ipsum/i.test(line)) hit("fail", "placeholder-copy", i, "Placeholder copy");
      if (/\boutline(?:-none\b|:\s*(?:none|0)\b)/.test(line) && !hasFocus) hit("fail", "focus-removed", i, "Focus outline removed with no replacement in this file");
      const px = line.match(/font-size:\s*([\d.]+)px/) ?? line.match(/\btext-\[([\d.]+)px\]/);
      if (px && Number(px[1]) < 11) hit("warn", "tiny-text", i, `Text set at ${px[1]}px`);
      if (/\bborder-l-(?:4|8)\b/.test(line) && /rounded/.test(line)) hit("warn", "side-stripe", i, "Rounded card with a coloured side stripe");
      if (css) return;
      if (/\buppercase\b/.test(line) && /\btracking-(?:wide|\[)/.test(line)) eyebrows++;
      if (/<a\b[^>]*href=["']#["']/.test(line)) hit("warn", "dead-link", i, 'Link goes nowhere (href="#")');
      const copy = copyIn(line);
      if (copy.includes("\u2014")) hit("warn", "em-dash", i, "Em dash in interface copy");
      const buzz = copy.match(BUZZ);
      if (buzz) hit("warn", "buzzword", i, `Vague claim: "${buzz[0]}"`);
    });
    if (css) continue;
    if (eyebrows > 4) hit("warn", "eyebrow-spam", 0, `${eyebrows} uppercase tracked labels in one file`);
    for (const m of text.matchAll(/<img\b(?:[^>"'{]|"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\})*>/g)) {
      if (!/\balt\b/.test(m[0]) && !/\{\.\.\./.test(m[0])) hit("fail", "img-alt", lineAt(m.index), "Image has no alt attribute");
    }
    for (const m of text.matchAll(/<(?:div|span|li)\b(?:[^>"'{]|"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\})*>/g)) {
      if (/\bonClick=/.test(m[0]) && !/\brole=|\baria-hidden(?:=["{']+true|[\s>])/.test(m[0])) hit("fail", "click-div", lineAt(m.index), "Clickable element is not a button or link");
    }
  }
  if (moves && !respectsMotion) add("fail", "reduced-motion", moves, "Animation with no prefers-reduced-motion handling in the scanned files");
  notes.push(`Scanned ${files.length} source file${files.length === 1 ? "" : "s"}.`);
}

/* ---------- Rendered page ---------- */

function findPlaywright() {
  for (const from of [path.join(process.cwd(), "x.js"), import.meta.url]) {
    const req = createRequire(from);
    for (const name of ["playwright", "playwright-core", "@playwright/test"]) {
      try {
        const mod = req(name);
        if (mod.chromium) return mod.chromium;
      } catch {}
    }
  }
  return null;
}

// Font names written down in the project's DESIGN.md, or null when it has none.
function recordedFonts() {
  if (!existsSync("DESIGN.md")) return null;
  const names = [...readFileSync("DESIGN.md", "utf8").matchAll(/^\s*fontFamily:\s*(.+)$/gm)].flatMap((m) => m[1].split(","));
  return names.length ? names.map((n) => n.replace(/["']/g, "").trim()) : null;
}

// Runs in the page.
function measure(recorded) {
  const out = [];
  const say = (level, rule, el, message) => out.push({ level, rule, el, message });
  const vw = document.documentElement.clientWidth;
  const vh = innerHeight;
  const desktop = vw > 900;
  const name = (el) => {
    const cls = typeof el.className === "string" && el.className.trim().split(/\s+/)[0];
    const label = (el.innerText || el.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 32);
    return `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : cls ? "." + cls : ""}${label ? ` "${label}"` : ""}`;
  };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  };
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const rgba = (c) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    return [d[0], d[1], d[2], d[3] / 255];
  };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => {
    const [r, g, b] = c.map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((m, n) => m - n);
    return (y + 0.05) / (x + 0.05);
  };
  // Solid colour behind an element, or null when an image, canvas or gradient is in the way.
  const behind = (el) => {
    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (s.backgroundImage !== "none" || s.mixBlendMode !== "normal") return null;
      if (n !== el && [...n.children].some((c) => !c.contains(el) && getComputedStyle(c).position === "absolute" && (c.matches("img,canvas,video,picture") || c.querySelector("img,canvas,video")) && c.getBoundingClientRect().width > el.getBoundingClientRect().width)) return null;
      const c = rgba(s.backgroundColor);
      if (c[3]) layers.push(c);
      if (c[3] === 1) break;
    }
    return layers.reverse().reduce((base, l) => over(l, base), [255, 255, 255, 1]);
  };

  if (document.documentElement.scrollWidth > vw + 1) {
    const wide = [...document.body.querySelectorAll("*")].filter((e) => shown(e) && e.getBoundingClientRect().right > vw + 1);
    const cause = wide.find((e) => !wide.some((o) => o !== e && e.contains(o))) ?? document.body;
    say("fail", "overflow", name(cause), `Page scrolls sideways by ${document.documentElement.scrollWidth - vw}px`);
  }

  let measured = 0;
  let unmeasured = 0;
  const seen = new Set();
  const families = new Set();
  const sizes = new Map();
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("svg, [aria-hidden='true'], script, style, noscript, :disabled") || !shown(el)) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && /[\p{L}\p{N}]/u.test(n.textContent));
    if (!own.length) continue;
    const s = getComputedStyle(el);
    const size = parseFloat(s.fontSize);
    families.add(s.fontFamily.split(",")[0].replace(/["']/g, ""));
    const step = Math.round(size * 10) / 10;
    sizes.set(step, (sizes.get(step) ?? 0) + 1);
    if (size < 11) say("warn", "tiny-text", name(el), `Text renders at ${Math.round(size * 10) / 10}px`);
    const bg = behind(el);
    if (!bg) {
      unmeasured++;
      continue;
    }
    measured++;
    const value = ratio(over(rgba(s.color), bg), bg);
    const need = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5;
    const key = `${s.color}|${bg}|${need}`;
    if (value < need - 0.005 && !seen.has(key)) {
      seen.add(key);
      say("fail", "contrast", name(el), `Contrast ${value.toFixed(2)}:1, needs ${need}:1`);
    }
    const hides = /hidden|clip/.test(s.overflowX) && s.textOverflow !== "ellipsis" && s.whiteSpace.startsWith("nowrap");
    if (hides && el.scrollWidth > el.clientWidth + 2) say("warn", "clipped-text", name(el), "Text is cut off");
  }
  if (families.size > 4) say("warn", "font-count", "page", `${families.size} font families in use: ${[...families].join(", ")}`);

  if (desktop && sizes.size > 12) say("warn", "type-sizes", "page", `${sizes.size} text sizes in use (${[...sizes.keys()].sort((a, b) => a - b).join(", ")})`);
  if (recorded) {
    const plain = (f) => f.toLowerCase().replace(/ variable$/, "").trim();
    const known = new Set(recorded.map(plain));
    const strays = [...families].filter((f) => !known.has(plain(f)) && !/^(ui-|system-ui|-apple-system|sans-serif|serif|monospace)/.test(plain(f)));
    if (strays.length) say("warn", "font-drift", "page", `Font not in DESIGN.md: ${strays.join(", ")}`);
  }

  const h1 = [...document.querySelectorAll("h1")].filter(shown);
  if (h1.length !== 1) say("warn", "h1-count", "page", `${h1.length} visible h1 headings`);
  for (const h of h1) {
    const range = document.createRange();
    const tops = new Map();
    const tree = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
    for (let n; (n = tree.nextNode()); )
      for (const w of n.textContent.matchAll(/\S+/g)) {
        range.setStart(n, w.index);
        range.setEnd(n, w.index + w[0].length);
        const top = Math.round(range.getBoundingClientRect().top / 8);
        tops.set(top, (tops.get(top) ?? 0) + 1);
      }
    const words = [...tops.values()];
    if (vw > 900 && words.length > 3) say("warn", "long-headline", name(h), `Headline runs to ${words.length} lines on desktop`);
    if (words.length > 1 && words.at(-1) === 1 && words.reduce((a, b) => a + b) > 4) say("warn", "orphan", name(h), "Headline leaves one word alone on the last line");
  }

  const controls = [...document.querySelectorAll("a[href], button, input, select, textarea, [role=button]")].filter((el) => shown(el) && !el.closest("[aria-hidden='true']"));
  // WCAG 2.5.8 lets a small target pass when a 24px circle around it touches no other target.
  const crowded = (el, r) => {
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    return controls.some((o) => {
      if (o === el || o.contains(el) || el.contains(o)) return false;
      const b = o.getBoundingClientRect();
      return Math.hypot(x - Math.max(b.left, Math.min(x, b.right)), y - Math.max(b.top, Math.min(y, b.bottom))) < 12;
    });
  };
  for (const el of controls) {
    const field = el.matches("input, select, textarea");
    const label = field
      ? el.labels?.length || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.title || el.type === "hidden"
      : (el.textContent || "").trim() || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.title || el.querySelector("img[alt]:not([alt='']), svg title, [aria-label]");
    if (!label) say("fail", "no-name", name(el), `${field ? "Field" : "Control"} has no accessible name`);
    const r = el.getBoundingClientRect();
    const inline = getComputedStyle(el).display === "inline";
    if (!inline && !field && (r.height < 24 || r.width < 24) && crowded(el, r)) say("warn", "small-target", name(el), `Target is ${Math.round(r.width)}×${Math.round(r.height)}px, and too close to its neighbour (24×24 minimum)`);
  }

  // What a visitor sees before scrolling, at a laptop's or phone's real height.
  if (h1[0] && scrollY === 0) {
    const low = h1[0].getBoundingClientRect().bottom;
    const actions = controls.filter((el) => !el.closest("header, nav, footer") && !el.matches(".skip-link, [href='#main']"));
    const first = Math.min(...actions.map((el) => el.getBoundingClientRect().bottom).filter((y) => y > 0));
    if (low > vh) say("warn", "first-screen", name(h1[0]), `Headline ends ${Math.round(low - vh)}px below a ${vh}px tall screen`);
    else if (Number.isFinite(first) && first > vh) say("warn", "first-screen", "page", `First action sits ${Math.round(first - vh)}px below a ${vh}px tall screen`);
  }
  if (desktop) {
    const px = (v) => Math.round(parseFloat(v) || 0);
    const sections = [...document.querySelectorAll("section")].filter((el) => shown(el) && !el.parentElement.closest("section, article"));
    for (const el of sections) {
      const height = el.getBoundingClientRect().height;
      const words = (el.innerText.match(/\S+/g) ?? []).length;
      if (height > vh * 2 && words < height / 6 && !el.querySelector("table")) say("warn", "tall-section", name(el), `Section is ${(height / vh).toFixed(1)} screens tall with ${words} words`);
    }
    const pads = new Set(sections.filter((el) => el.getBoundingClientRect().width > vw * 0.9).map((el) => px(getComputedStyle(el).paddingTop)).filter((v) => v >= 40));
    const banded = sections.filter((el) => el.getBoundingClientRect().width > vw * 0.9 && px(getComputedStyle(el).paddingTop) >= 40).length;
    if (pads.size > 3 || (pads.size === 3 && banded === 3)) say("warn", "section-rhythm", "page", `Sections start with ${pads.size} different paddings: ${[...pads].sort((a, b) => a - b).join(", ")}px`);
    const drawn = (s) => rgba(s.backgroundColor)[3] > 0 || parseFloat(s.borderTopWidth) > 0;
    const heights = new Set(controls.filter((el) => el.matches("a, button") && drawn(getComputedStyle(el))).map((el) => px(el.getBoundingClientRect().height)).filter((v) => v >= 30 && v <= 72));
    if (heights.size > 4) say("warn", "control-heights", "page", `Buttons come in ${heights.size} heights: ${[...heights].sort((a, b) => a - b).join(", ")}px`);
    // Neighbours that should match: buttons in one row, cards in one group.
    const odd = new Set();
    for (const el of document.body.querySelectorAll("*")) {
      const next = el.nextElementSibling;
      if (!next || el.tagName !== next.tagName || odd.has(el.parentElement) || el.closest("svg, [aria-hidden='true']") || !shown(el) || !shown(next)) continue;
      const [s, t] = [getComputedStyle(el), getComputedStyle(next)];
      const [b, c] = [el.getBoundingClientRect(), next.getBoundingClientRect()];
      if (!drawn(s) || !drawn(t) || Math.min(b.height, c.height) < 30) continue;
      const row = b.top < c.bottom && c.top < b.bottom;
      const uneven = el.matches("a, button") && row && Math.abs(b.height - c.height) > 2 && el.innerText.trim() && next.innerText.trim();
      const corners = Math.min(px(s.borderTopLeftRadius), b.height / 2) - Math.min(px(t.borderTopLeftRadius), c.height / 2);
      const joined = b.right >= c.left - 1 && row;
      if (uneven) say("warn", "control-heights", name(el), `Buttons side by side are ${px(b.height)}px and ${px(c.height)}px tall`);
      else if (!joined && el.className && Math.abs(corners) > 4 && !s.borderTopLeftRadius.includes("%")) say("warn", "radius-mix", name(el), `Neighbours have ${px(s.borderTopLeftRadius)}px and ${px(t.borderTopLeftRadius)}px corners`);
      else continue;
      odd.add(el.parentElement);
    }
    const radii = new Set();
    for (const el of document.body.querySelectorAll("*")) {
      const b = el.getBoundingClientRect();
      if (b.width < 80 || b.height < 34 || el.closest("svg, [aria-hidden='true']") || !shown(el)) continue;
      const s = getComputedStyle(el);
      const v = px(s.borderTopLeftRadius);
      if (v && !s.borderTopLeftRadius.includes("%") && drawn(s)) radii.add(v >= b.height / 2 - 1 ? "pill" : v);
    }
    if (radii.size > 5) say("warn", "radius-mix", "page", `${radii.size} corner radii in use: ${[...radii].join(", ")}`);
  }
  for (const img of document.images) {
    if (img.complete && !img.naturalWidth && shown(img)) say("fail", "broken-image", img.getAttribute("src"), "Image failed to load");
    if (!img.hasAttribute("alt")) say("fail", "img-alt", img.getAttribute("src"), "Image has no alt attribute");
  }
  return { out, measured, unmeasured };
}

async function checkPages(urls) {
  const chromium = findPlaywright();
  if (!chromium) {
    notes.push(`SKIPPED ${urls.join(", ")}: Playwright was not found in this project. Inspect these pages another way, or run \`npm i -D playwright && npx playwright install chromium\` with the user's agreement.`);
    return;
  }
  if (flags.shots) mkdirSync(flags.shots, { recursive: true });
  const recorded = recordedFonts();
  const browser = await chromium.launch();
  const jobs = urls.flatMap((url) => flags.themes.split(",").flatMap((theme) => flags.widths.split(",").map((w) => ({ url, theme, width: Number(w) }))));
  const run = async ({ url, theme, width }) => {
    const at = `${url} @${width} ${theme}`;
    const context = await browser.newContext({ viewport: { width, height: width < 700 ? 844 : 780 }, colorScheme: theme, reducedMotion: "reduce" });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    try {
      await page.goto(url, { waitUntil: "load", timeout: 30000 });
      await page.evaluate(async () => {
        // Reach lazy content, then return to the top.
        for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight) {
          scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 60));
        }
        scrollTo(0, 0);
        await document.fonts.ready;
      });
      await page.waitForTimeout(250);
      const { out, measured, unmeasured } = await page.evaluate(measure, recorded);
      for (const f of out) add(f.level, f.rule, at, `${f.message}: ${f.el}`);
      for (const e of new Set(errors)) add("fail", "console-error", at, e.split("\n")[0].slice(0, 160));
      const loops = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity).length);
      if (loops) add("fail", "reduced-motion", at, `${loops} looping animation${loops > 1 ? "s" : ""} still running under reduced motion`);
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press("Tab");
        const lost = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el || el === document.body) return null;
          const look = () => {
            const s = getComputedStyle(el);
            return [s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0 && s.outline, s.boxShadow, s.borderColor, s.backgroundColor, s.textDecorationLine].join("|");
          };
          const on = look();
          el.blur();
          const offLook = look();
          el.focus({ focusVisible: true });
          return on === offLook ? `${el.tagName.toLowerCase()} "${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 32)}"` : null;
        });
        if (lost) add("fail", "focus-invisible", at, `No visible change on keyboard focus: ${lost}`);
      }
      if (flags.shots) {
        const file = `${new URL(url).pathname.replace(/\W+/g, "_") || "page"}-${width}-${theme}.png`;
        await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
        await page.screenshot({ path: path.join(flags.shots, file), fullPage: true });
      }
      notes.push(`${at}: contrast measured on ${measured} text elements${unmeasured ? `, ${unmeasured} over images or gradients need a manual look` : ""}.`);
    } catch (e) {
      add("fail", "page-load", at, e.message.split("\n")[0]);
    }
    await context.close();
  };
  // Four at a time keeps this quick without starving the machine.
  await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift()); ) await run(j); }));
  await browser.close();
}

/* ---------- Report ---------- */

const urls = targets.filter((t) => /^(https?|file):/.test(t));
const paths = targets.filter((t) => !/^(https?|file):/.test(t));
try {
  if (paths.length) scanSource([...new Set(paths.flatMap((p) => walk(path.resolve(p))))]);
} catch (e) {
  console.error(e.code === "ENOENT" ? `Not found: ${e.path}` : e.message);
  process.exit(2);
}
if (urls.length) await checkPages(urls);

const count = (l) => findings.filter((f) => f.level === l).length;
findings.sort((a, b) => a.level.localeCompare(b.level) || b.where.length - a.where.length || a.rule.localeCompare(b.rule));
if (flags.json) console.log(JSON.stringify({ failures: count("fail"), warnings: count("warn"), findings, notes }, null, 2));
else {
  for (const f of findings) console.log(`${f.level === "fail" ? "FAIL" : "warn"}  ${f.rule.padEnd(16)} ${f.message}\n      ${f.where.slice(0, 4).join("\n      ")}${f.where.length > 4 ? `\n      and ${f.where.length - 4} more` : ""}`);
  console.log(`${findings.length ? "\n" : ""}${count("fail")} failures, ${count("warn")} warnings`);
  for (const n of notes) console.log(`- ${n}`);
  console.log("A clean run is a floor. Open the screens and judge the composition yourself.");
}
process.exitCode = count("fail") ? 1 : 0;
