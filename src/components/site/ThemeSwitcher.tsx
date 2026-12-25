import { Check, Palette, Plus } from "lucide-react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useTheme } from "@/context/ThemeContext";
import { themes } from "@/themes";
import { cn } from "@/lib/utils";
import { ThemeStudio } from "@/features/theme-studio/ThemeStudio";
import { ctaStyles } from "./ui";

export function ThemeSwitcher() {
  const { activeTheme, applyTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [studioOpen, setStudioOpen] = useState(false);

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) setStudioOpen(false);
      }}
    >
      <DialogTrigger className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs underline underline-offset-4 transition-colors hover:text-foreground">
        <Palette aria-hidden className="size-4" />
        <span>Website themes</span>
      </DialogTrigger>
      <DialogContent
        className={cn(
          "max-h-[88dvh] overflow-y-auto rounded-none p-6 sm:p-8",
          studioOpen ? "w-[96vw] max-w-7xl" : "max-w-3xl",
        )}
      >
        {studioOpen ? (
          <>
            <DialogTitle className="sr-only">Client Theme Studio - Demo Mode</DialogTitle>
            <DialogDescription className="sr-only">
              Create and share a custom website colour palette. Changes are isolated from official
              themes.
            </DialogDescription>
            <ThemeStudio onBack={() => setStudioOpen(false)} />
          </>
        ) : (
          <>
            <div className="pr-8">
              <DialogTitle className="font-display text-3xl font-medium tracking-normal text-primary sm:text-4xl">
                Website themes
              </DialogTitle>
              <DialogDescription className="mt-2">
                Choose an official palette, or create a private local draft. Custom palettes never
                replace the official themes.
              </DialogDescription>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {themes.map((theme) => {
                const active = activeTheme === theme.id;

                return (
                  <article
                    key={theme.id}
                    aria-labelledby={`theme-title-${theme.id}`}
                    className={cn(
                      "flex flex-col border bg-card p-4 text-card-foreground transition-colors",
                      active ? "border-primary" : "border-border",
                    )}
                  >
                    <div
                      aria-label={`${theme.version} colour palette preview`}
                      className="mb-4 grid h-12 overflow-hidden"
                      style={{
                        gridTemplateColumns: `repeat(${theme.colors.length}, minmax(0, 1fr))`,
                      }}
                    >
                      {theme.colors.map((color) => (
                        <span
                          key={color.name}
                          aria-label={`${color.name} ${color.value}`}
                          className="h-full"
                          style={{ backgroundColor: color.value }}
                          title={`${color.name}: ${color.value}`}
                        />
                      ))}
                    </div>
                    <p className="eyebrow text-muted-foreground">{theme.version}</p>
                    <h3 id={`theme-title-${theme.id}`} className="mt-2 min-h-12 text-xl">
                      {theme.name}
                    </h3>
                    <div className="mt-3 flex min-h-6 items-center gap-2 text-sm text-primary">
                      {active && (
                        <>
                          <Check aria-hidden className="size-4" />
                          <span role="status">Currently active</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyTheme(theme.id)}
                      className={cn(ctaStyles.crimson, "mt-4 min-h-11 w-full px-3 text-[0.65rem]")}
                    >
                      Apply Theme
                    </button>
                  </article>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setStudioOpen(true)}
              className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 border border-dashed border-primary px-4 text-sm font-semibold text-primary transition-colors hover:bg-primary/10"
            >
              <Plus aria-hidden className="size-4" />
              Create Your Own Theme
            </button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
