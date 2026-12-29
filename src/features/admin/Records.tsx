import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { MASTER, type MasterKind } from "@/lib/cms/catalog";
import { emptyValues, type Values } from "@/lib/cms/fields";
import { RECORDS, type Column, type ResourceDef } from "@/lib/cms/resources";
import { cn } from "@/lib/utils";
import { api, ApiError } from "./api";
import { mayLeave, useAdmin, useDirty } from "./context";
import { TextBtn } from "./EntryEditor";
import { Form, moved, RefSelect, RowButtons } from "./FieldEditor";
import { Files } from "./Files";
import { ImportButton } from "./ImportButton";
import {
  Badge,
  Btn,
  Download,
  Drawer,
  Empty,
  fieldClass,
  formatDate,
  formatWhen,
  Notice,
  Pager,
  panel,
  rupees,
  State,
  useAction,
  useConfirm,
  useDebounced,
  useLoad,
  type Tone,
} from "./ui";
import { CategoryPhotos } from "./Website";

export type Row = Values & { id: string; version: number };
export type Page = {
  items: Row[];
  total: number;
  page: number;
  size: number;
  names: Record<string, string>;
};

const TONES: Record<string, Tone> = {
  "New Enquiry": "blue",
  Qualified: "blue",
  "Site Visit Scheduled": "blue",
  Booked: "green",
  Converted: "green",
  Completed: "green",
  Active: "green",
  Paid: "green",
  Approved: "green",
  Confirmed: "green",
  Yes: "green",
  Lost: "red",
  Cancelled: "red",
  Rejected: "red",
  "No-show": "red",
  Urgent: "red",
  High: "amber",
  Negotiation: "amber",
  "Booking Pending": "amber",
  Pending: "amber",
};
export function Cell({
  column: c,
  row,
  names,
}: {
  column: Column;
  row: Values;
  names: Record<string, string>;
}) {
  const v = row[c.key];
  if (c.kind === "badge") {
    const text = typeof v === "boolean" ? (v ? "Yes" : "No") : String(v ?? "");
    return text ? <Badge tone={TONES[text] ?? "grey"}>{text}</Badge> : null;
  }
  if (v === null || v === undefined || v === "")
    return <span className="text-muted-foreground">–</span>;
  if (c.kind === "ref") return <>{names[v as string] ?? "–"}</>;
  if (c.kind === "date") return <>{formatDate(v as string)}</>;
  if (c.kind === "datetime") return <>{formatWhen(v as string)}</>;
  if (c.kind === "money") return <span className="tabular-nums">{rupees(Number(v))}</span>;
  return <>{String(v)}</>;
}

/** Starting values of a new record. */
function startValues(d: ResourceDef, me: string): Values {
  const out = emptyValues(d.fields);
  for (const f of d.fields)
    if (f.kind === "select" && f.required) out[f.key] = f.options?.[0] ?? "";
  const more: Record<string, Values> = {
    leads: { priority: "Medium", source: "Phone call" },
    tasks: { priority: "Medium", assigned_to: me },
    visits: { minutes: 60 },
  };
  if ("active" in out) out["active"] = true;
  const extra = more[d.key] ?? {};
  for (const [k, v] of Object.entries(extra)) {
    const f = d.fields.find((x) => x.key === k);
    if (f && (f.kind !== "select" || f.options?.includes(v as string))) out[k] = v;
  }
  return out;
}

/** The form of one record, used in a side panel and inside a person's page. */
export function RecordForm({
  type,
  id,
  preset,
  onSaved,
  onRemoved,
  only,
  unsaved,
}: {
  type: string;
  id: string | null;
  preset?: Values;
  onSaved: (row: Row) => void;
  onRemoved?: () => void;
  /** Limits the form to these fields. */
  only?: string[];
  /** Tells a side panel whether closing it would lose something. */
  unsaved?: RefObject<boolean>;
}) {
  const d = RECORDS[type]!;
  const { user, can } = useAdmin();
  const found = useLoad<Row>(id ? `data/${type}/${id}` : null);
  const fresh = useMemo(
    () => ({ ...startValues(d, can(`${d.perm}.assign`) || !d.owner ? user.id : ""), ...preset }),
    [d, preset, user.id, can],
  );
  const [value, setValue] = useState<Values | null>(id ? null : fresh);
  const { busy, error, run, setError } = useAction();
  const { confirm, dialog } = useConfirm();
  const row = found.data;
  const fields = useMemo(() => d.fields.filter((f) => !only || only.includes(f.key)), [d, only]);
  const base = useMemo(() => {
    if (!row) return null;
    const out: Values = {};
    for (const f of d.fields)
      out[f.key] = row[f.key] ?? (f.key === "kind" ? "" : emptyValues([f])[f.key]);
    if (type === "commissions" && row["basis"] === "Fixed") out["fixed"] = row["amount"];
    if (type === "redirects") out["kind"] = String(row["kind"]);
    return out;
  }, [row, d, type]);
  useEffect(() => {
    if (base) setValue(base);
  }, [base]);
  const start = id ? base : fresh;
  const dirty = Boolean(value && start && JSON.stringify(value) !== JSON.stringify(start));
  const settled = useDirty(dirty);
  if (unsaved) unsaved.current = dirty;

  if (id && (!row || !value)) return <State of={found} />;
  if (!value) return null;
  const edit = can(`${d.perm}.${id ? "edit" : "create"}`) && !row?.["deleted_at"];
  const clean = (v: Values) => {
    const out = { ...v };
    for (const f of fields) if (f.kind === "ref" && out[f.key] === "") out[f.key] = null;
    return Object.fromEntries(
      Object.entries(out).filter(
        ([k, x]) =>
          fields.some((f) => f.key === k) &&
          (!id || JSON.stringify(x) !== JSON.stringify(base?.[k])),
      ),
    );
  };
  const save = async (force = false): Promise<void> => {
    let clash = "";
    await run(async () => {
      try {
        const body = { data: clean(value), force };
        const saved = id
          ? await api<Row>(`data/${type}/${id}`, "PUT", { ...body, version: row!.version })
          : await api<Row>(`data/${type}`, "POST", body);
        settled();
        if (id) await found.reload();
        onSaved(saved);
      } catch (e) {
        if (e instanceof ApiError && e.status === 422) clash = e.message;
        else throw e;
      }
    });
    if (
      clash &&
      (await confirm({ title: "The times overlap", text: clash, action: "Save anyway" })) !== null
    )
      await save(true);
  };
  const act = async (action: string, ask: Parameters<typeof confirm>[0]) => {
    const typed = await confirm(ask);
    if (typed === null) return;
    const done = await run(() =>
      api(`data/${type}/${id}/${action}`, "POST", action === "purge" ? { confirm: typed } : {}),
    );
    if (!done) return;
    settled();
    onRemoved?.();
  };
  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        void save();
      }}
    >
      {row?.["deleted_at"] ? (
        <Notice>This {d.one} is in the trash. Restore it before editing.</Notice>
      ) : null}
      <Form fields={fields} value={value} onChange={setValue} disabled={!edit} />
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap items-center gap-4 border-t border-border pt-5">
        {edit && (
          <Btn kind="primary" type="submit" disabled={busy || (Boolean(id) && !dirty)}>
            {busy ? "Saving…" : id ? "Save changes" : `Add ${d.one}`}
          </Btn>
        )}
        {id && row && onRemoved && (
          <span className="ml-auto flex flex-wrap gap-4 text-sm">
            {d.table !== "redirects" &&
              !row["deleted_at"] &&
              !row["archived_at"] &&
              can(`${d.perm}.archive`) && (
                <TextBtn
                  onClick={() =>
                    void act("archive", {
                      title: `Archive this ${d.one}?`,
                      text: "It leaves the main list. You can restore it.",
                      action: "Archive",
                    })
                  }
                >
                  Archive
                </TextBtn>
              )}
            {Boolean(row["archived_at"]) && !row["deleted_at"] && can(`${d.perm}.archive`) && (
              <TextBtn
                onClick={() =>
                  void act("restore", {
                    title: `Restore this ${d.one}?`,
                    text: "It comes back to the main list.",
                    action: "Restore",
                  })
                }
              >
                Restore
              </TextBtn>
            )}
            {!row["deleted_at"] && can(`${d.perm}.delete`) && (
              <TextBtn
                danger
                onClick={() =>
                  void act("trash", {
                    title: `Move this ${d.one} to the trash?`,
                    text: "You can restore it from the trash.",
                    action: "Move to trash",
                    danger: true,
                  })
                }
              >
                Move to trash
              </TextBtn>
            )}
            {Boolean(row["deleted_at"]) && can(`${d.perm}.delete`) && (
              <TextBtn
                onClick={() =>
                  void act("untrash", {
                    title: `Restore this ${d.one}?`,
                    text: "It comes back to the main list.",
                    action: "Restore",
                  })
                }
              >
                Restore
              </TextBtn>
            )}
            {Boolean(row["deleted_at"]) && can(`${d.perm}.purge`) && (
              <TextBtn
                danger
                onClick={() =>
                  void act("purge", {
                    title: "Delete forever?",
                    text: "This can't be undone.",
                    action: "Delete forever",
                    danger: true,
                    type: "DELETE",
                  })
                }
              >
                Delete forever
              </TextBtn>
            )}
          </span>
        )}
      </div>
      {dialog}
    </form>
  );
}

const show = [
  ["active", "In use"],
  ["archived", "Archived"],
  ["trash", "Trash"],
] as const;

/** Search, filters, sorting, pages, bulk actions and export for any kind of record. */
export function RecordList({
  type,
  openId = "",
  preset,
}: {
  type: string;
  openId?: string;
  preset?: Values;
}) {
  const d = RECORDS[type]!;
  const { can, go } = useAdmin();
  const person = type === "leads" || type === "customers";
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [which, setWhich] = useState<(typeof show)[number][0]>("active");
  const [sort, setSort] = useState<[string, "asc" | "desc"]>(d.sort);
  const [page, setPage] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(openId || null);
  const [adding, setAdding] = useState(false);
  const [note, setNote] = useState("");
  const [assign, setAssign] = useState<string | null>(null);
  const text = useDebounced(q);
  const { busy, error, run } = useAction();
  const { confirm, dialog } = useConfirm();
  useEffect(() => setOpen(openId || null), [openId]);
  const ordered = type.startsWith("master:");

  const query = new URLSearchParams({
    q: text,
    show: which,
    sort: sort[0],
    dir: sort[1],
    page: String(page),
    size: ordered ? "200" : "25",
  });
  for (const [k, v] of Object.entries(filters)) if (v) query.set(`f.${k}`, v);
  const list = useLoad<Page>(`data/${type}?${query}`);
  const rows = list.data?.items ?? [];
  const reset = () => {
    setPage(1);
    setPicked([]);
  };
  const bulk = (action: string, value?: string | null) =>
    run(async () => {
      const r = await api<{ done: number; failed: number; errors: string[] }>(
        `data/${type}/bulk`,
        "POST",
        { ids: picked, action, ...(value === undefined ? {} : { value }) },
      );
      setPicked([]);
      setAssign(null);
      await list.reload();
      setNote(`${r.done} done.${r.failed ? ` ${r.failed} not done: ${r.errors.join(" ")}` : ""}`);
    });
  const bulkButtons = (
    which === "trash"
      ? [["untrash", "Restore", "delete"]]
      : which === "archived"
        ? [
            ["restore", "Restore", "archive"],
            ["trash", "Move to trash", "delete"],
          ]
        : [
            ["archive", "Archive", "archive"],
            ["trash", "Move to trash", "delete"],
          ]
  ).filter(([, , p]) => can(`${d.perm}.${p}`) && !(type === "redirects" && p === "archive"));
  const openRow = (id: string) => (person ? go(type as "leads", id) : setOpen(id));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label={`Search ${d.title}`}
          placeholder="Search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            reset();
          }}
          className={cn(fieldClass, "w-full sm:w-56")}
        />
        {d.filters.map((f) =>
          f.options ? (
            <select
              key={f.key}
              aria-label={f.label}
              value={filters[f.key] ?? ""}
              onChange={(e) => {
                setFilters({ ...filters, [f.key]: e.target.value });
                reset();
              }}
              className={cn(fieldClass, "w-auto")}
            >
              <option value="">{f.label}: any</option>
              {f.options.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          ) : (
            (f.from !== "properties" || can("properties.view")) && (
              <div key={f.key} className="w-48">
                <RefSelect
                  from={f.from!}
                  label={f.label}
                  none={`${f.label}: any`}
                  value={filters[f.key] || null}
                  onChange={(v) => {
                    setFilters({ ...filters, [f.key]: v ?? "" });
                    reset();
                  }}
                />
              </div>
            )
          ),
        )}
        <select
          aria-label="Show"
          value={which}
          onChange={(e) => {
            setWhich(e.target.value as typeof which);
            reset();
          }}
          className={cn(fieldClass, "w-auto")}
        >
          {show
            .filter(([k]) => k !== "archived" || type !== "redirects")
            .map(([k, name]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
        </select>
        <span className="ml-auto flex flex-wrap gap-2">
          {can(`${d.perm}.export`) && (
            <Download path={`export/${encodeURIComponent(type)}?${query}`}>Export</Download>
          )}
          {type === "leads" && can("leads.import") && (
            <ImportButton what="leads" onDone={list.reload} />
          )}
          {can(`${d.perm}.create`) && (
            <Btn kind="primary" onClick={() => setAdding(true)}>
              <Plus className="size-4" aria-hidden /> Add {d.one}
            </Btn>
          )}
        </span>
      </div>
      {picked.length > 0 && (
        <div className={cn(panel, "flex flex-wrap items-center gap-2 p-3 text-sm")}>
          <span className="mr-2 font-medium">{picked.length} selected</span>
          {d.owner && which === "active" && can(`${d.perm}.assign`) && type !== "commissions" && (
            <span className="flex items-center gap-2">
              <span className="w-48">
                <RefSelect
                  from="users"
                  label="Assign to"
                  none="Assign to"
                  value={assign}
                  onChange={setAssign}
                />
              </span>
              <Btn disabled={busy || !assign} onClick={() => void bulk("assign", assign)}>
                Assign
              </Btn>
            </span>
          )}
          {bulkButtons.map(([a, label]) => (
            <Btn
              key={a}
              disabled={busy}
              onClick={() =>
                void confirm({
                  title: `${label}: ${picked.length} selected`,
                  text:
                    a === "trash"
                      ? "You can restore them from the trash."
                      : "You can undo this later.",
                  action: label!,
                  danger: a === "trash",
                }).then((yes) => yes !== null && bulk(a!))
              }
            >
              {label}
            </Btn>
          ))}
          {can(`${d.perm}.export`) && (
            <Download
              path={`export/${encodeURIComponent(type)}?show=${which}&ids=${picked.map(encodeURIComponent).join(",")}`}
            >
              Export selected
            </Download>
          )}
          <TextBtn onClick={() => setPicked([])}>Clear</TextBtn>
        </div>
      )}
      {note && <Notice>{note}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      <State of={list}>
        {rows.length === 0 ? (
          <Empty>
            {text || Object.values(filters).some(Boolean) || which !== "active"
              ? "Nothing matches."
              : `No ${d.title.toLowerCase()} yet.`}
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
                        checked={rows.every((r) => picked.includes(r.id))}
                        onChange={(e) => setPicked(e.target.checked ? rows.map((r) => r.id) : [])}
                      />
                    </th>
                    {d.columns.map((c) => (
                      <th
                        key={c.key}
                        aria-sort={
                          sort[0] === c.key
                            ? sort[1] === "asc"
                              ? "ascending"
                              : "descending"
                            : undefined
                        }
                        className="px-4 py-3 font-semibold whitespace-nowrap"
                      >
                        {c.kind === "ref" || c.key === "used" ? (
                          c.label
                        ) : (
                          <button
                            type="button"
                            className="inline-flex cursor-pointer items-center gap-1 hover:text-primary"
                            onClick={() => {
                              setSort([
                                c.key,
                                sort[0] === c.key && sort[1] === "asc" ? "desc" : "asc",
                              ]);
                              reset();
                            }}
                          >
                            {c.label}
                            {sort[0] === c.key &&
                              (sort[1] === "asc" ? (
                                <ArrowUp className="size-3" aria-hidden />
                              ) : (
                                <ArrowDown className="size-3" aria-hidden />
                              ))}
                          </button>
                        )}
                      </th>
                    ))}
                    {ordered && <th className="px-4 py-3 font-semibold">Order</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r, i) => (
                    <tr key={r.id} className="hover:bg-muted">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label="Select this row"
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
                      {d.columns.map((c, n) => (
                        <td key={c.key} className={cn("px-4 py-3", !c.wide && "whitespace-nowrap")}>
                          {n === 0 ? (
                            <button
                              type="button"
                              onClick={() => openRow(r.id)}
                              className="cursor-pointer text-left font-medium text-primary hover:underline"
                            >
                              <Cell column={c} row={r} names={list.data?.names ?? {}} />
                            </button>
                          ) : (
                            <Cell column={c} row={r} names={list.data?.names ?? {}} />
                          )}
                        </td>
                      ))}
                      {ordered && (
                        <td className="px-4 py-2">
                          {which === "active" &&
                            !text &&
                            sort[0] === "position" &&
                            can(`${d.perm}.edit`) && (
                              <RowButtons
                                index={i}
                                count={rows.length}
                                name={String(r["name"])}
                                onMove={(by) =>
                                  void run(async () => {
                                    await api(`data/${type}/order`, "POST", {
                                      ids: moved(rows, i, by).map((x) => x.id),
                                    });
                                    await list.reload();
                                  })
                                }
                              />
                            )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager
              page={list.data!.page}
              size={list.data!.size}
              total={list.data!.total}
              onPage={(p) => {
                setPage(p);
                setPicked([]);
              }}
            />
          </>
        )}
      </State>
      {(adding || open) && (
        <RecordDrawer
          type={type}
          id={adding ? null : open}
          {...(preset ? { preset } : {})}
          onClose={() => {
            setAdding(false);
            setOpen(null);
          }}
          onChanged={(row, made) => {
            void list.reload();
            if (made && person) go(type as "leads", row.id);
          }}
        />
      )}
      {dialog}
    </div>
  );
}

export function RecordDrawer({
  type,
  id,
  preset,
  onClose,
  onChanged,
}: {
  type: string;
  id: string | null;
  preset?: Values;
  onClose: () => void;
  onChanged: (row: Row, made: boolean) => void;
}) {
  const d = RECORDS[type]!;
  const { can } = useAdmin();
  const unsaved = useRef(false);
  return (
    <Drawer
      title={id ? `Edit ${d.one}` : `Add ${d.one}`}
      hint={d.hint}
      onClose={() => mayLeave(unsaved.current) && onClose()}
    >
      <RecordForm
        unsaved={unsaved}
        type={type}
        id={id}
        {...(preset ? { preset } : {})}
        onSaved={(row) => {
          onChanged(row, !id);
          onClose();
        }}
        onRemoved={() => {
          onChanged({ id: id ?? "", version: 0 }, false);
          onClose();
        }}
      />
      {type === "deals" && id && (
        <>
          <DealHistory id={id} />
          <Files owner="deal" id={id} canAdd={can("deals.edit")} canRemove={can("deals.edit")} />
        </>
      )}
    </Drawer>
  );
}

type Activity = { id: string; at: string; kind: string; body: string; by: string };
function DealHistory({ id }: { id: string }) {
  const list = useLoad<Activity[]>(`dealhistory/${id}`);
  return (
    <section className="space-y-3">
      <h3 className="font-semibold text-primary">History</h3>
      <State of={list} empty={list.data?.length === 0 && "Nothing recorded yet."}>
        <Timeline items={list.data ?? []} />
      </State>
    </section>
  );
}
export const Timeline = ({ items }: { items: Activity[] }) => (
  <ol className="space-y-3 border-l-2 border-border pl-4 text-sm">
    {items.map((a) => (
      <li key={a.id}>
        <p className="whitespace-pre-line">{a.body}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {a.kind[0]?.toUpperCase()}
          {a.kind.slice(1)}, {formatWhen(a.at)} by {a.by}
        </p>
      </li>
    ))}
  </ol>
);

/** Types, amenities, places and the other choices of the property form. */
export function PropertyLists({ id }: { id: string }) {
  const { can, go } = useAdmin();
  const kinds = (Object.keys(MASTER) as MasterKind[]).filter((k) =>
    can(`${RECORDS[`master:${k}`]!.perm}.view`),
  );
  const kind = kinds.find((k) => k === id) ?? kinds[0];
  if (!kind) return null;
  const d = RECORDS[`master:${kind}`]!;
  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_1fr]">
      <nav aria-label="Lists" className="flex flex-wrap gap-1 lg:block lg:space-y-1">
        {kinds.map((k) => (
          <button
            key={k}
            type="button"
            aria-current={k === kind ? "true" : undefined}
            onClick={() => go("lists", k)}
            className={cn(
              "min-h-10 cursor-pointer rounded-md px-3 text-left text-sm font-medium hover:bg-secondary lg:block lg:w-full",
              k === kind && "bg-primary/10 text-primary",
            )}
          >
            {MASTER[k][0]}
          </button>
        ))}
      </nav>
      <div className="min-w-0 space-y-5">
        <div>
          <h2 className="font-semibold text-primary">{d.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {d.hint.replace(/\.$/, "")}. Changes apply straight away. An entry that a property uses
            can't be deleted. Archive it instead.
          </p>
        </div>
        <RecordList key={kind} type={`master:${kind}`} />
        {kind === "category" && <CategoryPhotos />}
      </div>
    </div>
  );
}
