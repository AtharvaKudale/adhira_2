import { themeColorFields, type PaletteDocument, type ThemeSubmission } from "./model";

function pdfText(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "?")
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)");
}

function rgb(hex: string) {
  const value = hex.slice(1);
  return [0, 2, 4].map((offset) =>
    (parseInt(value.slice(offset, offset + 2), 16) / 255).toFixed(4),
  );
}

function fillRect(hex: string, x: number, y: number, width: number, height: number) {
  return `${rgb(hex).join(" ")} rg ${x} ${y} ${width} ${height} re f`;
}

function text(value: string, x: number, y: number, size = 11, color = "#123524") {
  return `${rgb(color).join(" ")} rg BT /F1 ${size} Tf ${x} ${y} Td (${pdfText(value)}) Tj ET`;
}

export function buildPaletteJson(document: PaletteDocument | ThemeSubmission) {
  return JSON.stringify(document, null, 2);
}

export function buildHexSummary(document: PaletteDocument | ThemeSubmission) {
  return document.colors.map(({ name, hex }) => `${name}: ${hex}`).join("\n");
}

export function buildDeveloperMessage(document: PaletteDocument | ThemeSubmission) {
  return [
    "Adhira Realtors - custom palette for review",
    `Theme: ${document.themeName}`,
    `Client: ${document.clientName || "Not provided"}`,
    "",
    buildHexSummary(document),
    "",
    "Prepared in Theme Studio Demo Mode. This palette is not approved or published.",
  ].join("\n");
}

export function buildPalettePdf(document: PaletteDocument | ThemeSubmission) {
  const commands = [
    fillRect("#123524", 0, 0, 595, 842),
    fillRect("#EFE3C2", 28, 28, 539, 786),
    text("ADHIRA REALTORS  |  THEME STUDIO", 52, 770, 10, "#3E7B27"),
    text("Custom colour palette", 52, 730, 27, "#123524"),
    text(`Theme: ${document.themeName}`, 52, 700, 13, "#123524"),
    text(`Client: ${document.clientName || "Not provided"}`, 52, 680, 11, "#3E7B27"),
    text(
      `Prepared: ${new Date(document.preparedAt).toLocaleDateString("en-IN")}`,
      52,
      660,
      10,
      "#3E7B27",
    ),
    fillRect(
      document.colors.find((item) => item.key === "mainBackground")?.hex ?? "#EFE3C2",
      52,
      548,
      491,
      88,
    ),
    fillRect(
      document.colors.find((item) => item.key === "primaryBrand")?.hex ?? "#3E7B27",
      52,
      548,
      14,
      88,
    ),
    text(
      document.themeName,
      78,
      603,
      17,
      document.colors.find((item) => item.key === "primaryText")?.hex ?? "#123524",
    ),
    text(
      "A responsive Adhira website preview using this palette",
      78,
      578,
      10,
      document.colors.find((item) => item.key === "secondaryText")?.hex ?? "#3E7B27",
    ),
    text("COLOUR SPECIFICATION", 52, 520, 10, "#3E7B27"),
  ];

  document.colors.forEach((color, index) => {
    const y = 486 - index * 36;
    commands.push(fillRect(color.hex, 52, y - 5, 28, 22));
    commands.push(text(color.name, 94, y + 2, 10, "#123524"));
    commands.push(text(color.hex, 440, y + 2, 10, "#123524"));
    commands.push(`${rgb("#123524").join(" ")} RG 0.2 w 94 ${y - 10} m 543 ${y - 10} l S`);
  });

  commands.push(
    text("Demo mode - send this report to the developer for manual review.", 52, 86, 9, "#3E7B27"),
    text(
      "This palette has not been approved or applied to an official theme.",
      52,
      68,
      9,
      "#3E7B27",
    ),
  );

  const stream = commands.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${new TextEncoder().encode(stream).length} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(new TextEncoder().encode(pdf).length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }

  const xrefOffset = new TextEncoder().encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return pdf;
}

export function copyHexes(document: PaletteDocument | ThemeSubmission) {
  return themeColorFields
    .map((field) => {
      const entry = document.colors.find((color) => color.key === field.key);
      return `${field.label}: ${entry?.hex ?? ""}`;
    })
    .join("\n");
}

export function downloadTextFile(fileName: string, contents: string, type: string) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
