export const themes = [
  {
    id: "v1",
    version: "Version 1",
    name: "Original Sage & Stone",
    colors: [
      { name: "Pale stone", value: "oklch(0.96403 0.00824 91.48)" },
      { name: "Sage", value: "oklch(0.48688 0.03092 155.21)" },
      { name: "Deep sage", value: "oklch(0.37771 0.03156 156.83)" },
      { name: "Soft sage", value: "oklch(0.80478 0.02543 147.23)" },
      { name: "Charcoal", value: "oklch(0.28521 0.01122 167.85)" },
    ],
  },
  {
    id: "v2",
    version: "Version 2",
    name: "Forest Green & Lime",
    colors: [
      { name: "Dark Forest Green", value: "#152D17" },
      { name: "Light Lime Yellow", value: "#ECF39F" },
      { name: "Sage Green", value: "#91AA56" },
      { name: "Olive Green", value: "#51762D" },
      { name: "Deep Natural Green", value: "#335A2D" },
    ],
  },
  {
    id: "v3",
    version: "Version 3",
    name: "Emerald & Earth",
    colors: [
      { name: "Deep Emerald Green", value: "#123524" },
      { name: "Forest Green", value: "#3E7B27" },
      { name: "Olive Green", value: "#85A947" },
      { name: "Warm Cream Beige", value: "#EFE3C2" },
    ],
  },
] as const;

export type ThemeId = (typeof themes)[number]["id"];

export function isThemeId(value: string | null): value is ThemeId {
  return themes.some((theme) => theme.id === value);
}
