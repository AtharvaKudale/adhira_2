import { useEffect, useState } from "react";
import {
  applyPreviewPalette,
  clearPreviewPalette,
  isThemePreviewPaletteMessage,
  themePreviewQuery,
  themePreviewReadyMessage,
} from "./preview-protocol";

export function useThemePreviewMode() {
  const [isThemePreview, setIsThemePreview] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get(themePreviewQuery) !== "1") return;

    const root = document.documentElement;
    root.dataset["themePreview"] = "true";

    const receivePalette = (event: MessageEvent<unknown>) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== window.parent ||
        !isThemePreviewPaletteMessage(event.data)
      ) {
        return;
      }
      applyPreviewPalette(event.data.palette);
    };

    window.addEventListener("message", receivePalette);
    window.parent.postMessage({ type: themePreviewReadyMessage }, window.location.origin);
    setIsThemePreview(true);

    return () => {
      window.removeEventListener("message", receivePalette);
      delete root.dataset["themePreview"];
      clearPreviewPalette();
    };
  }, []);

  return isThemePreview;
}
