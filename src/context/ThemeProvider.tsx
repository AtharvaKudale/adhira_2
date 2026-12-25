import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ThemeContext, type ThemeContextValue } from "@/context/ThemeContext";
import { isThemeId, type ThemeId } from "@/themes";

const STORAGE_KEY = "adhira-realtors-theme";

function setDocumentTheme(theme: ThemeId) {
  document.documentElement.dataset["theme"] = theme;
}

function persistTheme(theme: ThemeId) {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch (error) {
    console.error("Unable to save the selected website theme.", error);
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [activeTheme, setActiveTheme] = useState<ThemeId>("v1");

  useEffect(() => {
    let restoredTheme: ThemeId = "v1";
    try {
      const savedTheme = window.localStorage.getItem(STORAGE_KEY);
      if (isThemeId(savedTheme)) {
        restoredTheme = savedTheme;
      }
    } catch (error) {
      console.error("Unable to restore the saved website theme.", error);
    }

    setActiveTheme(restoredTheme);
    setDocumentTheme(restoredTheme);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      activeTheme,
      applyTheme: (theme) => {
        if (new URLSearchParams(window.location.search).get("theme-preview") === "1") return;
        setActiveTheme(theme);
        setDocumentTheme(theme);
        persistTheme(theme);
      },
    }),
    [activeTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
