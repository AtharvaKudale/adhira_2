import { useCallback, useEffect, useRef, useState } from "react";
import type { ThemePalette } from "./model";
import {
  isThemePreviewPaletteMessage,
  isThemePreviewReadyMessage,
  themePreviewPaletteMessage,
  themePreviewQuery,
} from "./preview-protocol";

export type PreviewMode = "desktop" | "tablet" | "mobile";

const previewWidths: Record<PreviewMode, number> = {
  desktop: 1024,
  tablet: 768,
  mobile: 390,
};

const previewHeight = 544;

type Props = {
  palette: ThemePalette;
  mode: PreviewMode;
};

export function ThemePreview({ palette, mode }: Props) {
  const frameRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [frameWidth, setFrameWidth] = useState(600);
  const [isReady, setIsReady] = useState(false);
  const viewportWidth = previewWidths[mode];
  const scale = Math.min(1, frameWidth / viewportWidth);
  const iframeHeight = Math.ceil(previewHeight / scale);

  const sendPalette = useCallback(() => {
    const target = iframeRef.current?.contentWindow;
    if (!target) return;
    target.postMessage({ type: themePreviewPaletteMessage, palette }, window.location.origin);
  }, [palette]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) setFrameWidth(width);
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const receiveMessage = (event: MessageEvent<unknown>) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== iframeRef.current?.contentWindow ||
        !isThemePreviewReadyMessage(event.data)
      ) {
        return;
      }
      setIsReady(true);
    };

    window.addEventListener("message", receiveMessage);
    return () => window.removeEventListener("message", receiveMessage);
  }, []);

  useEffect(() => {
    if (isReady) sendPalette();
  }, [isReady, sendPalette]);

  const handleLoad = () => {
    setIsReady(false);
    sendPalette();
  };

  return (
    <div
      className={`theme-preview__frame theme-preview__frame--${mode}`}
      ref={frameRef}
      style={{ height: previewHeight }}
    >
      <iframe
        ref={iframeRef}
        title="Actual Adhira Realtors website preview"
        src={`/?${themePreviewQuery}=1`}
        onLoad={handleLoad}
        className="theme-preview__iframe"
        style={{
          width: viewportWidth,
          height: iframeHeight,
          transform: `translateX(-50%) scale(${scale})`,
        }}
      />
    </div>
  );
}
