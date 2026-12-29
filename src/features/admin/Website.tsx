import { useState } from "react";
import { ChevronRight, ExternalLink } from "lucide-react";
import { DOCS, PAGES, type DocKey } from "@/lib/cms/documents";
import { slotFor } from "@/lib/cms/slots";
import { useAdmin } from "./context";
import { EntryBar, StatusBadges, useEntry } from "./EntryEditor";
import { Form } from "./FieldEditor";
import { SlotField } from "./SlotField";
import { Btn, formatWhen, labelClass, Notice, panel, State, useAction, useLoad } from "./ui";
import { cn } from "@/lib/utils";
import { api } from "./api";

type DocState = {
  id: DocKey;
  updated_at: string;
  updated_by: string | null;
  published_at: string | null;
  published_by: string | null;
  publish_at: string | null;
  unpublish_at: string | null;
  changed: boolean;
};
type Overview = { docs: DocState[]; changedSlots: string[] };

/** Which image places belong to a section, by the first part of their name. */
const AREAS: Partial<Record<DocKey, string>> = {
  hero: "hero",
  gallery: "gallery",
  about: "about",
  domains: "category",
};
const slotsChanged = (id: DocKey, changed: string[]) =>
  changed.some((s) => s.split(".")[0] === AREAS[id] || DOCS[id].slots?.some((x) => x.id === s));

/** Pick a page, then a section. */
export function WebsitePages() {
  const { go } = useAdmin();
  const list = useLoad<Overview>("overview");
  const [page, setPage] = useState(PAGES[0]!.id);
  const current = PAGES.find((p) => p.id === page)!;
  const by = new Map(list.data?.docs.map((d) => [d.id, d]));
  const extra: DocKey[] = page === "home" ? ["layout", "business"] : [];
  const parts = [...current.sections, ...extra].filter((id) => by.has(id));
  return (
    <State of={list}>
      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <nav aria-label="Pages of the website" className="space-y-3">
          {PAGES.map((p) => {
            const ids = p.sections.filter((id) => by.has(id));
            const waiting = ids.filter(
              (id) => by.get(id)?.changed || slotsChanged(id, list.data?.changedSlots ?? []),
            ).length;
            const latest = ids
              .map((id) => by.get(id)!)
              .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
            return (
              <button
                key={p.id}
                type="button"
                aria-current={p.id === page ? "true" : undefined}
                onClick={() => setPage(p.id)}
                className={cn(
                  panel,
                  "block w-full cursor-pointer p-4 text-left hover:border-primary/50",
                  p.id === page && "border-primary",
                )}
              >
                <span className="block text-sm font-semibold text-primary">{p.name}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{p.route}</span>
                <span className="mt-2 block text-xs">
                  Published{waiting > 0 ? `, ${waiting} with draft changes` : ""}
                </span>
                {latest && (
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    Updated {formatWhen(latest.updated_at)}
                    {latest.updated_by ? ` by ${latest.updated_by}` : ""}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <section aria-label={current.name} className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold text-primary">Sections of {current.name}</h2>
            <span className="flex flex-wrap gap-2">
              {current.seo && by.has(current.seo) && (
                <Btn onClick={() => go("seo", current.seo!)}>Search and sharing settings</Btn>
              )}
              {page === "property" && <Btn onClick={() => go("properties")}>Open properties</Btn>}
              {page === "article" && <Btn onClick={() => go("articles")}>Open articles</Btn>}
              <a
                href="/"
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center gap-2 rounded-md border border-primary/25 px-4 text-sm font-medium text-primary hover:border-primary"
              >
                View <ExternalLink className="size-4" aria-hidden />
              </a>
            </span>
          </div>
          <ul className={cn(panel, "divide-y divide-border")}>
            {parts.map((id) => {
              const d = by.get(id)!;
              return (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => go("website", id)}
                    className="flex w-full cursor-pointer items-center gap-4 p-4 text-left hover:bg-muted"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-primary">
                        {DOCS[id].title}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {DOCS[id].where}
                      </span>
                    </span>
                    <span className="hidden sm:block">
                      <StatusBadges
                        entry={{ live: {}, publish_at: d.publish_at, unpublish_at: d.unpublish_at }}
                        changed={d.changed || slotsChanged(id, list.data?.changedSlots ?? [])}
                      />
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </State>
  );
}

/** One section: its texts, its images, and everything about publishing it. */
export function DocumentEditor({ id, back = true }: { id: DocKey; back?: boolean }) {
  const { can, go } = useAdmin();
  const doc = DOCS[id];
  const state = useEntry("documents", id);
  const { entry, value, setValue, error, load } = state;
  if (error) return <Notice tone="error">{error}</Notice>;
  if (!entry)
    return <State of={{ data: null, error: "", loading: true, reload: async () => undefined }} />;
  const edit = can(`${doc.perm}.edit`);
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        {back && (
          <button
            type="button"
            onClick={() => go("website")}
            className="cursor-pointer text-sm font-medium text-primary hover:underline"
          >
            Back to all sections
          </button>
        )}
        <h2 className="text-xl font-semibold text-primary">{doc.title}</h2>
        <p className="text-sm text-muted-foreground">Where it appears: {doc.where}.</p>
      </div>
      <EntryBar
        kind="documents"
        state={state}
        fields={doc.fields}
        permission={doc.perm}
        anchor={doc.anchor}
      />
      {doc.slots?.map((s) => (
        <SlotField
          key={s.id}
          slot={s.id}
          label={s.label}
          disabled={!edit}
          onSaved={() => void load(false)}
        />
      ))}
      {id.startsWith("seo.") && (
        <SharePreview
          title={String(value["ogTitle"] || value["title"] || value["defaultTitle"] || "")}
          description={String(
            value["ogDescription"] || value["description"] || value["defaultDescription"] || "",
          )}
          path="/"
        />
      )}
      <div className={cn(panel, "p-5 sm:p-6")}>
        <Form
          fields={doc.fields}
          value={value}
          live={entry.live}
          disabled={!edit}
          onChange={setValue}
          onImage={() => void load(false)}
        />
      </div>
      {id === "domains" && <CategoryPhotos />}
    </div>
  );
}

type Option = { id: string; name: string; active: boolean };
/** Domain cards come from the category list. Their photos are published here. */
export function CategoryPhotos() {
  const { can, library, reloadLibrary, go } = useAdmin();
  const list = useLoad<Option[]>("options/master:category");
  const { busy, error, run } = useAction();
  const changed = (library ? Object.keys({ ...library.draft, ...library.live }) : []).filter(
    (s) =>
      s.startsWith("category.") &&
      JSON.stringify(library?.draft[s]) !== JSON.stringify(library?.live[s]),
  );
  return (
    <section className={cn(panel, "space-y-4 p-5 sm:p-6")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-semibold text-primary">Domain cards</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Each property category is a card. It shows on the website once it has a published photo.
          </p>
        </div>
        <span className="flex flex-wrap gap-2">
          <Btn onClick={() => go("lists", "category")}>Edit categories</Btn>
          {changed.length > 0 && can("media.publish", "sections.publish", "categories.edit") && (
            <Btn
              kind="primary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await api("publish", "POST", { slots: changed });
                  await reloadLibrary();
                })
              }
            >
              Publish photos
            </Btn>
          )}
        </span>
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <State of={list}>
        <div className="grid gap-3 md:grid-cols-2">
          {list.data?.map((c) => (
            <SlotField key={c.id} slot={`category.${c.id}`} label={c.name} />
          ))}
        </div>
      </State>
    </section>
  );
}

/** How the page may look in a search result and in a shared link. Search engines decide the final form. */
export function SharePreview({
  title,
  description,
  path,
  slot,
}: {
  title: string;
  description: string;
  path: string;
  slot?: string;
}) {
  const { library } = useAdmin();
  const place = slot ? slotFor(slot) : undefined;
  const id = slot && library?.draft[slot]?.[0]?.mediaId;
  const image = id ? `/api/admin/file/${id}/full` : place?.builtIn[0]?.src;
  const host = typeof window === "undefined" ? "" : window.location.host;
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className={cn(panel, "min-w-0 p-5")}>
        <p className={labelClass}>In search results</p>
        <p className="mt-3 truncate text-xs text-slate-600">
          {host}
          {path}
        </p>
        <p className="mt-1 truncate text-lg text-[#1a0dab]">{title || "No title yet"}</p>
        <p className="mt-1 line-clamp-2 text-sm text-slate-600">
          {description || "No description yet"}
        </p>
      </div>
      <div className={cn(panel, "min-w-0 overflow-hidden")}>
        <p className={cn(labelClass, "p-5 pb-0")}>When shared</p>
        <div className="m-5 mt-3 overflow-hidden rounded-md border border-border">
          {image && <img src={image} alt="" className="aspect-[1.91/1] w-full object-cover" />}
          <div className="bg-muted p-3">
            <p className="truncate text-sm font-semibold">{title || "No title yet"}</p>
            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
