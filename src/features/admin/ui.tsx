import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { api } from "./api";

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
  red: "border-red-200 bg-red-50 text-red-800",
} as const;
export type Tone = keyof typeof tones;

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

/** Reads from the server and can be asked again. The old data stays on screen while it does. */
export function useLoad<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data: T | null; error: string }>({
    path: null,
    data: null,
    error: "",
  });
  const latest = useRef(0);
  const reload = useCallback(async () => {
    if (path === null) return;
    const turn = ++latest.current;
    try {
      const data = await api<T>(path);
      if (turn === latest.current) setState({ path, data, error: "" });
    } catch (e) {
      if (turn === latest.current)
        setState({
          path,
          data: null,
          error: e instanceof Error ? e.message : "Something went wrong.",
        });
    }
  }, [path]);
  useEffect(() => void reload(), [reload]);
  return {
    data: state.data,
    error: state.error,
    loading: path !== null && state.path !== path,
    reload,
  };
}

/** Loading, error and empty states in one place. */
export function State({
  of,
  empty,
  children,
}: {
  of: { data: unknown; error: string; loading: boolean; reload: () => Promise<void> };
  empty?: ReactNode;
  children?: ReactNode;
}) {
  if (of.error)
    return (
      <div className="space-y-3">
        <Notice tone="error">{of.error}</Notice>
        <Btn onClick={() => void of.reload()}>Try again</Btn>
      </div>
    );
  if (!of.data)
    return (
      <div role="status" aria-label="Loading" className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-slate-200/60" />
        ))}
      </div>
    );
  return empty ? <Empty>{empty}</Empty> : children;
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="rounded-lg border border-dashed border-slate-300 bg-card px-4 py-10 text-center text-sm text-muted-foreground">
    {children}
  </div>
);

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="flex overflow-x-auto border-b border-border">
      {tabs.map(([id, name]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "-mb-px min-h-11 shrink-0 cursor-pointer border-b-2 px-4 text-sm font-medium",
            value === id
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-primary",
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

/** Panel that slides in from the right, for looking at or editing one record. */
export function Drawer({
  title,
  hint,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  hint?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const focus = useReturnFocus();
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        {...focus}
        className={cn(
          "w-full space-y-6 overflow-y-auto bg-background p-6",
          wide ? "sm:max-w-3xl" : "sm:max-w-xl",
        )}
      >
        <div className="pr-8">
          <SheetTitle className="text-lg font-semibold text-primary">{title}</SheetTitle>
          <SheetDescription className={cn("mt-1 text-sm", !hint && "sr-only")}>
            {hint ?? title}
          </SheetDescription>
        </div>
        {children}
      </SheetContent>
    </Sheet>
  );
}

type Question = {
  title: string;
  text: string;
  action: string;
  danger?: boolean;
  /** The person must type this before the button works. */
  type?: string;
  /** Asks for a sentence, such as a reason. */
  ask?: string;
};
/** `await confirm({...})` gives the typed text, or null when the person changed their mind. */
export function useConfirm() {
  const [open, setOpen] = useState<(Question & { done: (v: string | null) => void }) | null>(null);
  const [text, setText] = useState("");
  const confirm = useCallback(
    (q: Question) =>
      new Promise<string | null>((resolve) => {
        setText("");
        setOpen({ ...q, done: resolve });
      }),
    [],
  );
  const finish = (v: string | null) => {
    open?.done(v);
    setOpen(null);
  };
  const dialog = open && (
    <AlertDialog open onOpenChange={(o) => !o && finish(null)}>
      <AlertDialogContent>
        <AlertDialogTitle className="text-lg font-semibold text-primary">
          {open.title}
        </AlertDialogTitle>
        <AlertDialogDescription className="text-sm">{open.text}</AlertDialogDescription>
        {(open.type || open.ask) && (
          <label className={labelClass}>
            {open.type ? `Type ${open.type} to confirm` : open.ask}
            <input
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
            />
          </label>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Btn onClick={() => finish(null)}>Cancel</Btn>
          <Btn
            kind={open.danger ? "danger" : "primary"}
            disabled={open.type ? text.trim() !== open.type : open.ask ? !text.trim() : false}
            onClick={() => finish(text.trim())}
          >
            {open.action}
          </Btn>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { confirm, dialog };
}

export function Pager({
  page,
  size,
  total,
  onPage,
}: {
  page: number;
  size: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(Math.ceil(total / size), 1);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
      <p>
        {total === 0
          ? "Nothing here"
          : `${(page - 1) * size + 1} to ${Math.min(page * size, total)} of ${total}`}
      </p>
      {pages > 1 && (
        <div className="flex items-center gap-2">
          <Btn disabled={page <= 1} onClick={() => onPage(page - 1)}>
            Previous
          </Btn>
          <span>
            Page {page} of {pages}
          </span>
          <Btn disabled={page >= pages} onClick={() => onPage(page + 1)}>
            Next
          </Btn>
        </div>
      )}
    </div>
  );
}

/** A plain link that starts a file download. */
export const Download = ({ path, children }: { path: string; children: ReactNode }) => (
  <a
    href={`/api/admin/${path}`}
    download
    className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-primary/25 bg-background px-4 text-sm font-medium text-primary hover:border-primary hover:bg-primary/5"
  >
    {children}
  </a>
);

/** Waits until typing pauses, so searching doesn't ask the server for every letter. */
export function useDebounced<T>(value: T, ms = 300): T {
  const [now, setNow] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setNow(value), ms);
    return () => window.clearTimeout(id);
  }, [value, ms]);
  return now;
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { dateStyle: "medium" });
export const rupees = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
