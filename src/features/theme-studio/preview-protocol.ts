import type { ThemePalette } from "./model";
import { isThemePalette } from "./model";

export const themePreviewQuery = "theme-preview";
export const themePreviewReadyMessage = "adhira-theme-studio:preview-ready";
export const themePreviewPaletteMessage = "adhira-theme-studio:apply-palette";

export type ThemePreviewPaletteMessage = {
  type: typeof themePreviewPaletteMessage;
  palette: ThemePalette;
};

const previewTokens = {
  "--paper": "mainBackground",
  "--sage": "secondaryBrand",
  "--sage-deep": "primaryBrand",
  "--sage-soft": "accent",
  "--stone": "secondaryBackground",
  "--charcoal": "primaryText",
  "--navy": "secondaryBrand",
  "--navy-deep": "secondaryBrand",
  "--crimson": "accent",
  "--crimson-deep": "primaryBrand",
  "--crimson-soft": "accent",
  "--cta": "button",
  "--cta-foreground": "buttonText",
  "--background": "mainBackground",
  "--foreground": "primaryText",
  "--card": "secondaryBackground",
  "--card-foreground": "primaryText",
  "--popover": "secondaryBackground",
  "--popover-foreground": "primaryText",
  "--primary": "primaryBrand",
  "--primary-foreground": "buttonText",
  "--secondary": "secondaryBackground",
  "--secondary-foreground": "secondaryText",
  "--muted": "secondaryBackground",
  "--muted-foreground": "secondaryText",
  "--accent": "accent",
  "--accent-foreground": "primaryText",
  "--border": "border",
  "--input": "border",
  "--ring": "primaryBrand",
  "--sidebar": "secondaryBackground",
  "--sidebar-foreground": "primaryText",
  "--sidebar-primary": "primaryBrand",
  "--sidebar-primary-foreground": "buttonText",
  "--sidebar-accent": "accent",
  "--sidebar-accent-foreground": "primaryText",
  "--sidebar-border": "border",
  "--sidebar-ring": "primaryBrand",
} as const satisfies Record<string, keyof ThemePalette>;

export function isThemePreviewReadyMessage(value: unknown): boolean {
  return (
    !!value &&
    typeof value === "object" &&
    "type" in value &&
    value.type === themePreviewReadyMessage
  );
}

export function isThemePreviewPaletteMessage(value: unknown): value is ThemePreviewPaletteMessage {
  return (
    !!value &&
    typeof value === "object" &&
    "type" in value &&
    "palette" in value &&
    value.type === themePreviewPaletteMessage &&
    isThemePalette(value.palette)
  );
}

export function applyPreviewPalette(palette: unknown): boolean {
  if (!isThemePalette(palette)) return false;

  const rootStyle = document.documentElement.style;
  for (const [token, key] of Object.entries(previewTokens)) {
    rootStyle.setProperty(token, palette[key]);
  }
  return true;
}

export function clearPreviewPalette() {
  const rootStyle = document.documentElement.style;
  for (const token of Object.keys(previewTokens)) {
    rootStyle.removeProperty(token);
  }
}
