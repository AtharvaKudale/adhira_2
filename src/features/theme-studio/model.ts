export const themeColorFields = [
  { key: "primaryBrand", label: "Primary Brand Colour" },
  { key: "secondaryBrand", label: "Secondary Brand Colour" },
  { key: "accent", label: "Accent Colour" },
  { key: "mainBackground", label: "Main Background Colour" },
  { key: "secondaryBackground", label: "Secondary Background Colour" },
  { key: "primaryText", label: "Primary Text Colour" },
  { key: "secondaryText", label: "Secondary Text Colour" },
  { key: "button", label: "Button Colour" },
  { key: "buttonText", label: "Button Text Colour" },
  { key: "border", label: "Border Colour" },
] as const;

export type ThemeColorKey = (typeof themeColorFields)[number]["key"];
export type ThemePalette = Record<ThemeColorKey, string>;

export const starterPalette: ThemePalette = {
  primaryBrand: "#3E7B27",
  secondaryBrand: "#123524",
  accent: "#85A947",
  mainBackground: "#EFE3C2",
  secondaryBackground: "#F5F0E3",
  primaryText: "#123524",
  secondaryText: "#3E7B27",
  button: "#3E7B27",
  buttonText: "#EFE3C2",
  border: "#85A947",
};

export type ThemeDraft = {
  id: string;
  name: string;
  clientName: string;
  palette: ThemePalette;
  createdAt: string;
  updatedAt: string;
};

export type ThemeColorEntry = {
  key: ThemeColorKey;
  name: string;
  hex: string;
};

export type PaletteDocument = {
  format: "adhira-theme-palette";
  schemaVersion: 1;
  themeName: string;
  clientName: string;
  preparedAt: string;
  colors: ThemeColorEntry[];
  preview: {
    title: string;
    description: string;
    modes: ["desktop", "tablet", "mobile"];
  };
};

export type ThemeSubmission = PaletteDocument & {
  submissionId: string;
  deliveryState: "prepared_for_manual_share";
};

export interface ThemeStudioRepository {
  listDrafts(): ThemeDraft[];
  saveDraft(draft: ThemeDraft): void;
  deleteDraft(id: string): void;
  listSubmissions(): ThemeSubmission[];
  saveSubmission(submission: ThemeSubmission): void;
}

export function isHexColor(value: string): boolean {
  return /^#[\da-fA-F]{6}$/.test(value);
}

export function normalizeHex(value: string): string | null {
  return isHexColor(value) ? value.toUpperCase() : null;
}

export function isThemeColorKey(value: unknown): value is ThemeColorKey {
  return themeColorFields.some((field) => field.key === value);
}

export function isThemePalette(value: unknown): value is ThemePalette {
  if (!value || typeof value !== "object") return false;
  const palette = value as Record<string, unknown>;
  return themeColorFields.every(({ key }) => {
    const color = palette[key];
    return typeof color === "string" && isHexColor(color);
  });
}

export function colorEntries(palette: ThemePalette): ThemeColorEntry[] {
  return themeColorFields.map(({ key, label }) => ({
    key,
    name: label,
    hex: palette[key].toUpperCase(),
  }));
}

export function paletteFromEntries(value: unknown): ThemePalette | null {
  if (!Array.isArray(value) || value.length !== themeColorFields.length) return null;

  const entries = new Map<ThemeColorKey, string>();
  for (const item of value) {
    if (!item || typeof item !== "object") return null;
    const entry = item as Record<string, unknown>;
    if (
      !isThemeColorKey(entry["key"]) ||
      typeof entry["hex"] !== "string" ||
      !isHexColor(entry["hex"])
    ) {
      return null;
    }
    entries.set(entry["key"], entry["hex"].toUpperCase());
  }

  if (entries.size !== themeColorFields.length) return null;
  return Object.fromEntries(entries) as ThemePalette;
}

export function parsePaletteDocument(value: unknown): PaletteDocument | null {
  if (!value || typeof value !== "object") return null;
  const document = value as Record<string, unknown>;
  const colors = paletteFromEntries(document["colors"]);

  if (
    document["format"] !== "adhira-theme-palette" ||
    document["schemaVersion"] !== 1 ||
    typeof document["themeName"] !== "string" ||
    typeof document["clientName"] !== "string" ||
    typeof document["preparedAt"] !== "string" ||
    !colors
  ) {
    return null;
  }

  return {
    format: "adhira-theme-palette",
    schemaVersion: 1,
    themeName: document["themeName"].slice(0, 100),
    clientName: document["clientName"].slice(0, 100),
    preparedAt: document["preparedAt"],
    colors: colorEntries(colors),
    preview: {
      title: "Isolated responsive website preview",
      description:
        "A local preview of Adhira Realtors using the submitted palette. It does not change an official theme.",
      modes: ["desktop", "tablet", "mobile"],
    },
  };
}
