import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Monitor, Smartphone, Tablet } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { Field, Values } from "@/lib/cms/fields";
import { cn } from "@/lib/utils";
import { api } from "./api";
import { useAdmin, useDirty } from "./context";
import { readable, WhenInput } from "./FieldEditor";
import {
  Badge,
  Btn,
  Drawer,
  fieldClass,
  formatWhen,
  labelClass,
  Notice,
  panel,
  State,
  useAction,
  useConfirm,
  useLoad,
  useReturnFocus,
  type Tone,
} from "./ui";

export type Kind = "documents" | "properties" | "articles";
export type Entry = {
  id: string;
  name?: string;
  status?: "draft" | "scheduled" | "published" | "archived" | "trashed";
  draft: Values;
  live: Values | null;
  version: number;
  scheduled: true | null;
  fallback: true | null;
  publish_at: string | null;
  unpublish_at: string | null;
  updated_at: string;
  updated_by: string | null;
  published_at: string | null;
  published_by: string | null;
  slots: string[];
  imagesChanged: boolean;
  availability?: string;
  visible?: boolean;
  featured?: boolean;
  featured_from?: string | null;
  featured_until?: string | null;
  manager_id?: string | null;
};
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Loads one entry and keeps the person's unsaved typing apart from what the server has. */
export function useEntry(kind: Kind, id: string) {
  const path = `content/${kind}/${id}`;
  const [entry, setEntry] = useState<Entry | null>(null);
  const [value, setValue] = useState<Values>({});
  const [error, setError] = useState("");
  const dirty = entry !== null && !same(value, entry.draft);
  const dirtyNow = useRef(dirty);
  dirtyNow.current = dirty;

  const load = useCallback(
    async (discardTyping = true) => {
      try {
        const next = await api<Entry>(path);
        if (!discardTyping && dirtyNow.current)
          // Only the picture state is refreshed. The version stays, so a clash is still noticed.
          setEntry(
            (now) => now && { ...now, imagesChanged: next.imagesChanged, slots: next.slots },
          );
        else {
          setEntry(next);
          setValue(next.draft);
        }
        setError("");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    },
    [path],
  );
  useEffect(() => void load(), [load]);
  useDirty(dirty);
  return { path, entry, value, setValue, error, dirty, load };
}
export type EntryState = ReturnType<typeof useEntry>;

export function StatusBadges({
  entry: e,
  changed,
}: {
  entry: Pick<Entry, "status" | "live" | "publish_at" | "unpublish_at">;
  changed: boolean;
}) {
  const at = e.status ?? (e.live ? "published" : "draft");
  const tones: Record<string, Tone> = { published: "green", scheduled: "blue", trashed: "red" };
  const names: Record<string, string> = {
    published: "Published",
    draft: "Draft",
    scheduled: "Scheduled",
    archived: "Archived",
    trashed: "In trash",
  };
  return (
    <span className="flex flex-wrap items-center gap-2">
      <Badge tone={tones[at] ?? "grey"}>{names[at]}</Badge>
      {changed && at !== "draft" && <Badge tone="amber">Draft changes</Badge>}
      {e.publish_at && at !== "scheduled" && (
        <Badge tone="blue">Goes live {formatWhen(e.publish_at)}</Badge>
      )}
      {e.publish_at && at === "scheduled" && <Badge tone="blue">{formatWhen(e.publish_at)}</Badge>}
      {e.unpublish_at && <Badge tone="blue">Until {formatWhen(e.unpublish_at)}</Badge>}
    </span>
  );
}

/** Save, preview, publish, schedule and history for anything that visitors can see. */
export function EntryBar({
  kind,
  state,
  fields,
  permission,
  anchor = "",
  mayEdit,
  extra,
}: {
  kind: Kind;
  state: EntryState;
  fields: Field[];
  permission: string;
  anchor?: string | undefined;
  mayEdit?: boolean;
  extra?: ReactNode;
}) {
  const { can, reloadLibrary } = useAdmin();
  const { busy, error, run } = useAction();
  const { confirm, dialog } = useConfirm();
  const [note, setNote] = useState("");
  const [open, setOpen] = useState<"" | "preview" | "schedule" | "history" | "changes">("");
  const { entry: e, dirty, value, path, load } = state;
  if (!e) return null;
  const edit = mayEdit ?? can(`${permission}.edit`);
  const publish = can(`${permission}.publish`);
  const changed = dirty || e.imagesChanged || !same(e.draft, e.live);
  const locked = e.status === "archived" || e.status === "trashed";

  const save = async () =>
    dirty
      ? (await api<Entry>(path, "PUT", { data: value, version: e.version })).version
      : e.version;
  const act = (work: () => Promise<unknown>, done: string) =>
    void run(async () => {
      setNote("");
      await work();
      await load();
      await reloadLibrary().catch(() => undefined);
      setNote(done);
    });

  return (
    <div className={cn(panel, "space-y-3 p-4 shadow-sm sm:sticky sm:top-0 sm:z-20")}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full min-w-0 space-y-1.5 sm:w-auto sm:flex-1">
          <StatusBadges entry={e} changed={changed} />
          <p className="text-xs text-muted-foreground">
            {dirty
              ? "You have changes that are not saved."
              : `Edited ${formatWhen(e.updated_at)}${e.updated_by ? ` by ${e.updated_by}` : ""}.`}
            {e.published_at &&
              ` Published ${formatWhen(e.published_at)}${e.published_by ? ` by ${e.published_by}` : ""}.`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {edit && !locked && (
            <Btn
              disabled={busy || !dirty}
              onClick={() => act(save, "Draft saved. Visitors don't see it yet.")}
            >
              Save draft
            </Btn>
          )}
          <Btn
            disabled={busy || locked}
            onClick={() =>
              void run(async () => {
                if (dirty && edit) {
                  await save();
                  await load();
                }
                setOpen("preview");
              })
            }
          >
            Preview
          </Btn>
          {publish && !locked && (
            <Btn
              kind="primary"
              disabled={busy || (!changed && !e.scheduled)}
              onClick={() =>
                act(async () => {
                  const version = await save();
                  await api(`${path}/publish`, "POST", { version });
                }, "Published. Visitors see it now.")
              }
            >
              {busy ? "Working…" : "Publish"}
            </Btn>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-3 text-sm">
        {publish && !locked && <TextBtn onClick={() => setOpen("schedule")}>Schedule</TextBtn>}
        {(e.publish_at || e.unpublish_at) && publish && (
          <TextBtn
            onClick={() => act(() => api(`${path}/cancel-schedule`, "POST"), "Schedule cancelled.")}
          >
            Cancel schedule
          </TextBtn>
        )}
        <TextBtn onClick={() => setOpen("changes")}>Compare with website</TextBtn>
        <TextBtn onClick={() => setOpen("history")}>History</TextBtn>
        {edit && !locked && e.live && changed && (
          <TextBtn
            onClick={() =>
              void confirm({
                title: "Discard draft changes?",
                text: "The draft goes back to what visitors see now. You can still find it under History.",
                action: "Discard changes",
                danger: true,
              }).then((yes) => {
                if (yes !== null)
                  act(async () => {
                    if (!same(e.draft, e.live) || e.imagesChanged)
                      await api(`${path}/discard`, "POST");
                  }, "Back to the published version.");
              })
            }
          >
            Discard changes
          </TextBtn>
        )}
        {extra}
      </div>
      {note && !dirty && <Notice>{note}</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
      {open === "preview" && (
        <Preview
          src={`/?preview=${kind}:${e.id}${anchor ? `#${anchor}` : ""}`}
          onClose={() => setOpen("")}
        />
      )}
      {open === "schedule" && (
        <Schedule
          entry={e}
          kind={kind}
          onClose={() => setOpen("")}
          onSave={async (publishAt, unpublishAt) => {
            const version = await save();
            await api(`${path}/schedule`, "POST", { version, publishAt, unpublishAt });
            await load();
            setNote("Scheduled.");
            setOpen("");
          }}
        />
      )}
      {open === "history" && (
        <History
          state={state}
          fields={fields}
          canRestore={edit && !locked}
          onClose={() => setOpen("")}
          onRestored={() => {
            setOpen("");
            setNote("Restored as a draft. Publish it to show it to visitors.");
            void reloadLibrary().catch(() => undefined);
          }}
        />
      )}
      {open === "changes" && (
        <Drawer wide title="Draft compared with the website" onClose={() => setOpen("")}>
          {e.imagesChanged && <Notice>Images were changed too. Use Preview to see them.</Notice>}
          <Compare
            fields={fields}
            before={e.live}
            after={value}
            beforeName="On the website"
            afterName="Draft"
          />
        </Drawer>
      )}
      {dialog}
    </div>
  );
}

export const TextBtn = ({
  onClick,
  children,
  danger,
}: {
  onClick: () => void;
  children: ReactNode;
  danger?: boolean;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      "min-h-8 cursor-pointer font-medium underline-offset-4 hover:underline",
      danger ? "text-destructive" : "text-primary",
    )}
  >
    {children}
  </button>
);

const SCREENS = [
  ["Desktop", 1280, Monitor],
  ["Tablet", 820, Tablet],
  ["Mobile", 390, Smartphone],
] as const;
/** The real website, showing this draft, at the width of each kind of device. */
export function Preview({ src, onClose }: { src: string; onClose: () => void }) {
  const [width, setWidth] = useState<number>(1280);
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 1280, h: 700 });
  const focus = useReturnFocus();
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setRoom({ w: el.clientWidth, h: el.clientHeight }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const scale = Math.min(1, room.w / width);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent {...focus} className="flex h-[94dvh] max-w-[96vw] flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-3 pr-10">
          <DialogTitle className="text-base font-semibold text-primary">Preview</DialogTitle>
          <DialogDescription className="text-xs">
            Only signed-in staff can see this draft.
          </DialogDescription>
          <div className="flex gap-1" role="group" aria-label="Screen size">
            {SCREENS.map(([name, w, Icon]) => (
              <Btn
                key={name}
                aria-pressed={width === w}
                onClick={() => setWidth(w)}
                className={cn("px-3", width === w && "border-primary bg-primary/10")}
              >
                <Icon className="size-4" aria-hidden /> {name}
              </Btn>
            ))}
          </div>
        </div>
        <div ref={box} className="min-h-0 flex-1 overflow-hidden rounded-md bg-slate-200">
          <iframe
            key={src}
            title="Website preview"
            src={src}
            className="mx-auto block origin-top-left border-0 bg-white"
            style={{
              width,
              height: room.h / scale,
              transform: `scale(${scale})`,
              marginLeft: Math.max(0, (room.w - width * scale) / 2),
            }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Schedule({
  entry,
  kind,
  onClose,
  onSave,
}: {
  entry: Entry;
  kind: Kind;
  onClose: () => void;
  onSave: (publishAt: string | null, unpublishAt: string | null) => Promise<void>;
}) {
  const [from, setFrom] = useState(entry.publish_at);
  const [until, setUntil] = useState(entry.unpublish_at);
  const { busy, error, run } = useAction();
  return (
    <Drawer
      title="Schedule"
      hint="Times are in your own time zone. The draft as it is now is what goes live. Later edits are not included."
      onClose={onClose}
    >
      <label className={labelClass}>
        Go live on
        <WhenInput
          value={from}
          onChange={setFrom}
          className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
        />
        <span className="mt-1.5 block font-normal">
          {kind === "documents"
            ? "The saved draft appears at this time."
            : "Leave empty if it is already published and only needs an end."}
        </span>
      </label>
      <label className={labelClass}>
        {kind === "documents" ? "Go back to the present version on" : "Take off the website on"}
        <WhenInput
          value={until}
          onChange={setUntil}
          className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
        />
        <span className="mt-1.5 block font-normal">Leave empty to keep it.</span>
      </label>
      {error && <Notice tone="error">{error}</Notice>}
      <Btn
        kind="primary"
        disabled={busy || (!from && (!until || kind === "documents"))}
        onClick={() => void run(() => onSave(from, until))}
      >
        {busy ? "Saving…" : "Save schedule"}
      </Btn>
    </Drawer>
  );
}

type Revision = {
  id: string;
  at: string;
  by: string;
  action: string;
  data: { data: Values; images: Record<string, unknown[]> };
};
function History({
  state,
  fields,
  canRestore,
  onClose,
  onRestored,
}: {
  state: EntryState;
  fields: Field[];
  canRestore: boolean;
  onClose: () => void;
  onRestored: () => void;
}) {
  const list = useLoad<Revision[]>(`${state.path}/revisions`);
  const [open, setOpen] = useState("");
  const { busy, error, run } = useAction();
  return (
    <Drawer
      wide
      title="History"
      hint="Every saved draft and every publication. Restoring makes a draft, so nothing changes for visitors until you publish."
      onClose={onClose}
    >
      {error && <Notice tone="error">{error}</Notice>}
      <State
        of={list}
        empty={list.data?.length === 0 && "Nothing has been saved or published here yet."}
      >
        <ul className="divide-y divide-border">
          {list.data?.map((r) => (
            <li key={r.id} className="space-y-4 py-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">
                    {r.action}, {formatWhen(r.at)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    By {r.by}
                    {Object.keys(r.data.images).length > 0 &&
                      `, with images in ${Object.keys(r.data.images).length} places`}
                  </p>
                </div>
                <span className="flex gap-2">
                  <Btn
                    aria-expanded={open === r.id}
                    onClick={() => setOpen(open === r.id ? "" : r.id)}
                  >
                    Compare
                  </Btn>
                  {canRestore && (
                    <Btn
                      disabled={busy}
                      onClick={() =>
                        void run(async () => {
                          await api(`${state.path}/revisions/${r.id}`, "POST");
                          await state.load();
                          onRestored();
                        })
                      }
                    >
                      Restore
                    </Btn>
                  )}
                </span>
              </div>
              {open === r.id && state.entry && (
                <Compare
                  fields={fields}
                  before={r.data.data}
                  after={state.entry.draft}
                  beforeName="This version"
                  afterName="Present draft"
                />
              )}
            </li>
          ))}
        </ul>
      </State>
    </Drawer>
  );
}

/** Names behind the ids of list choices, so a comparison reads like text. */
function useNames(fields: Field[]) {
  const [names, setNames] = useState<Record<string, string>>({});
  const sources = useMemo(
    () => [...new Set(fields.flatMap((f) => (f.from ? [f.from] : [])))],
    [fields],
  );
  useEffect(() => {
    let on = true;
    void Promise.all(
      sources.map((s) => api<{ id: string; name: string }[]>(`options/${s}`).catch(() => [])),
    ).then((all) => {
      if (on) setNames(Object.fromEntries(all.flat().map((o) => [o.id, o.name])));
    });
    return () => {
      on = false;
    };
  }, [sources]);
  return names;
}

export function Compare({
  fields,
  before,
  after,
  beforeName,
  afterName,
}: {
  fields: Field[];
  before: Values | null;
  after: Values;
  beforeName: string;
  afterName: string;
}) {
  const names = useNames(fields);
  const rows = fields.filter(
    (f) => f.kind !== "image" && !same(before?.[f.key] ?? null, after[f.key] ?? null),
  );
  if (rows.length === 0) return <Notice>The text is the same.</Notice>;
  return (
    <ul className="space-y-4">
      {rows.map((f) => (
        <li key={f.key} className="rounded-md border border-border text-sm">
          <p className="border-b border-border bg-muted px-3 py-2 text-xs font-semibold">
            {f.label}
          </p>
          <div className="grid divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            {(
              [
                [beforeName, before?.[f.key], "bg-red-50/50"],
                [afterName, after[f.key], "bg-emerald-50/50"],
              ] as const
            ).map(([name, v, tone]) => (
              <div key={name} className={cn("min-w-0 p-3", tone)}>
                <p className="mb-1 text-xs text-muted-foreground">{name}</p>
                <p className="break-words whitespace-pre-line">{readable(f, v, names)}</p>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
