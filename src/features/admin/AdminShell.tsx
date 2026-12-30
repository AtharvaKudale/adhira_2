import { useEffect, useId, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ChevronDown,
  ExternalLink,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { GROUP_ICONS, sectionOf, SECTIONS, type SectionId } from "./sections";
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
        <SideNav {...side} collapsed={collapsed} onExpand={() => setCollapsed(false)} />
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
        <header className="flex min-h-16 items-center gap-3 border-b border-border bg-background px-4 py-2 sm:px-6">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-md border border-border lg:hidden"
          >
            <Menu className="size-4" aria-hidden />
          </button>
          <h1 className="min-w-0 flex-1 text-lg leading-tight font-semibold wrap-anywhere text-primary">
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
  onExpand,
  onNavigate,
}: Omit<Props, "children"> & {
  collapsed?: boolean;
  onExpand?: () => void;
  onNavigate?: () => void;
}) {
  const row = cn(
    "flex min-h-10 w-full items-center gap-3 rounded-md px-3 text-sm font-medium hover:bg-sidebar-accent hover:text-white focus-visible:outline-2 focus-visible:outline-white",
    collapsed && "justify-center px-0",
  );
  const listId = useId();
  const visible = SECTIONS.filter((s) => allowed(s.id));
  const groups = [...new Set(visible.map((s) => s.group))];
  const here = sectionOf(section).group;
  // One group at a time, starting with the one that holds the screen in view.
  const [open, setOpen] = useState<string | null>(here);
  useEffect(() => setOpen(here), [here, section]);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
  }, [section]);
  const badge = (
    <span className="rounded-full bg-crimson px-1.5 text-xs font-semibold text-white">
      {unread}
    </span>
  );
  return (
    <>
      <nav
        ref={nav}
        aria-label="Admin sections"
        className="flex-1 space-y-1 overflow-y-auto p-3 [scrollbar-color:rgb(255_255_255/25%)_transparent] [scrollbar-width:thin]"
      >
        {groups.map((group) => {
          const Icon = GROUP_ICONS[group];
          const shown = !collapsed && open === group;
          const news = !shown && unread > 0 && group === sectionOf("notifications").group;
          const panelId = `${listId}-${group.replace(/\W+/g, "-")}`;
          return (
            <div key={group}>
              <button
                type="button"
                aria-expanded={shown}
                aria-controls={shown ? panelId : undefined}
                aria-label={news ? `${group}, ${unread} unread` : group}
                title={collapsed ? group : undefined}
                onClick={() => {
                  if (collapsed) onExpand?.();
                  setOpen(shown ? null : group);
                }}
                className={cn(
                  row,
                  "relative min-h-11 cursor-pointer text-left font-semibold",
                  group === here && "text-white",
                  group === here && !shown && "bg-sidebar-accent",
                )}
              >
                <Icon className="size-4.5 shrink-0" aria-hidden />
                {!collapsed && <span className="min-w-0 flex-1 truncate">{group}</span>}
                {news &&
                  (collapsed ? (
                    <span className="absolute top-2 right-2 size-2 rounded-full bg-crimson" />
                  ) : (
                    badge
                  ))}
                {!collapsed && (
                  <ChevronDown
                    className={cn(
                      "size-4 shrink-0 motion-safe:transition-transform",
                      shown && "rotate-180",
                    )}
                    aria-hidden
                  />
                )}
              </button>
              {shown && (
                <ul
                  id={panelId}
                  aria-label={group}
                  className="mt-1 mb-2 ml-5 space-y-0.5 border-l border-sidebar-border pl-2"
                >
                  {visible
                    .filter((s) => s.group === group)
                    .map(({ id, label }) => (
                      <li key={id}>
                        <Link
                          to="/admin"
                          search={{ section: id }}
                          onClick={onNavigate}
                          aria-current={section === id ? "page" : undefined}
                          aria-label={
                            id === "notifications" && unread ? `${label}, ${unread} unread` : label
                          }
                          className={cn(
                            row,
                            "font-normal",
                            section === id && "bg-sidebar-accent font-semibold text-white",
                          )}
                        >
                          <span className="min-w-0 flex-1 truncate">{label}</span>
                          {id === "notifications" && unread > 0 && badge}
                        </Link>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          );
        })}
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
