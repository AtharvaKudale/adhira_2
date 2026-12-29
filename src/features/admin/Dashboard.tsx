import { Link } from "@tanstack/react-router";
import { ArrowRight, History, Image, Images, PencilLine } from "lucide-react";
import { slotById, slots } from "@/lib/media/slots";
import type { Library, Revision } from "@/lib/media/types";
import { formatBytes } from "./api";
import { changedSlots, type SectionId } from "./sections";
import { formatWhen, panel } from "./ui";

const ACTIONS: [SectionId, string][] = [
  ["hero", "Change Hero Banners"],
  ["projects", "Update Project Photos & Plans"],
  ["gallery", "Edit the Homepage Gallery"],
  ["media", "Upload to the Media Library"],
  ["history", "Restore an Earlier Version"],
];

export const describeRevision = (r: Revision) =>
  Object.keys(r.placements)
    .map((id) => slotById.get(id))
    .map((s) => (s ? (s.section === "Properties" ? s.label : `${s.section} ${s.label}`) : "Other"))
    .join(", ") || "All original photos";

export function Dashboard({ library }: { library: Library }) {
  const changed = changedSlots(library).length;
  const own = slots.filter((s) => library.live[s.id]).length;
  const failed = library.assets.filter((a) => a.status === "failed").length;
  const metrics = [
    {
      label: "Website images",
      value: slots.length,
      sub: `${own} changed by you, ${slots.length - own} original`,
      icon: Images,
      to: "projects",
    },
    {
      label: "Unpublished changes",
      value: changed,
      sub: changed ? "Visitors can't see these yet" : "The website is up to date",
      icon: PencilLine,
      to: "history",
    },
    {
      label: "Media Library",
      value: library.assets.length,
      sub: failed
        ? `${failed} could not be converted`
        : `${formatBytes(library.usage.optimizedBytes)} of WebP files`,
      icon: Image,
      to: "media",
    },
    {
      label: "Saved versions",
      value: library.revisions.length,
      sub: "The last 20 are kept",
      icon: History,
      to: "history",
    },
  ] as const;

  return (
    <>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map(({ label, value, sub, icon: Icon, to }) => {
          const body = (
            <>
              <span className="flex items-center justify-between text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                {label}
                <Icon className="size-4 text-crimson" aria-hidden />
              </span>
              <span className="mt-3 block text-3xl font-bold text-primary tabular-nums">
                {value}
              </span>
              <span className="mt-1.5 block text-xs text-muted-foreground">{sub}</span>
            </>
          );
          return (
            <li key={label}>
              {label === "Unpublished changes" ? (
                <div className={`${panel} h-full p-5`}>{body}</div>
              ) : (
                <Link
                  to="/admin"
                  search={{ section: to }}
                  className={`${panel} block h-full p-5 transition-colors hover:border-primary/40`}
                >
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <div className="grid gap-6 lg:grid-cols-12">
        <section className={`${panel} min-w-0 p-6 lg:col-span-5`}>
          <h2 className="font-semibold text-primary">Quick Actions</h2>
          <ul className="mt-4 space-y-2.5">
            {ACTIONS.map(([section, label]) => (
              <li key={section}>
                <Link
                  to="/admin"
                  search={{ section }}
                  className="flex min-h-11 items-center justify-between gap-3 rounded-md border border-border px-4 text-sm font-medium hover:bg-secondary"
                >
                  {label}
                  <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className={`${panel} min-w-0 p-6 lg:col-span-7`}>
          <h2 className="font-semibold text-primary">Recent Activity</h2>
          {library.revisions.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Nothing published yet. Each time you publish, it is listed here.
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-border text-sm">
              {library.revisions.slice(0, 6).map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{describeRevision(r)}</p>
                    <p className="text-xs text-muted-foreground">Published by {r.by}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">{formatWhen(r.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
