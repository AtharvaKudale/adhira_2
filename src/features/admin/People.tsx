import { useMemo, useState } from "react";
import { Mail, MessageCircle, Phone, Plus } from "lucide-react";
import { e164, whatsappDigits } from "@/lib/cms/documents";
import type { Values } from "@/lib/cms/fields";
import { RECORDS, STAGES } from "@/lib/cms/resources";
import { cn } from "@/lib/utils";
import { api } from "./api";
import { useAdmin } from "./context";
import { TextBtn } from "./EntryEditor";
import { RefSelect } from "./FieldEditor";
import { Files } from "./Files";
import { Cell, RecordDrawer, RecordForm, RecordList, Timeline, type Row } from "./Records";
import {
  Badge,
  Btn,
  Empty,
  fieldClass,
  formatWhen,
  labelClass,
  Notice,
  panel,
  State,
  Tabs,
  useAction,
  useConfirm,
  useDebounced,
  useLoad,
} from "./ui";

type Part = { items: Row[]; names: Record<string, string> };
type Profile = {
  hiddenStages: string[];
  record: Row;
  names: Record<string, string>;
  activities: { id: string; at: string; kind: string; body: string; by: string }[];
  tasks: Part;
  visits: Part;
  deals: Part;
  leads: Part;
  shortlist: {
    id: string;
    property_id: string;
    name: string;
    slug: string | null;
    public: boolean;
    feedback: string;
    reaction: string;
  }[];
  duplicates: {
    id: string;
    name: string;
    phone: string;
    email: string;
    stage: string;
    created_at: string;
  }[];
};
type Match = {
  id: string;
  name: string;
  place: string;
  price: string;
  points: number;
  yes: string[];
  no: string[];
  public: boolean;
  slug: string | null;
  availability: string;
};
type Party = "leads" | "customers";

/** Call, chat and mail. These open the person's own apps; nothing is sent by the panel. */
export function ContactLinks({
  phone,
  email,
  name,
  small = false,
}: {
  phone: string;
  email?: string;
  name: string;
  small?: boolean;
}) {
  const wa = phone ? whatsappDigits(phone) : null;
  const cls = cn(
    "inline-flex items-center justify-center gap-2 rounded-md border border-primary/25 text-sm font-medium text-primary hover:border-primary hover:bg-primary/5",
    small ? "size-8" : "min-h-10 px-4",
  );
  return (
    <span className="flex flex-wrap gap-2">
      {phone && (
        <a href={`tel:${e164(phone)}`} aria-label={`Call ${name}`} className={cls}>
          <Phone className="size-4" aria-hidden /> {!small && "Call"}
        </a>
      )}
      {wa && (
        <a
          href={`https://wa.me/${wa}`}
          target="_blank"
          rel="noreferrer"
          aria-label={`WhatsApp ${name}`}
          className={cls}
        >
          <MessageCircle className="size-4" aria-hidden /> {!small && "WhatsApp"}
        </a>
      )}
      {email && !small && (
        <a href={`mailto:${email}`} aria-label={`Email ${name}`} className={cls}>
          <Mail className="size-4" aria-hidden /> Email
        </a>
      )}
    </span>
  );
}

export function StageSelect({
  id,
  stage,
  hidden,
  onMoved,
  disabled,
}: {
  id: string;
  stage: string;
  hidden: string[];
  onMoved: () => void;
  disabled?: boolean;
}) {
  const { confirm, dialog } = useConfirm();
  const { busy, error, run } = useAction();
  return (
    <span>
      <select
        aria-label="Stage"
        value={stage}
        disabled={disabled || busy}
        onChange={(e) => {
          const next = e.target.value;
          void (async () => {
            let reason = "";
            if (next === "Lost") {
              const typed = await confirm({
                title: "Mark as lost?",
                text: "The reason helps the reports.",
                action: "Mark as lost",
                ask: "Why was it lost?",
              });
              if (typed === null) return;
              reason = typed;
            }
            if (await run(() => api(`person/leads/${id}/stage`, "POST", { stage: next, reason })))
              onMoved();
          })();
        }}
        className={cn(fieldClass, "min-h-9 w-auto py-1")}
      >
        {STAGES.filter((s) => s === stage || !hidden.includes(s)).map((s) => (
          <option key={s}>{s}</option>
        ))}
      </select>
      {error && (
        <span role="alert" className="mt-1 block text-xs text-destructive">
          {error}
        </span>
      )}
      {dialog}
    </span>
  );
}

const NOTES = [
  ["note", "Note"],
  ["call", "Call"],
  ["whatsapp", "WhatsApp"],
  ["email", "Email"],
  ["meeting", "Meeting"],
] as const;

export function PersonPage({ party, id }: { party: Party; id: string }) {
  const { can, go } = useAdmin();
  const load = useLoad<Profile>(`person/${party}/${id}`);
  const [tab, setTab] = useState("details");
  const [form, setForm] = useState<{ type: string; id: string | null } | null>(null);
  const [note, setNote] = useState("");
  const { busy, error, run } = useAction();
  const { confirm, dialog } = useConfirm();
  const col = party === "leads" ? "lead_id" : "customer_id";
  const p = load.data;
  const preset = useMemo<Values>(() => {
    const r = p?.record;
    return {
      [col]: id,
      ...(r?.["property_id"] ? { property_id: r["property_id"] } : {}),
      ...(party === "leads" && r?.["customer_id"] ? { customer_id: r["customer_id"] } : {}),
      ...(r?.["assigned_to"] && can("tasks.assign") ? { assigned_to: r["assigned_to"] } : {}),
    };
  }, [p, col, id, party, can]);
  const presetFor = useMemo<Values>(() => {
    if (form?.type === "deals")
      return { ...preset, title: `${String(p?.record["name"] ?? "")} booking` };
    if (form?.type === "tasks")
      return { ...preset, title: `Follow up with ${String(p?.record["name"] ?? "")}` };
    return preset;
  }, [form, preset, p]);
  const back = (
    <button
      type="button"
      onClick={() => go(party)}
      className="cursor-pointer text-sm font-medium text-primary hover:underline"
    >
      Back to {party}
    </button>
  );
  if (!p)
    return (
      <div className="space-y-4">
        {back}
        <State of={load} />
      </div>
    );
  const r = p.record;
  const name = String(r["name"]);
  const edit = can(`${party}.edit`) && !r["deleted_at"];
  const table = (type: "tasks" | "visits" | "deals" | "leads", part: Part) => (
    <section className="space-y-3">
      {can(`${type}.create`) && type !== "leads" && !r["deleted_at"] && (
        <Btn onClick={() => setForm({ type, id: null })}>
          <Plus className="size-4" aria-hidden /> Add {RECORDS[type]!.one}
        </Btn>
      )}
      {part.items.length === 0 ? (
        <Empty>Nothing here yet.</Empty>
      ) : (
        <ul className={cn(panel, "divide-y divide-border")}>
          {part.items.map((x) => {
            const cols = RECORDS[type]!.columns;
            return (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() =>
                    type === "leads" ? go("leads", x.id) : setForm({ type, id: x.id })
                  }
                  className="flex w-full cursor-pointer flex-wrap items-center gap-x-5 gap-y-1 p-4 text-left text-sm hover:bg-muted"
                >
                  <span className="min-w-0 flex-1 font-medium text-primary">
                    <Cell column={cols[0]!} row={x} names={part.names} />
                  </span>
                  {cols
                    .slice(1)
                    .filter((c) => c.key !== col && x[c.key])
                    .slice(0, 4)
                    .map((c) => (
                      <span key={c.key}>
                        <Cell column={c} row={x} names={part.names} />
                      </span>
                    ))}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
  const tabs: [string, string][] = [
    ["details", "Details"],
    ["activity", `Activity (${p.activities.length})`],
    ...(can("properties.view")
      ? [["match", `Matching properties (${p.shortlist.length})`] as [string, string]]
      : []),
    ...(can("tasks.view")
      ? [["tasks", `Follow-ups (${p.tasks.items.length})`] as [string, string]]
      : []),
    ...(can("visits.view")
      ? [["visits", `Site visits (${p.visits.items.length})`] as [string, string]]
      : []),
    ...(can("deals.view")
      ? [["deals", `Deals (${p.deals.items.length})`] as [string, string]]
      : []),
    ...(party === "customers" && can("leads.view")
      ? [["leads", `Enquiries (${p.leads.items.length})`] as [string, string]]
      : []),
    ...(party === "customers" ? [["files", "Documents"] as [string, string]] : []),
  ];
  return (
    <div className="space-y-6">
      {back}
      <div className={cn(panel, "flex flex-wrap items-center gap-4 p-5")}>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold text-primary">{name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {[r["phone"], r["email"]].filter(Boolean).join(", ")}
            {party === "leads" &&
              `. ${String(r["source"])}, ${formatWhen(r["created_at"] as string)}`}
          </p>
        </div>
        <ContactLinks
          phone={String(r["phone"] ?? "")}
          email={String(r["email"] ?? "")}
          name={name}
        />
        {party === "leads" ? (
          <StageSelect
            id={id}
            stage={String(r["stage"])}
            hidden={p.hiddenStages}
            disabled={!edit}
            onMoved={() => void load.reload()}
          />
        ) : (
          <Badge tone="green">{String(r["status"])}</Badge>
        )}
        {party === "leads" && Boolean(r["customer_id"]) && can("customers.view") && (
          <Btn onClick={() => go("customers", String(r["customer_id"]))}>Open customer</Btn>
        )}
        {party === "leads" && !r["customer_id"] && edit && can("customers.create") && (
          <Btn
            kind="primary"
            disabled={busy}
            onClick={() =>
              void confirm({
                title: `Make ${name} a customer?`,
                text: "The lead moves to Converted. If a customer with the same phone or email exists, the lead is linked to them.",
                action: "Convert",
              }).then((yes) => {
                if (yes !== null)
                  void run(async () => {
                    const made = await api<{ id: string }>(`person/leads/${id}/convert`, "POST");
                    if (can("customers.view")) go("customers", made.id);
                    else await load.reload();
                  });
              })
            }
          >
            Convert to customer
          </Btn>
        )}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      {note && <Notice>{note}</Notice>}
      {p.duplicates.length > 0 && (
        <section
          className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          aria-label="Possible duplicates"
        >
          <p className="font-semibold">
            Same phone or email as{" "}
            {p.duplicates.length === 1 ? "another lead" : `${p.duplicates.length} other leads`}
          </p>
          {p.duplicates.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-3">
              <span>
                <TextBtn onClick={() => go("leads", d.id)}>{d.name}</TextBtn> {d.phone}, {d.stage},{" "}
                {formatWhen(d.created_at)}
              </span>
              {can("leads.merge") && (
                <Btn
                  disabled={busy}
                  onClick={() =>
                    void confirm({
                      title: "Merge these leads?",
                      text: `The history of the enquiry from ${formatWhen(d.created_at)} moves here, and that lead goes to the trash.`,
                      action: "Merge",
                    }).then((yes) => {
                      if (yes !== null)
                        void run(() => api(`person/leads/${id}/merge`, "POST", { other: d.id }))
                          .then(() => load.reload())
                          .then(() => setNote("Merged."));
                    })
                  }
                >
                  Merge into this one
                </Btn>
              )}
            </div>
          ))}
        </section>
      )}
      <Tabs label={`About ${name}`} tabs={tabs} value={tab} onChange={setTab} />
      {tab === "details" && (
        <div className={cn(panel, "p-5 sm:p-6")}>
          <RecordForm
            key={r.version}
            type={party}
            id={id}
            onSaved={() => {
              setNote("Saved.");
              void load.reload();
            }}
            onRemoved={() => go(party)}
          />
        </div>
      )}
      {tab === "activity" && (
        <div className="space-y-6">
          {edit && <AddNote path={`person/${party}/${id}/activity`} onAdded={load.reload} />}
          {p.activities.length === 0 ? (
            <Empty>Nothing recorded yet.</Empty>
          ) : (
            <Timeline items={p.activities} />
          )}
        </div>
      )}
      {tab === "match" && (
        <Matching
          party={party}
          id={id}
          name={name}
          phone={String(r["phone"] ?? "")}
          shortlist={p.shortlist}
          edit={edit}
          onChanged={load.reload}
        />
      )}
      {tab === "tasks" && table("tasks", p.tasks)}
      {tab === "visits" && table("visits", p.visits)}
      {tab === "deals" && table("deals", p.deals)}
      {tab === "leads" && table("leads", p.leads)}
      {tab === "files" && <Files owner="customer" id={id} canAdd={edit} canRemove={edit} />}
      {form && (
        <RecordDrawer
          type={form.type}
          id={form.id}
          preset={presetFor}
          onClose={() => setForm(null)}
          onChanged={() => void load.reload()}
        />
      )}
      {dialog}
    </div>
  );
}

function AddNote({ path, onAdded }: { path: string; onAdded: () => Promise<void> }) {
  const [kind, setKind] = useState("note");
  const [text, setText] = useState("");
  const { busy, error, run } = useAction();
  return (
    <form
      className={cn(panel, "space-y-3 p-4")}
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          await api(path, "POST", { kind, body: text });
          setText("");
          await onAdded();
        });
      }}
    >
      <div className="flex flex-wrap gap-4 text-sm" role="radiogroup" aria-label="What happened">
        {NOTES.map(([id, name]) => (
          <label key={id} className="flex items-center gap-2">
            <input type="radio" name="kind" checked={kind === id} onChange={() => setKind(id)} />{" "}
            {name}
          </label>
        ))}
      </div>
      <textarea
        aria-label="What was said"
        rows={3}
        maxLength={3000}
        placeholder="What was said or agreed"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className={fieldClass}
      />
      {error && <Notice tone="error">{error}</Notice>}
      <Btn kind="primary" type="submit" disabled={busy || !text.trim()}>
        Add to history
      </Btn>
    </form>
  );
}

function Matching({
  party,
  id,
  name,
  phone,
  shortlist,
  edit,
  onChanged,
}: {
  party: Party;
  id: string;
  name: string;
  phone: string;
  shortlist: Profile["shortlist"];
  edit: boolean;
  onChanged: () => Promise<void>;
}) {
  const list = useLoad<Match[]>(`person/${party}/${id}/matches`);
  const { busy, error, run } = useAction();
  const [copied, setCopied] = useState("");
  const set = (property: string, change: Record<string, unknown> = {}) =>
    void run(async () => {
      await api(`person/${party}/${id}/shortlist`, "POST", { property, ...change });
      await onChanged();
    });
  const link = (slug: string) => `${window.location.origin}/?project=${slug}`;
  const wa = phone ? whatsappDigits(phone) : null;
  const share = (slug: string, title: string) => (
    <span className="flex flex-wrap gap-2">
      <Btn
        onClick={() =>
          void navigator.clipboard.writeText(link(slug)).then(
            () => setCopied(slug),
            () => undefined,
          )
        }
      >
        {copied === slug ? "Copied" : "Copy link"}
      </Btn>
      {wa && (
        <a
          href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hello ${name}, here is ${title}: ${link(slug)}`)}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-10 items-center rounded-md border border-primary/25 px-4 text-sm font-medium text-primary hover:border-primary"
        >
          Open in WhatsApp
        </a>
      )}
    </span>
  );
  return (
    <div className="space-y-6">
      {error && <Notice tone="error">{error}</Notice>}
      <section className="space-y-3" aria-label="Shortlist">
        <h3 className="font-semibold text-primary">Shortlist</h3>
        {shortlist.length === 0 ? (
          <Empty>Nothing shortlisted yet. Add from the list below.</Empty>
        ) : (
          <ul className={cn(panel, "divide-y divide-border")}>
            {shortlist.map((s) => (
              <li key={s.id} className="space-y-3 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-0 flex-1 font-medium text-primary">{s.name}</span>
                  <select
                    aria-label={`Reaction to ${s.name}`}
                    disabled={!edit || busy}
                    value={s.reaction}
                    onChange={(e) => set(s.property_id, { reaction: e.target.value })}
                    className={cn(fieldClass, "w-auto")}
                  >
                    {["Shortlisted", "Liked", "Not interested"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                  {s.public && s.slug ? (
                    share(s.slug, s.name)
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Not published, so there is no link to share
                    </span>
                  )}
                  {edit && (
                    <Btn disabled={busy} onClick={() => set(s.property_id, { remove: true })}>
                      Remove
                    </Btn>
                  )}
                </div>
                <label className={labelClass}>
                  What they said
                  <input
                    key={s.feedback}
                    disabled={!edit}
                    defaultValue={s.feedback}
                    maxLength={1000}
                    onBlur={(e) =>
                      e.target.value !== s.feedback &&
                      set(s.property_id, { feedback: e.target.value })
                    }
                    className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
                  />
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="space-y-3" aria-label="Suggestions">
        <div>
          <h3 className="font-semibold text-primary">Suggestions</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Sorted by how many of the wishes under Details they meet. Only facts filled in on both
            sides count.
          </p>
        </div>
        <State of={list} empty={list.data?.length === 0 && "There are no properties yet."}>
          <ul className={cn(panel, "divide-y divide-border")}>
            {list.data?.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-primary">{m.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {[m.place, m.price, m.availability].filter(Boolean).join(", ")}
                  </span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.yes.map((x) => (
                      <Badge key={x} tone="green">
                        {x}
                      </Badge>
                    ))}
                    {m.no.map((x) => (
                      <Badge key={x} tone="grey">
                        {x}
                      </Badge>
                    ))}
                  </span>
                </span>
                {edit &&
                  (shortlist.some((s) => s.property_id === m.id) ? (
                    <span className="text-xs">On the shortlist</span>
                  ) : (
                    <Btn disabled={busy} onClick={() => set(m.id)}>
                      Shortlist
                    </Btn>
                  ))}
              </li>
            ))}
          </ul>
        </State>
      </section>
    </div>
  );
}

type Card = {
  id: string;
  name: string;
  phone: string;
  stage: string;
  priority: string;
  property_id: string | null;
  interest: string;
  assigned_to: string | null;
  stage_at: string;
};
/** Board and table views of the same leads. */
export function Leads() {
  const [view, setView] = useState<"board" | "table">("board");
  return (
    <div className="space-y-5">
      <Tabs
        label="View"
        tabs={
          [
            ["board", "Board"],
            ["table", "Table"],
          ] as const
        }
        value={view}
        onChange={setView}
      />
      {view === "board" ? <Board /> : <RecordList type="leads" />}
    </div>
  );
}

function Board() {
  const { can, go } = useAdmin();
  const [q, setQ] = useState("");
  const [owner, setOwner] = useState<string | null>(null);
  const [over, setOver] = useState("");
  const [adding, setAdding] = useState(false);
  const text = useDebounced(q);
  const list = useLoad<{
    items: Card[];
    counts: Record<string, number>;
    names: Record<string, string>;
    hiddenStages: string[];
  }>(`board?q=${encodeURIComponent(text)}&owner=${owner ?? ""}`);
  const { error, run } = useAction();
  const { confirm, dialog } = useConfirm();
  const edit = can("leads.edit");
  const move = async (id: string, stage: string) => {
    if (list.data?.items.find((c) => c.id === id)?.stage === stage) return;
    let reason = "";
    if (stage === "Lost") {
      const typed = await confirm({
        title: "Mark as lost?",
        text: "The reason helps the reports.",
        action: "Mark as lost",
        ask: "Why was it lost?",
      });
      if (typed === null) return;
      reason = typed;
    }
    await run(() => api(`person/leads/${id}/stage`, "POST", { stage, reason }));
    await list.reload();
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label="Search leads"
          placeholder="Search name, phone or email"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={cn(fieldClass, "w-full sm:w-64")}
        />
        {can("leads.viewAll") && (
          <div className="w-52">
            <RefSelect
              from="users"
              label="Assigned to"
              none="Assigned to anyone"
              value={owner}
              onChange={setOwner}
            />
          </div>
        )}
        {can("leads.create") && (
          <Btn kind="primary" className="ml-auto" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden /> Add lead
          </Btn>
        )}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <State of={list}>
        <div
          className="flex gap-4 overflow-x-auto pb-4"
          role="group"
          aria-label="Leads by stage"
          tabIndex={0}
        >
          {STAGES.filter((s) => list.data?.counts[s] || !list.data?.hiddenStages.includes(s)).map(
            (stage) => {
              const cards = list.data?.items.filter((c) => c.stage === stage) ?? [];
              const n = list.data?.counts[stage] ?? 0;
              return (
                <section
                  key={stage}
                  aria-label={`${stage}, ${n}`}
                  onDragOver={(e) => {
                    if (!edit) return;
                    e.preventDefault();
                    setOver(stage);
                  }}
                  onDragLeave={() => setOver((now) => (now === stage ? "" : now))}
                  onDrop={(e) => {
                    e.preventDefault();
                    setOver("");
                    void move(e.dataTransfer.getData("text/plain"), stage);
                  }}
                  className={cn(
                    "w-68 shrink-0 rounded-lg border border-border bg-secondary/60 p-3",
                    over === stage && "border-primary bg-primary/10",
                  )}
                >
                  <h3 className="flex items-center justify-between text-sm font-semibold text-primary">
                    {stage} <span className="text-xs font-medium text-muted-foreground">{n}</span>
                  </h3>
                  <ul className="mt-3 space-y-2.5">
                    {cards.map((c) => (
                      <li
                        key={c.id}
                        draggable={edit}
                        onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}
                        className={cn(
                          "rounded-md border border-border bg-card p-3 text-sm",
                          edit && "cursor-grab",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => go("leads", c.id)}
                            className="min-w-0 cursor-pointer truncate text-left font-medium text-primary hover:underline"
                          >
                            {c.name}
                          </button>
                          {(c.priority === "High" || c.priority === "Urgent") && (
                            <Badge tone={c.priority === "Urgent" ? "red" : "amber"}>
                              {c.priority}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 truncate text-xs text-muted-foreground">
                          {(c.property_id && list.data?.names[c.property_id]) ||
                            c.interest ||
                            "No property given"}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {(c.assigned_to && list.data?.names[c.assigned_to]) || "Not assigned"}
                        </p>
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <ContactLinks small phone={c.phone} name={c.name} />
                          {edit && (
                            <select
                              aria-label={`Move ${c.name} to`}
                              value={stage}
                              onChange={(e) => void move(c.id, e.target.value)}
                              className="h-8 max-w-30 rounded-md border border-border bg-card px-1 text-xs"
                            >
                              {STAGES.filter(
                                (s) => s === stage || !list.data?.hiddenStages.includes(s),
                              ).map((s) => (
                                <option key={s}>{s}</option>
                              ))}
                            </select>
                          )}
                        </div>
                      </li>
                    ))}
                    {n > cards.length && (
                      <li className="text-xs text-muted-foreground">
                        and {n - cards.length} more in the table view
                      </li>
                    )}
                  </ul>
                </section>
              );
            },
          )}
        </div>
      </State>
      {adding && (
        <RecordDrawer
          type="leads"
          id={null}
          onClose={() => setAdding(false)}
          onChanged={(row) => go("leads", row.id)}
        />
      )}
      {dialog}
    </div>
  );
}

type Event_ = {
  type: "tasks" | "visits";
  id: string;
  at: string;
  title: string;
  status: string;
  who: string | null;
};
const day = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export function Calendar() {
  const { can } = useAdmin();
  const [month, setMonth] = useState(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  );
  const [form, setForm] = useState<{ type: string; id: string | null; preset?: Values } | null>(
    null,
  );
  const first = new Date(month);
  first.setDate(1 - ((month.getDay() + 6) % 7));
  const days = Array.from(
    { length: 42 },
    (_, i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i),
  );
  const end = new Date(first.getFullYear(), first.getMonth(), first.getDate() + 42);
  const list = useLoad<Event_[]>(
    `calendar?from=${encodeURIComponent(first.toISOString())}&to=${encodeURIComponent(end.toISOString())}`,
  );
  const by = new Map<string, Event_[]>();
  for (const e of [...(list.data ?? [])].sort((a, b) => a.at.localeCompare(b.at)))
    by.set(day(new Date(e.at)), [...(by.get(day(new Date(e.at))) ?? []), e]);
  const time = (e: Event_) =>
    new Date(e.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  const item = (e: Event_) => (
    <button
      key={e.id}
      type="button"
      title={`${time(e)} ${e.title}${e.who ? `, ${e.who}` : ""}, ${e.status}`}
      onClick={() => setForm({ type: e.type, id: e.id })}
      className={cn(
        "block w-full cursor-pointer truncate rounded px-1.5 py-1 text-left text-xs",
        e.type === "visits" ? "bg-primary/10 text-primary" : "bg-amber-100 text-amber-900",
        e.status === "Completed" && "line-through opacity-60",
      )}
    >
      {time(e)} {e.title}
    </button>
  );
  const step = (by_: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by_, 1));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Btn onClick={() => step(-1)}>Previous</Btn>
        <h2 className="min-w-40 text-center font-semibold text-primary" aria-live="polite">
          {month.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
        </h2>
        <Btn onClick={() => step(1)}>Next</Btn>
        <Btn onClick={() => setMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>
          Today
        </Btn>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <span className="rounded bg-primary/10 px-2 py-1 text-xs text-primary">Site visits</span>
          <span className="rounded bg-amber-100 px-2 py-1 text-xs text-amber-900">
            Follow-ups and tasks
          </span>
          {can("visits.create") && (
            <Btn onClick={() => setForm({ type: "visits", id: null })}>Add site visit</Btn>
          )}
          {can("tasks.create") && (
            <Btn onClick={() => setForm({ type: "tasks", id: null })}>Add task</Btn>
          )}
        </span>
      </div>
      <State of={list}>
        <div className={cn(panel, "hidden overflow-hidden md:block")}>
          <div className="grid grid-cols-7 border-b border-border bg-muted text-xs font-semibold text-muted-foreground">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <span key={d} className="px-2 py-2">
                {d}
              </span>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {days.map((d) => (
              <div
                key={d.toISOString()}
                className={cn(
                  "min-h-28 min-w-0 space-y-1 border-r border-b border-border p-1.5",
                  d.getMonth() !== month.getMonth() && "bg-muted text-muted-foreground",
                )}
              >
                <span
                  className={cn(
                    "inline-grid size-6 place-items-center rounded-full text-xs",
                    day(d) === day(new Date()) && "bg-primary font-semibold text-white",
                  )}
                >
                  {d.getDate()}
                </span>
                {by.get(day(d))?.map(item)}
              </div>
            ))}
          </div>
        </div>
        <ul className="space-y-3 md:hidden">
          {days
            .filter((d) => d.getMonth() === month.getMonth() && by.has(day(d)))
            .map((d) => (
              <li key={d.toISOString()} className={cn(panel, "space-y-1.5 p-3")}>
                <p className="text-sm font-semibold text-primary">
                  {d.toLocaleDateString("en-IN", {
                    weekday: "long",
                    day: "numeric",
                    month: "short",
                  })}
                </p>
                {by.get(day(d))?.map(item)}
              </li>
            ))}
          {list.data?.length === 0 && <Empty>Nothing planned this month.</Empty>}
        </ul>
      </State>
      {form && (
        <RecordDrawer
          type={form.type}
          id={form.id}
          onClose={() => setForm(null)}
          onChanged={() => void list.reload()}
        />
      )}
    </div>
  );
}
