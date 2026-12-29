import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { api } from "./api";
import { useAdmin } from "./context";
import { linkTarget, type SectionId } from "./sections";
import {
  Badge,
  Btn,
  Empty,
  formatWhen,
  Notice,
  panel,
  rupees,
  State,
  useAction,
  useLoad,
} from "./ui";

type Waiting = {
  kind: string;
  id: string;
  name: string;
  updated_at?: string;
  updated_by?: string | null;
  new?: boolean;
  publish_at?: string | null;
  unpublish_at?: string | null;
};
type Counts = Record<string, number>;
type Data = Partial<
  Record<
    "properties" | "leads" | "tasks" | "visits" | "customers" | "deals" | "commissions",
    Counts
  >
> & {
  drafts?: Waiting[];
  scheduled?: Waiting[];
  recent?: { id: number; at: string; actor: string; summary: string }[];
};

/** Name of the figure, its key, and whether it is money. */
const CARDS: {
  key: keyof Data;
  title: string;
  to: SectionId;
  main: [string, string];
  rest: [string, string, boolean?][];
}[] = [
  {
    key: "leads",
    title: "Leads",
    to: "leads",
    main: ["new", "new enquiries"],
    rest: [
      ["active", "Active"],
      ["qualified", "Qualified"],
      ["converted", "Converted"],
      ["lost", "Lost"],
      ["unassigned", "Not assigned"],
    ],
  },
  {
    key: "tasks",
    title: "Follow-ups",
    to: "tasks",
    main: ["overdue", "overdue"],
    rest: [["pending", "Still to come"]],
  },
  {
    key: "visits",
    title: "Site visits",
    to: "visits",
    main: ["week", "in the next 7 days"],
    rest: [["upcoming", "All upcoming"]],
  },
  {
    key: "properties",
    title: "Properties",
    to: "properties",
    main: ["published", "published"],
    rest: [
      ["total", "Total"],
      ["draft", "Draft"],
      ["scheduled", "Scheduled"],
      ["archived", "Archived"],
      ["available", "Available"],
      ["sold", "Sold"],
      ["rented", "Rented"],
    ],
  },
  { key: "customers", title: "Customers", to: "customers", main: ["active", "active"], rest: [] },
  {
    key: "deals",
    title: "Bookings and deals",
    to: "deals",
    main: ["booked", "booked"],
    rest: [
      ["open", "In negotiation"],
      ["completed", "Completed"],
      ["value", "Agreed value", true],
    ],
  },
  {
    key: "commissions",
    title: "Commissions",
    to: "commissions",
    main: ["pending", "pending"],
    rest: [
      ["approved", "Approved", true],
      ["paid", "Paid", true],
    ],
  },
];
const QUICK: [SectionId, string, string][] = [
  ["properties", "Add or edit a property", "properties.edit"],
  ["business", "Change the phone number or address", "business.edit"],
  ["hero", "Edit the hero", "hero.edit"],
  ["leads", "Add a lead", "leads.create"],
  ["calendar", "Plan a site visit", "visits.create"],
  ["users", "Invite a colleague", "users.create"],
];

export function Dashboard() {
  const { can, go } = useAdmin();
  const list = useLoad<Data>("dashboard");
  const d = list.data;
  return (
    <State of={list}>
      {d && (
        <div className="space-y-6">
          <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {CARDS.filter((c) => d[c.key]).map((c) => {
              const n = d[c.key] as Counts;
              return (
                <li key={c.key}>
                  <button
                    type="button"
                    onClick={() => go(c.to)}
                    className={cn(
                      panel,
                      "flex h-full w-full cursor-pointer flex-col p-5 text-left transition-colors hover:border-primary/40",
                    )}
                  >
                    <span className="text-sm font-semibold text-primary">{c.title}</span>
                    <span className="mt-2 flex items-baseline gap-2">
                      <span
                        className={cn(
                          "text-3xl font-bold text-primary tabular-nums",
                          c.main[0] === "overdue" && n["overdue"] && "text-destructive",
                        )}
                      >
                        {c.key === "commissions" ? rupees(n[c.main[0]] ?? 0) : (n[c.main[0]] ?? 0)}
                      </span>
                      <span className="text-sm text-muted-foreground">{c.main[1]}</span>
                    </span>
                    {c.rest.length > 0 && (
                      <span className="mt-4 grid grid-cols-2 gap-x-5 gap-y-1 text-xs">
                        {c.rest.map(([k, label, money]) => (
                          <span key={k} className="flex justify-between gap-2">
                            <span className="text-muted-foreground">{label}</span>
                            <span className="font-semibold tabular-nums">
                              {money ? rupees(n[k] ?? 0) : (n[k] ?? 0)}
                            </span>
                          </span>
                        ))}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="grid gap-6 lg:grid-cols-2">
            {d.drafts && (
              <section className={cn(panel, "min-w-0 p-6")}>
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold text-primary">Waiting to be published</h2>
                  <Btn onClick={() => go("drafts")}>See all</Btn>
                </div>
                {d.drafts.length + (d.scheduled?.length ?? 0) === 0 ? (
                  <p className="mt-4 text-sm text-muted-foreground">
                    Everything saved is on the website.
                  </p>
                ) : (
                  <WaitingList items={[...(d.scheduled ?? []), ...d.drafts].slice(0, 6)} />
                )}
              </section>
            )}
            <section className={cn(panel, "min-w-0 p-6")}>
              <h2 className="font-semibold text-primary">Quick actions</h2>
              <ul className="mt-4 space-y-2.5">
                {QUICK.filter(([, , p]) => can(p)).map(([to, label]) => (
                  <li key={label}>
                    <button
                      type="button"
                      onClick={() => go(to)}
                      className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-border px-4 text-left text-sm font-medium hover:bg-secondary"
                    >
                      {label} <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          {d.recent && (
            <section className={cn(panel, "min-w-0 p-6")}>
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-primary">Recent activity</h2>
                <Btn onClick={() => go("audit")}>Audit log</Btn>
              </div>
              {d.recent.length === 0 ? (
                <p className="mt-4 text-sm text-muted-foreground">Nothing yet.</p>
              ) : (
                <ul className="mt-2 divide-y divide-border text-sm">
                  {d.recent.map((r) => (
                    <li
                      key={r.id}
                      className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5"
                    >
                      <span className="min-w-0">{r.summary}</span>
                      <span className="text-xs text-muted-foreground">
                        {r.actor || "System"}, {formatWhen(r.at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
          <p className="text-xs text-muted-foreground">
            Visitor numbers are not shown because no analytics service is connected.
          </p>
        </div>
      )}
    </State>
  );
}

function WaitingList({ items }: { items: Waiting[] }) {
  const { go } = useAdmin();
  return (
    <ul className="mt-2 divide-y divide-border text-sm">
      {items.map((w) => {
        const to = linkTarget(`${w.kind}:${w.id}`);
        return (
          <li
            key={`${w.kind}:${w.id}:${w.publish_at ?? w.unpublish_at ?? ""}`}
            className="flex flex-wrap items-center gap-3 py-3"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-medium text-primary">{w.name}</span>
              <span className="block text-xs text-muted-foreground">
                {w.publish_at
                  ? `Goes live ${formatWhen(w.publish_at)}`
                  : w.updated_at
                    ? `Edited ${formatWhen(w.updated_at)}${w.updated_by ? ` by ${w.updated_by}` : ""}`
                    : ""}
                {w.unpublish_at &&
                  `${w.publish_at ? ", until" : "On the website until"} ${formatWhen(w.unpublish_at)}`}
              </span>
            </span>
            {w.new && <Badge tone="grey">Never published</Badge>}
            {to && <Btn onClick={() => go(to.section, to.id)}>Open</Btn>}
          </li>
        );
      })}
    </ul>
  );
}

/** Everything saved but not visible, and every planned date. */
export function Drafts() {
  const { can, library, reloadLibrary } = useAdmin();
  const list = useLoad<{ drafts: Waiting[]; scheduled: Waiting[] }>("drafts");
  const { busy, error, run } = useAction();
  const images = library
    ? Object.keys({ ...library.draft, ...library.live }).filter(
        (s) => JSON.stringify(library.draft[s]) !== JSON.stringify(library.live[s]),
      )
    : [];
  return (
    <State of={list}>
      <div className="space-y-6">
        <section className={cn(panel, "p-6")}>
          <h2 className="font-semibold text-primary">Planned dates</h2>
          {list.data?.scheduled.length ? (
            <WaitingList items={list.data.scheduled} />
          ) : (
            <div className="mt-4">
              <Empty>Nothing is scheduled.</Empty>
            </div>
          )}
          <p className="mt-4 text-xs text-muted-foreground">
            A planned change goes live with the first visit to the website after its time.
          </p>
        </section>
        <section className={cn(panel, "p-6")}>
          <h2 className="font-semibold text-primary">Drafts</h2>
          {list.data?.drafts.length ? (
            <WaitingList items={list.data.drafts} />
          ) : (
            <div className="mt-4">
              <Empty>No text is waiting.</Empty>
            </div>
          )}
        </section>
        {images.length > 0 && (
          <section className={cn(panel, "space-y-3 p-6 text-sm")}>
            <h2 className="font-semibold text-primary">Images</h2>
            <p>
              {images.length} image {images.length === 1 ? "place was" : "places were"} changed and
              not published. They go live with the section or property they belong to.
            </p>
            {error && <Notice tone="error">{error}</Notice>}
            {can("media.publish") && (
              <Btn
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await api("publish", "POST");
                    await reloadLibrary();
                  })
                }
              >
                Publish all image changes now
              </Btn>
            )}
          </section>
        )}
      </div>
    </State>
  );
}
