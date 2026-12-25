import { useId, type KeyboardEvent, type PointerEvent } from "react";
import { hexToHsv, hsvToHex } from "./color-utils";

type Props = {
  label: string;
  value: string;
  brightness: number;
  onBrightnessChange: (value: number) => void;
  onChange: (value: string) => void;
};

export function ColorWheel({ label, value, brightness, onBrightnessChange, onChange }: Props) {
  const brightnessId = useId();
  const hsv = hexToHsv(value);
  const markerX = 50 + Math.cos(hsv.hue * Math.PI * 2) * hsv.saturation * 45;
  const markerY = 50 + Math.sin(hsv.hue * Math.PI * 2) * hsv.saturation * 45;

  const chooseFromPointer = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const radius = Math.min(bounds.width, bounds.height) / 2;
    const offsetX = event.clientX - (bounds.left + bounds.width / 2);
    const offsetY = event.clientY - (bounds.top + bounds.height / 2);
    const distance = Math.min(Math.hypot(offsetX, offsetY), radius);
    const hue = (Math.atan2(offsetY, offsetX) / (Math.PI * 2) + 1) % 1;
    const saturation = radius === 0 ? 0 : distance / radius;
    onChange(hsvToHex({ hue, saturation, value: brightness / 100 }));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const hueStep = event.shiftKey ? 0.02 : 0.005;
    const saturationStep = 0.05;
    let next = hsv;

    switch (event.key) {
      case "ArrowRight":
        next = { ...hsv, hue: (hsv.hue + hueStep) % 1 };
        break;
      case "ArrowLeft":
        next = { ...hsv, hue: (hsv.hue - hueStep + 1) % 1 };
        break;
      case "ArrowUp":
        next = { ...hsv, saturation: Math.min(1, hsv.saturation + saturationStep) };
        break;
      case "ArrowDown":
        next = { ...hsv, saturation: Math.max(0, hsv.saturation - saturationStep) };
        break;
      default:
        return;
    }

    event.preventDefault();
    onChange(hsvToHex({ ...next, value: brightness / 100 }));
  };

  return (
    <div className="theme-studio__wheel-tools">
      <div
        aria-label={`Colour wheel for ${label}`}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={Math.round(hsv.saturation * 100)}
        aria-valuetext={value}
        aria-description="Use arrow keys to adjust hue and saturation. Hold Shift for larger hue changes."
        className="theme-studio__colour-wheel"
        onKeyDown={handleKeyDown}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          chooseFromPointer(event);
        }}
        onPointerMove={(event) => {
          if (event.buttons === 1) chooseFromPointer(event);
        }}
        role="slider"
        tabIndex={0}
      >
        <span
          aria-hidden
          className="theme-studio__wheel-marker"
          style={{ left: `${markerX}%`, top: `${markerY}%` }}
        />
      </div>
      <label className="theme-studio__brightness" htmlFor={brightnessId}>
        <span>Colour brightness</span>
        <input
          id={brightnessId}
          max="100"
          min="15"
          onChange={(event) => {
            const nextBrightness = Number(event.target.value);
            onBrightnessChange(nextBrightness);
            onChange(hsvToHex({ ...hsv, value: nextBrightness / 100 }));
          }}
          type="range"
          value={brightness}
        />
      </label>
    </div>
  );
}
