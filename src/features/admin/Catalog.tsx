import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import {
  ARTICLE_FIELDS,
  AVAILABILITY,
  PROPERTY_FIELDS,
  PROPERTY_SEO_KEYS,
} from "@/lib/cms/catalog";
import type { Values } from "@/lib/cms/fields";
import { builtIn } from "@/lib/cms/slots";
import { cn } from "@/lib/utils";
import { api } from "./api";
import { useAdmin } from "./context";
import { EntryBar, StatusBadges, TextBtn, useEntry, type Entry } from "./EntryEditor";
import { Form, moved, RefSelect, RowButtons, Switch, WhenInput } from "./FieldEditor";
import { Files } from "./Files";
import { ImportButton } from "./ImportButton";
import { SlotField } from "./SlotField";
import {
  Badge,
  Btn,
  Download,
  Drawer,
  Empty,
  fieldClass,
  formatDate,
  formatWhen,
  labelClass,
  Notice,
  Pager,
  panel,
  State,
  Tabs,
  useAction,
  useConfirm,
  useLoad,
} from "./ui";
import { SharePreview } from "./Website";

type Row = Pick<Entry, "id" | "publish_at" | "unpublish_at" | "updated_at" | "updated_by"> & {
  status: NonNullable<Entry["status"]>;
  name: string;
  slug?: string;
  changed: boolean;
  availability: string;
  visible: boolean;
  featured: boolean;
  featured_now: boolean;
  featured_from: string | null;
  featured_until: string | null;
  place: string | null;
  category: string | null;
  type: string | null;
  cover: string | null;
  position: number;
};
type Catalog = "properties" | "articles";
const WORD = { properties: "property", articles: "article" } as const;
const SIZE = 25;

export function CatalogList({ kind }: { kind: Catalog }) {
  const { can, go } = useAdmin();
  const list = useLoad<{ items: Row[] }>(`content/${kind}`);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [availability, setAvailability] = useState("");
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("position");
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState("");
  const { busy, error, run } = useAction();
  const { confirm, dialog } = useConfirm();
  const categories = useLoad<{ id: string; name: string }[]>(
    kind === "properties" ? "options/master:category" : null,
  );
  const nameOf = (id: string | null) => categories.data?.find((c) => c.id === id)?.name ?? "";
  const one = WORD[kind];

  const shown = useMemo(() => {
    const text = q.trim().toLowerCase();
    const rows = (list.data?.items ?? []).filter(
      (r) =>
        (status ? r.status === status : r.status !== "trashed" && r.status !== "archived") &&
        (!availability || r.availability === availability) &&
        (!category || r.category === category) &&
        `${r.name} ${r.place ?? ""} ${r.slug ?? ""}`.toLowerCase().includes(text),
    );
    if (sort === "name") rows.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "updated") rows.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    if (sort === "status")
      rows.sort((a, b) => a.status.localeCompare(b.status) || a.position - b.position);
    return rows;
  }, [list.data, q, status, availability, category, sort]);
  const rows = shown.slice((page - 1) * SIZE, page * SIZE);
  const filter = (set: (v: string) => void) => (e: { target: { value: string } }) => {
    set(e.target.value);
    setPage(1);
    setPicked([]);
  };

  const actions = (
    status === "trashed"
      ? [["untrash", "Restore from trash", "delete"]]
      : status === "archived"
        ? [
            ["restore", "Restore", "archive"],
            ["trash", "Move to trash", "delete"],
          ]
        : [
            ["publish", "Publish", "publish"],
            ["unpublish", "Move to draft", "publish"],
            ["archive", "Archive", "archive"],
            ["trash", "Move to trash", "delete"],
          ]
  ).filter(([, , p]) => can(`${kind}.${p}`));
  const bulk = async (action: string, label: string) => {
    const yes = await confirm({
      title: `${label}: ${picked.length} selected`,
      text:
        action === "publish"
          ? "Visitors will see the present drafts straight away."
          : action === "unpublish" || action === "archive" || action === "trash"
            ? "Visitors will no longer see them. Nothing is lost, and enquiries stay connected."
            : "They come back as drafts.",
      action: label,
      danger: action === "trash",
    });
    if (yes === null) return;
    await run(async () => {
      const r = await api<{ done: number; failed: number; errors: string[] }>(
        `content/${kind}/bulk`,
        "POST",
        { ids: picked, action },
      );
      setPicked([]);
      await list.reload();
      setNote(`${r.done} done.${r.failed ? ` ${r.failed} not done: ${r.errors.join(" ")}` : ""}`);
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label={`Search ${kind}`}
          placeholder="Search"
          value={q}
          onChange={filter(setQ)}
          className={cn(fieldClass, "w-full sm:w-64")}
        />
        <select
          aria-label="Status"
          value={status}
          onChange={filter(setStatus)}
          className={cn(fieldClass, "w-auto")}
        >
          <option value="">All in use</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="scheduled">Scheduled</option>
          <option value="archived">Archived</option>
          <option value="trashed">Trash</option>
        </select>
        {kind === "properties" && (
          <>
            <select
              aria-label="Availability"
              value={availability}
              onChange={filter(setAvailability)}
              className={cn(fieldClass, "w-auto")}
            >
              <option value="">Any availability</option>
              {AVAILABILITY.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <select
              aria-label="Domain"
              value={category}
              onChange={filter(setCategory)}
              className={cn(fieldClass, "w-auto")}
            >
              <option value="">All domains</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </>
        )}
        <select
          aria-label="Sort by"
          value={sort}
          onChange={filter(setSort)}
          className={cn(fieldClass, "w-auto")}
        >
          <option value="position">Website order</option>
          <option value="name">Name</option>
          <option value="updated">Last edited</option>
          <option value="status">Status</option>
        </select>
        <span className="ml-auto flex flex-wrap gap-2">
          {kind === "properties" && can("properties.export") && (
            <Download path="export/properties">Export</Download>
          )}
          {kind === "properties" && can("properties.import") && (
            <ImportButton what="properties" onDone={list.reload} />
          )}
          {can(`${kind}.create`) && (
            <Btn kind="primary" onClick={() => setAdding(true)}>
              <Plus className="size-4" aria-hidden /> Add {one}
            </Btn>
          )}
        </span>
      </div>
      {picked.length > 0 && (
        <div className={cn(panel, "flex flex-wrap items-center gap-2 p-3 text-sm")}>
          <span className="mr-2 font-medium">{picked.length} selected</span>
          {actions.map(([a, label]) => (
            <Btn key={a} disabled={busy} onClick={() => void bulk(a!, label!)}>
              {label}
            </Btn>
          ))}
          {kind === "properties" && can("properties.export") && (
            <Download path={`export/properties?ids=${picked.map(encodeURIComponent).join(",")}`}>
              Export selected
            </Download>
          )}
          <TextBtn onClick={() => setPicked([])}>Clear</TextBtn>
        </div>
      )}
      {note && <Notice>{note}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <State of={list}>
        {shown.length === 0 ? (
          <Empty>
            {q || status || availability || category
              ? "Nothing matches."
              : `No ${kind} yet. Add one to get started.`}
          </Empty>
        ) : (
          <>
            <div className={cn(panel, "relative overflow-x-auto")}>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-muted text-xs text-muted-foreground">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all on this page"
                        checked={rows.length > 0 && rows.every((r) => picked.includes(r.id))}
                        onChange={(e) => setPicked(e.target.checked ? rows.map((r) => r.id) : [])}
                      />
                    </th>
                    <th className="px-4 py-3 font-semibold">
                      {kind === "properties" ? "Property" : "Article"}
                    </th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    {kind === "properties" && (
                      <>
                        <th className="hidden px-4 py-3 font-semibold md:table-cell">
                          Availability
                        </th>
                        <th className="hidden px-4 py-3 font-semibold lg:table-cell">Domain</th>
                      </>
                    )}
                    <th className="hidden px-4 py-3 font-semibold md:table-cell">Edited</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="hover:bg-muted">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select ${r.name}`}
                          checked={picked.includes(r.id)}
                          onChange={(e) =>
                            setPicked(
                              e.target.checked
                                ? [...picked, r.id]
                                : picked.filter((x) => x !== r.id),
                            )
                          }
                        />
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => go(kind, r.id)}
                          className="flex cursor-pointer items-center gap-3 text-left font-medium text-primary hover:underline"
                        >
                          {kind === "properties" && <Thumb row={r} />}
                          <span>
                            {r.name}
                            {r.place && (
                              <span className="block text-xs font-normal text-muted-foreground">
                                {r.place}
                              </span>
                            )}
                          </span>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadges entry={{ ...r, live: null }} changed={r.changed} />
                        {kind === "properties" && r.status === "published" && !r.visible && (
                          <span className="mt-1 block text-xs text-amber-800">
                            Hidden from visitors
                          </span>
                        )}
                      </td>
                      {kind === "properties" && (
                        <>
                          <td className="hidden px-4 py-3 md:table-cell">{r.availability}</td>
                          <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">
                            {nameOf(r.category)}
                          </td>
                        </>
                      )}
                      <td className="hidden px-4 py-3 text-xs text-muted-foreground md:table-cell">
                        {formatDate(r.updated_at)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager page={page} size={SIZE} total={shown.length} onPage={setPage} />
          </>
        )}
      </State>
      {adding && (
        <AddEntry kind={kind} items={list.data?.items ?? []} onClose={() => setAdding(false)} />
      )}
      {dialog}
    </div>
  );
}

function Thumb({ row }: { row: Pick<Row, "id" | "cover"> }) {
  const src = useCover(row);
  return src ? (
    <img
      src={src}
      alt=""
      loading="lazy"
      className="h-11 w-16 shrink-0 rounded-md bg-secondary object-cover"
    />
  ) : (
    <span className="h-11 w-16 shrink-0 rounded-md bg-secondary" />
  );
}
function useCover(row: Pick<Row, "id" | "cover">) {
  const { library } = useAdmin();
  const asset = library?.assets.find((a) => a.id === row.cover);
  if (asset) return `/api/admin/file/${asset.id}/${asset.variants[0]?.width ?? "full"}`;
  return builtIn(`project.${row.id}.cover`)[0]?.src;
}

export function AddEntry({
  kind,
  items,
  from,
  onClose,
}: {
  kind: Catalog;
  items: { id: string; name: string }[];
  from?: string;
  onClose: () => void;
}) {
  const { go } = useAdmin();
  const [name, setName] = useState("");
  const [copy, setCopy] = useState(from ?? "");
  const { busy, error, run } = useAction();
  return (
    <Drawer
      title={`Add ${WORD[kind] === "article" ? "an article" : "a property"}`}
      hint="It starts as a draft. Only staff can see it until you publish."
      onClose={onClose}
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            const made = await api<{ id: string }>(`content/${kind}`, "POST", {
              name,
              ...(copy ? { from: copy } : {}),
            });
            onClose();
            go(kind, made.id);
          });
        }}
      >
        <label className={labelClass}>
          {kind === "properties" ? "Property title" : "Article title"}
          <input
            autoFocus
            required
            minLength={2}
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
          />
        </label>
        <label className={labelClass}>
          Start from a copy
          <select
            value={copy}
            onChange={(e) => setCopy(e.target.value)}
            className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
          >
            <option value="">No, start empty</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        {error && <Notice tone="error">{error}</Notice>}
        <Btn kind="primary" type="submit" disabled={busy}>
          {busy ? "Adding…" : "Add and continue"}
        </Btn>
      </form>
    </Drawer>
  );
}

const PROPERTY_TABS = [
  ...[...new Set(PROPERTY_FIELDS.map((f) => f.group!))].map((g) => [g, g] as const),
  ["Documents", "Documents"],
  ["Settings", "Visibility and people"],
] as const;

export function CatalogEditor({ kind, id }: { kind: Catalog; id: string }) {
  const { can, go } = useAdmin();
  const state = useEntry(kind, id);
  const [tab, setTab] = useState<string>("Basic");
  const [copying, setCopying] = useState(false);
  const { confirm, dialog } = useConfirm();
  const { error, run } = useAction();
  const { entry, value, setValue, load } = state;
  const fields = kind === "properties" ? PROPERTY_FIELDS : ARTICLE_FIELDS;
  const back = (
    <button
      type="button"
      onClick={() => go(kind)}
      className="cursor-pointer text-sm font-medium text-primary hover:underline"
    >
      Back to {kind}
    </button>
  );
  if (state.error)
    return (
      <div className="space-y-4">
        {back}
        <Notice tone="error">{state.error}</Notice>
      </div>
    );
  if (!entry)
    return <State of={{ data: null, error: "", loading: true, reload: async () => undefined }} />;
  const locked = entry.status === "archived" || entry.status === "trashed";
  const edit = can(`${kind}.edit`) && !locked;
  const seo = kind === "properties" && can("propertySeo.edit") && !locked;
  const name = String(value["name"] ?? value["title"] ?? entry.name ?? "");
  const live = entry.status === "published";

  const act = async (action: string, q: Parameters<typeof confirm>[0]) => {
    const typed = await confirm(q);
    if (typed === null) return;
    await run(async () => {
      await api(
        `content/${kind}/${id}/${action}`,
        "POST",
        action === "purge" ? { confirm: typed } : {},
      );
      if (action === "purge") go(kind);
      else await load();
    });
  };
  const extra = (
    <>
      {live && kind === "properties" && entry.visible && (
        <a
          href={`/?project=${String(entry.live?.["slug"])}`}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          Open on website
        </a>
      )}
      {can(`${kind}.create`) && <TextBtn onClick={() => setCopying(true)}>Duplicate</TextBtn>}
      {live && can(`${kind}.publish`) && (
        <TextBtn
          onClick={() =>
            void act("unpublish", {
              title: `Move ${name} back to draft?`,
              text: "Visitors will no longer see it and its link stops working. Enquiries and images are kept, and you can publish it again.",
              action: "Move to draft",
            })
          }
        >
          Move to draft
        </TextBtn>
      )}
      {!locked && can(`${kind}.archive`) && (
        <TextBtn
          onClick={() =>
            void act("archive", {
              title: `Archive ${name}?`,
              text: "It leaves the website and the main list. You can restore it.",
              action: "Archive",
            })
          }
        >
          Archive
        </TextBtn>
      )}
      {entry.status === "archived" && can(`${kind}.archive`) && (
        <TextBtn
          onClick={() =>
            void act("restore", {
              title: `Restore ${name}?`,
              text: "It comes back as a draft.",
              action: "Restore",
            })
          }
        >
          Restore
        </TextBtn>
      )}
      {entry.status !== "trashed" && can(`${kind}.delete`) && (
        <TextBtn
          danger
          onClick={() =>
            void act("trash", {
              title: `Move ${name} to the trash?`,
              text: "It leaves the website. You can restore it from the trash.",
              action: "Move to trash",
              danger: true,
            })
          }
        >
          Move to trash
        </TextBtn>
      )}
      {entry.status === "trashed" && can(`${kind}.delete`) && (
        <TextBtn
          onClick={() =>
            void act("untrash", {
              title: `Restore ${name}?`,
              text: "It comes back as a draft.",
              action: "Restore",
            })
          }
        >
          Restore
        </TextBtn>
      )}
      {entry.status === "trashed" && can(`${kind}.purge`) && (
        <TextBtn
          danger
          onClick={() =>
            void act("purge", {
              title: "Delete forever?",
              text: "The text, history and image choices of this entry are removed. This can't be undone.",
              action: "Delete forever",
              danger: true,
              type: entry.name ?? name,
            })
          }
        >
          Delete forever
        </TextBtn>
      )}
    </>
  );
  const own = fields.filter((f) => kind === "articles" || f.group === tab);
  return (
    <div className="space-y-6">
      <div>
        {back}
        <h2 className="mt-1 text-xl font-semibold text-primary">{name || "Untitled"}</h2>
      </div>
      <EntryBar
        kind={kind}
        state={state}
        fields={fields}
        permission={kind}
        mayEdit={edit || seo}
        extra={extra}
        {...(kind === "articles" ? { anchor: "blogs" } : {})}
      />
      {error && <Notice tone="error">{error}</Notice>}
      {locked && <Notice>Restore it before editing.</Notice>}
      {kind === "properties" && (
        <Tabs
          label="Parts of the property"
          tabs={PROPERTY_TABS as readonly (readonly [string, string])[]}
          value={tab}
          onChange={setTab}
        />
      )}
      {tab === "Media" && kind === "properties" && (
        <div className="space-y-3">
          <SlotField
            slot={`project.${id}.cover`}
            label="Cover photo"
            disabled={!edit}
            onSaved={() => void load(false)}
          />
          <SlotField
            slot={`project.${id}.extras`}
            label="Gallery, floor plans and maps"
            disabled={!edit}
            onSaved={() => void load(false)}
          />
          <SlotField
            slot={`project.${id}.thumb`}
            label="Thumbnail for lists (optional)"
            disabled={!edit}
            onSaved={() => void load(false)}
          />
        </div>
      )}
      {tab === "SEO" && kind === "properties" && (
        <>
          <SharePreview
            title={String(value["ogTitle"] || value["seoTitle"] || name)}
            description={String(
              value["ogDescription"] || value["seoDescription"] || value["tagline"] || "",
            )}
            path={`/?project=${String(value["slug"])}`}
            slot={`project.${id}.cover`}
          />
          <SlotField
            slot={`project.${id}.social`}
            label="Image for shared links (optional)"
            disabled={!edit}
            onSaved={() => void load(false)}
          />
        </>
      )}
      {own.length > 0 && (
        <div className={cn(panel, "p-5 sm:p-6")}>
          <Form
            fields={own}
            value={value}
            live={entry.live}
            heading={false}
            disabled={(f) => !(edit || (seo && PROPERTY_SEO_KEYS.includes(f.key)))}
            onChange={(v: Values) => setValue(v)}
          />
        </div>
      )}
      {tab === "Documents" && kind === "properties" && (
        <Files
          owner="property"
          id={id}
          canAdd={can("documents.create")}
          canRemove={can("documents.delete")}
        />
      )}
      {tab === "Settings" && kind === "properties" && (
        <Flags entry={entry} disabled={!edit} onSaved={() => load(false)} />
      )}
      {copying && (
        <AddEntry kind={kind} from={id} items={[{ id, name }]} onClose={() => setCopying(false)} />
      )}
      {dialog}
    </div>
  );
}

/** These take effect at once and are kept apart from the draft. */
function Flags({
  entry,
  disabled,
  onSaved,
}: {
  entry: Entry;
  disabled: boolean;
  onSaved: () => Promise<void>;
}) {
  const { can } = useAdmin();
  const { busy, error, run } = useAction();
  const [now, setNow] = useState(entry);
  const publish = can("properties.publish");
  const set = (change: Partial<Entry>) =>
    void run(async () => {
      setNow(await api<Entry>(`content/properties/${entry.id}`, "PATCH", change));
      await onSaved();
    });
  return (
    <div className={cn(panel, "space-y-6 p-5 sm:p-6")}>
      <p className="text-sm text-muted-foreground">
        Changes here apply straight away. They don't wait for publishing.
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="grid gap-6 sm:grid-cols-2">
        <label className={labelClass}>
          Availability
          <select
            disabled={disabled || busy}
            value={now.availability}
            onChange={(e) => set({ availability: e.target.value })}
            className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
          >
            {AVAILABILITY.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <div>
          <span className={cn(labelClass, "mb-1.5")}>Property manager</span>
          <RefSelect
            from="users"
            label="Property manager"
            value={now.manager_id ?? null}
            disabled={disabled || busy}
            onChange={(v) => set({ manager_id: v })}
          />
        </div>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <Switch
            label="Show to visitors when published"
            checked={now.visible === true}
            disabled={disabled || busy || !publish}
            onChange={(v) => set({ visible: v })}
          />
          Show to visitors when published
        </label>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <Switch
            label="Featured: listed first"
            checked={now.featured === true}
            disabled={disabled || busy || !publish}
            onChange={(v) => set({ featured: v })}
          />
          Featured: listed first
        </label>
        {now.featured && (
          <>
            <label className={labelClass}>
              Featured from
              <WhenInput
                disabled={disabled || !publish}
                value={now.featured_from ?? null}
                onChange={(v) => set({ featured_from: v })}
                className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
              />
            </label>
            <label className={labelClass}>
              Featured until
              <WhenInput
                disabled={disabled || !publish}
                value={now.featured_until ?? null}
                onChange={(v) => set({ featured_until: v })}
                className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
              />
            </label>
          </>
        )}
      </div>
    </div>
  );
}

/** Order of the cards on the homepage. Featured ones are always first. */
export function FeaturedOrder() {
  const { can, go } = useAdmin();
  const list = useLoad<{ items: Row[] }>("content/properties");
  const { busy, error, run } = useAction();
  const publish = can("properties.publish");
  const rows = (list.data?.items ?? []).filter((r) => r.status === "published");
  const groups = [
    ["Featured", rows.filter((r) => r.featured_now)],
    ["The rest", rows.filter((r) => !r.featured_now)],
  ] as const;
  const save = (next: Row[], group: string) =>
    void run(async () => {
      const [first, second] = [
        group === "Featured" ? next : groups[0][1],
        group === "Featured" ? groups[1][1] : next,
      ];
      await api("content/properties/order", "POST", {
        ids: [...first, ...second].map((r) => r.id),
      });
      await list.reload();
    });
  return (
    <div className="space-y-5">
      <p className="text-sm">
        Featured properties come first, then the rest in this order. Only published properties are
        listed. How many are shown is set in the Projects section.{" "}
        <TextBtn onClick={() => go("website", "projects")}>Open the Projects section</TextBtn>
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      <State of={list}>
        {groups.map(([title, items]) => (
          <section key={title} aria-label={title} className="space-y-3">
            <h2 className="font-semibold text-primary">{title}</h2>
            {items.length === 0 ? (
              <Empty>
                {title === "Featured" ? "No property is featured now." : "Nothing here."}
              </Empty>
            ) : (
              <ol className={cn(panel, "divide-y divide-border")}>
                {items.map((r, i) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-4 p-3 text-sm">
                    <Thumb row={r} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium text-primary">{r.name}</span>
                      <span className="text-xs text-muted-foreground">
                        {r.place}
                        {r.featured_until && `, featured until ${formatWhen(r.featured_until)}`}
                      </span>
                    </span>
                    {!r.visible && <Badge tone="amber">Hidden</Badge>}
                    {publish && (
                      <>
                        <Btn
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await api(`content/properties/${r.id}`, "PATCH", {
                                featured: !r.featured_now,
                                ...(r.featured_now
                                  ? {}
                                  : { featured_from: null, featured_until: null }),
                              });
                              await list.reload();
                            })
                          }
                        >
                          {r.featured_now ? "Stop featuring" : "Feature"}
                        </Btn>
                        <RowButtons
                          index={i}
                          count={items.length}
                          name={r.name}
                          onMove={(by) => save(moved([...items], i, by), title)}
                        />
                      </>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>
        ))}
      </State>
    </div>
  );
}
