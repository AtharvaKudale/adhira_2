import { useCallback, useRef, useState, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

const styles = {
  primary: "bg-primary text-primary-foreground hover:bg-navy-deep",
  plain:
    "border border-primary/25 bg-background text-primary hover:border-primary hover:bg-primary/5",
  danger:
    "border border-destructive/50 text-destructive hover:bg-destructive hover:text-destructive-foreground",
} as const;

export function Btn({
  kind = "plain",
  className,
  ...rest
}: ComponentProps<"button"> & { kind?: keyof typeof styles }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors disabled:cursor-default disabled:opacity-50",
        styles[kind],
        className,
      )}
      {...rest}
    />
  );
}

export const fieldClass =
  "min-h-11 w-full rounded-md border border-input bg-background px-3.5 py-2 text-sm placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none";

export const labelClass = "block text-xs font-semibold text-muted-foreground";

export const panel = "rounded-lg border border-border bg-card";

const tones = {
  green: "border-emerald-200 bg-emerald-50 text-emerald-800",
  amber: "border-amber-200 bg-amber-50 text-amber-800",
  blue: "border-primary/20 bg-primary/10 text-primary",
  grey: "border-slate-200 bg-slate-100 text-slate-700",
} as const;

export function Badge({ tone, children }: { tone: keyof typeof tones; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}

export const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "error";
  children: React.ReactNode;
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md border px-4 py-3 text-sm",
        tone === "error"
          ? "border-red-200 bg-red-50 text-red-800"
          : "border-primary/20 bg-primary/5 text-primary",
      )}
    >
      {children}
    </p>
  );
}

/** Runs one action at a time and keeps its error message for display. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      return false;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run, setError };
}

/** Sends keyboard focus back to whatever opened a dialog that has no trigger of its own. */
export function useReturnFocus() {
  const opener = useRef<Element | null>(null);
  return {
    onOpenAutoFocus: () => {
      opener.current = document.activeElement;
    },
    onCloseAutoFocus: (e: Event) => {
      e.preventDefault();
      if (opener.current instanceof HTMLElement) opener.current.focus();
    },
  };
}
