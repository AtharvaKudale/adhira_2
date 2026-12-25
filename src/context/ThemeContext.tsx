import { createContext, useContext } from "react";
import type { ThemeId } from "@/themes";

export type ThemeContextValue = {
  activeTheme: ThemeId;
  applyTheme: (theme: ThemeId) => void;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider.");
  }
  return context;
}
