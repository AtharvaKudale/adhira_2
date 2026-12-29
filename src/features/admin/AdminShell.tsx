import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ExternalLink, LogOut, Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { sectionOf, SECTIONS, type SectionId } from "./sections";
import { useReturnFocus } from "./ui";

type Props = {
  section: SectionId;
  allowed: (s: SectionId) => boolean;
  name: string;
  unread: number;
  email: string;
  testMode: boolean;
  onSignOut: () => void;
  children: React.ReactNode;
};

export function AdminShell({ children, ...side }: Props) {
  const [collapsed, setCollapsed] = useState(false);
  const [open, setOpen] = useState(false);
  const focus = useReturnFocus();
  const current = sectionOf(side.section);

  return (
    <div className="admin-root flex min-h-dvh bg-muted text-foreground">
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col bg-sidebar text-sidebar-foreground lg:flex",
          collapsed ? "w-18" : "w-64",
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-sidebar-border px-4",
            collapsed ? "justify-center" : "justify-between",
          )}
        >
          {!collapsed && <Brand />}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="grid size-9 cursor-pointer place-items-center rounded-md hover:bg-sidebar-accent focus-visible:outline-2 focus-visible:outline-white"
          >
            {collapsed ? (
              <PanelLeftOpen className="size-4" aria-hidden />
            ) : (
              <PanelLeftClose className="size-4" aria-hidden />
            )}
          </button>
        </div>
        <SideNav {...side} collapsed={collapsed} />
      </aside>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          {...focus}
          side="left"
          className="flex w-72 flex-col gap-0 border-0 bg-sidebar p-0 text-sidebar-foreground"
        >
          <div className="flex h-16 items-center border-b border-sidebar-border px-4">
            <SheetTitle className="sr-only">Admin menu</SheetTitle>
            <SheetDescription className="sr-only">Choose what to edit</SheetDescription>
            <Brand />
          </div>
          <SideNav {...side} onNavigate={() => setOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center gap-3 border-b border-border bg-background px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="grid size-10 cursor-pointer place-items-center rounded-md border border-border lg:hidden"
          >
            <Menu className="size-4" aria-hidden />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-lg font-semibold text-primary">
            {current.label}
          </h1>
          <p className="hidden text-xs text-muted-foreground md:block">{current.hint}</p>
          <a
            href="/"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-md border border-border px-3 text-xs font-medium hover:bg-secondary"
          >
            View Site
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        </header>
        <main className="w-full max-w-400 flex-1 space-y-6 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <span className="flex items-center gap-2.5 text-sm font-bold tracking-wide text-white">
      <BrandMark />
      ADHIRA CMS
    </span>
  );
}

/** The red emblem used by the existing Adhira CMS. */
function BrandMark() {
  return (
    <svg viewBox="0 0 80 80" className="size-7" fill="none" stroke="#fff" aria-hidden>
      <rect width="80" height="80" fill="#e10613" stroke="none" />
      <path d="M0 16 80 74" strokeWidth="2.2" />
      <path d="M0 22 80 54" strokeWidth="1.3" />
      <path d="M70 0 36 80" strokeWidth="1.4" />
      <path d="M56 0 80 80" strokeWidth="1.1" opacity=".85" />
    </svg>
  );
}

function SideNav({
  section,
  allowed,
  name,
  unread,
  email,
  testMode,
  onSignOut,
  collapsed = false,
  onNavigate,
}: Omit<Props, "children"> & { collapsed?: boolean; onNavigate?: () => void }) {
  const row = cn(
    "flex min-h-10 w-full items-center gap-3 rounded-md px-3 text-sm font-medium hover:bg-sidebar-accent hover:text-white focus-visible:outline-2 focus-visible:outline-white",
    collapsed && "justify-center px-0",
  );
  const visible = SECTIONS.filter((s) => allowed(s.id));
  const groups = [...new Set(visible.map((s) => s.group))];
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [section]);
  return (
    <>
      <nav ref={nav} aria-label="Admin sections" className="flex-1 space-y-1 overflow-y-auto p-3">
        {groups.map((group) => (
          <div key={group} role="group" aria-label={group} className="pb-3">
            {!collapsed && (
              <p className="px-3 pt-2 pb-1.5 text-xs font-semibold text-sidebar-foreground/70">
                {group}
              </p>
            )}
            {visible
              .filter((s) => s.group === group)
              .map(({ id, label, icon: Icon }) => (
                <Link
                  key={id}
                  to="/admin"
                  search={{ section: id }}
                  onClick={onNavigate}
                  aria-current={section === id ? "page" : undefined}
                  aria-label={
                    id === "notifications" && unread ? `${label}, ${unread} unread` : label
                  }
                  title={collapsed ? label : undefined}
                  className={cn(
                    row,
                    section === id && "bg-sidebar-accent font-semibold text-white",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
                  {id === "notifications" && unread > 0 && (
                    <span className="rounded-full bg-crimson px-1.5 text-xs font-semibold text-white">
                      {unread}
                    </span>
                  )}
                </Link>
              ))}
          </div>
        ))}
      </nav>
      <div className="space-y-2 border-t border-sidebar-border p-3">
        {!collapsed && (
          <div className="rounded-md bg-white/5 px-3 py-2 text-xs">
            <p className="truncate font-semibold text-white">{name}</p>
            <p className="truncate">{testMode ? "Test mode, this computer only" : email}</p>
          </div>
        )}
        <button
          type="button"
          onClick={onSignOut}
          aria-label="Sign out"
          title={collapsed ? "Sign out" : undefined}
          className={cn(row, "cursor-pointer")}
        >
          <LogOut className="size-4 shrink-0" aria-hidden />
          {!collapsed && "Sign out"}
        </button>
      </div>
    </>
  );
}
