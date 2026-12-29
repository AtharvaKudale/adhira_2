// Lists every built-in website image with its format, size and where it is used.
// Read-only: it never changes an image. Run: node scripts/image-audit.mjs
import { readdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const content = await readFile("src/lib/content.ts", "utf8");
const imports = new Map(
  [...content.matchAll(/import (\w+) from "@\/assets\/([^"]+)"/g)].map((m) => [m[2], m[1]]),
);
/** Names in `photos` that use each imported file. */
const usedBy = (name) =>
  [...content.matchAll(/^ {2}(\w+): photo\((\w+), (\w+),/gm)]
    .filter((m) => m[2] === name || m[3] === name)
    .map((m) => m[1]);

const rows = [];
const files = [
  ...(await readdir("src/assets"))
    .filter((f) => /\.(webp|png|jpe?g|avif|gif|tiff?|bmp)$/i.test(f))
    .map((f) => `src/assets/${f}`),
  "public/favicon.png",
];
let total = 0;
for (const path of files) {
  const data = await readFile(path);
  const { format, width, height } = await sharp(data).metadata();
  await sharp(data).stats(); // decodes every pixel, so a damaged file stops the audit
  const file = path.split("/").pop();
  const name = imports.get(file);
  const use = path.startsWith("public/")
    ? "browser tab icon"
    : name === "logo"
      ? "header, footer"
      : name
        ? usedBy(name).join(", ")
        : "not used";
  const status = format === "webp" ? "Already WebP, kept as is" : "Kept as PNG for browser support";
  rows.push(
    `| ${path} | ${format} | ${Math.round(data.length / 1024)} KB | ${width} × ${height} | ${use} | ${status} |`,
  );
  total += data.length;
}
await writeFile(
  "docs/image-audit.md",
  `# Built-in website images

Made by \`node scripts/image-audit.mjs\`. ${files.length} files, ${(total / 1048576).toFixed(1)} MB. No file was changed, so there is nothing to roll back.

"Used by" gives the names in \`photos\` in \`src/lib/content.ts\`. Files marked "not used" are not sent to visitors.

| File | Format | Size | Dimensions | Used by | Status |
| --- | --- | --- | --- | --- | --- |
${rows.join("\n")}
`,
);
console.log(`${files.length} images checked. See docs/image-audit.md.`);
