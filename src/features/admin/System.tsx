import { useState } from "react";
import { Copy, Plus } from "lucide-react";
import { ACTION_LABELS, RESOURCES, type Resource } from "@/lib/cms/permissions";
import { embedSrc } from "@/lib/cms/embeds";
import type { DocKey } from "@/lib/cms/documents";
import { cn } from "@/lib/utils";
import { api, formatBytes } from "./api";
import { mayLeave, useAdmin } from "./context";
import { TextBtn } from "./EntryEditor";
import { RefSelect } from "./FieldEditor";
import { linkTarget } from "./sections";
import {
  Badge,
  Btn,
  Download,
  Drawer,
  Empty,
  fieldClass,
  formatWhen,
  labelClass,
  Notice,
  Pager,
  panel,
  rupees,
  State,
  Tabs,
  useAction,
  useConfirm,
  useDebounced,
  useLoad,
  type Tone,
} from "./ui";
import { DocumentEditor } from "./Website";

/* ---- Users ---- */

type User = {
  id: string;
  name: string;
  email: string;
  phone: string;
  job_title: string;
  department: string;
  photo: string;
  notes: string;
  manager_id: string | null;
  status: string;
  roles: string[];
  created_at: string;
  last_login_at: string | null;
  sessions: number;
  open_leads: number;
  open_tasks: number;
};
type Role = {
  id: string;
  name: string;
  description: string;
  system: boolean;
  archived_at: string | null;
  permissions: string[];
  users: { id: string; name: string }[];
};
const USER_TONE: Record<string, Tone> = {
  active: "green",
  invited: "blue",
  suspended: "amber",
  deactivated: "grey",
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function Users({ id }: { id: string }) {
  const { can, go, user: me } = useAdmin();
  const list = useLoad<User[]>("users");
  const roles = useLoad<Role[]>("roles");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [role, setRole] = useState("");
  const [open, setOpen] = useState<string | null>(id || null);
  const roleName = (r: string) => roles.data?.find((x) => x.id === r)?.name ?? r;
  const shown = (list.data ?? []).filter(
    (u) =>
      (!status || u.status === status) &&
      (!role || u.roles.includes(role)) &&
      `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const current = list.data?.find((u) => u.id === open);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          aria-label="Search users"
          placeholder="Search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className={cn(fieldClass, "w-full sm:w-64")}
        />
        <select
          aria-label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={cn(fieldClass, "w-auto")}
        >
          <option value="">Any status</option>
          {Object.keys(USER_TONE).map((s) => (
            <option key={s} value={s}>
              {cap(s)}
            </option>
          ))}
        </select>
        <select
          aria-label="Role"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className={cn(fieldClass, "w-auto")}
        >
          <option value="">Any role</option>
          {roles.data?.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        {can("users.create") && (
          <Btn kind="primary" className="ml-auto" onClick={() => setOpen("new")}>
            <Plus className="size-4" aria-hidden /> Invite user
          </Btn>
        )}
      </div>
      <State of={list} empty={shown.length === 0 && "Nobody matches."}>
        <div className={cn(panel, "relative overflow-x-auto")}>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted text-xs text-muted-foreground">
              <tr>
                {["Name", "Roles", "Status", "Last sign-in", "Open work"].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((u) => (
                <tr key={u.id} className="hover:bg-muted">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setOpen(u.id)}
                      className="cursor-pointer text-left font-medium text-primary hover:underline"
                    >
                      {u.name}
                      {u.id === me.id && " (you)"}
                      <span className="block text-xs font-normal text-muted-foreground">
                        {u.email}
                      </span>
                    </button>
                  </td>
                  <td className="px-4 py-3">{u.roles.map(roleName).join(", ")}</td>
                  <td className="px-4 py-3">
                    <Badge tone={USER_TONE[u.status] ?? "grey"}>{cap(u.status)}</Badge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {u.last_login_at ? formatWhen(u.last_login_at) : "Never"}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {u.open_leads} leads, {u.open_tasks} tasks
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </State>
      {(open === "new" || current) && (
        <UserDrawer
          key={open}
          user={open === "new" ? null : current!}
          roles={roles.data ?? []}
          onClose={() => {
            setOpen(null);
            if (id) go("users");
          }}
          onChanged={list.reload}
        />
      )}
    </div>
  );
}

const BLANK = {
  name: "",
  email: "",
  phone: "",
  job_title: "",
  department: "",
  photo: "",
  notes: "",
  manager_id: null as string | null,
  roles: [] as string[],
};
const TEXTS = [
  ["name", "Full name", "text"],
  ["email", "Email", "email"],
  ["phone", "Phone", "tel"],
  ["job_title", "Designation", "text"],
  ["department", "Department", "text"],
] as const;
function UserDrawer({
  user: u,
  roles,
  onClose,
  onChanged,
}: {
  user: User | null;
  roles: Role[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const { can, go, user: me, library } = useAdmin();
  const start = u
    ? (Object.fromEntries(
        Object.keys(BLANK).map((k) => [k, u[k as keyof User] ?? BLANK[k as keyof typeof BLANK]]),
      ) as typeof BLANK)
    : BLANK;
  const [value, setValue] = useState(start);
  const [link, setLink] = useState<{ url: string; hours: number } | null>(null);
  const { busy, error, run } = useAction();
  const { confirm, dialog } = useConfirm();
  const edit = can(u ? "users.edit" : "users.create");
  const photo = library?.assets.find((a) => a.id === value.photo);
  const showLink = (r: { path: string; hours: number }) =>
    setLink({ url: window.location.origin + r.path, hours: r.hours });
  const status = async (next: string, text: string) => {
    if (
      (await confirm({
        title: `${next === "active" ? "Activate" : cap(next).replace(/e?d$/, "e").replace("Suspende", "Suspend")} ${u!.name}?`,
        text,
        action: next === "active" ? "Activate" : "Confirm",
        danger: next !== "active",
      })) === null
    )
      return;
    if (await run(() => api(`users/${u!.id}/status`, "POST", { status: next }))) {
      await onChanged();
      onClose();
    }
  };
  return (
    <Drawer
      title={u ? u.name : "Invite a user"}
      hint={
        u
          ? `Added ${formatWhen(u.created_at)}`
          : "They choose their own password with a private link that you send them."
      }
      onClose={() =>
        mayLeave(!link && JSON.stringify(value) !== JSON.stringify(start)) && onClose()
      }
    >
      {link ? (
        <LinkBox {...link} />
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              if (u) {
                await api(`users/${u.id}`, "PUT", value);
                await onChanged();
                onClose();
              } else {
                showLink(await api("users", "POST", value));
                await onChanged();
              }
            });
          }}
        >
          {TEXTS.map(([k, label, type]) => (
            <label key={k} className={labelClass}>
              {label}
              <input
                type={type}
                required={k === "name" || k === "email"}
                disabled={!edit}
                value={value[k]}
                onChange={(e) => setValue({ ...value, [k]: e.target.value })}
                className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
              />
            </label>
          ))}
          <div>
            <span className={cn(labelClass, "mb-1.5")}>Reports to</span>
            <RefSelect
              from="users"
              label="Reports to"
              value={value.manager_id}
              disabled={!edit}
              onChange={(v) => setValue({ ...value, manager_id: v })}
            />
          </div>
          {library && (
            <div className="flex items-end gap-3">
              {photo && (
                <img
                  src={`/api/admin/file/${photo.id}/full`}
                  alt=""
                  className="size-14 rounded-full object-cover"
                />
              )}
              <label className={cn(labelClass, "min-w-0 flex-1")}>
                Photo, from the media library
                <select
                  disabled={!edit}
                  value={value.photo}
                  onChange={(e) => setValue({ ...value, photo: e.target.value })}
                  className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
                >
                  <option value="">None</option>
                  {library.assets
                    .filter((a) => a.status === "ready")
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.fileName}
                      </option>
                    ))}
                </select>
              </label>
            </div>
          )}
          <fieldset>
            <legend className={labelClass}>Roles</legend>
            <div className="mt-2 space-y-1">
              {roles
                .filter((r) => !r.archived_at || value.roles.includes(r.id))
                .map((r) => (
                  <label key={r.id} className="flex items-start gap-2.5 py-1 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1"
                      disabled={!edit || !can("roles.assign")}
                      checked={value.roles.includes(r.id)}
                      onChange={(e) =>
                        setValue({
                          ...value,
                          roles: e.target.checked
                            ? [...value.roles, r.id]
                            : value.roles.filter((x) => x !== r.id),
                        })
                      }
                    />
                    <span>
                      {r.name}
                      <span className="block text-xs text-muted-foreground">{r.description}</span>
                    </span>
                  </label>
                ))}
            </div>
          </fieldset>
          <label className={labelClass}>
            Notes
            <textarea
              rows={3}
              disabled={!edit}
              maxLength={1000}
              value={value.notes}
              onChange={(e) => setValue({ ...value, notes: e.target.value })}
              className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
            />
          </label>
          {error && <Notice tone="error">{error}</Notice>}
          {edit && (
            <Btn kind="primary" type="submit" disabled={busy || value.roles.length === 0}>
              {busy ? "Saving…" : u ? "Save changes" : "Create invitation"}
            </Btn>
          )}
        </form>
      )}
      {u && !link && (
        <div className="space-y-4 border-t border-border pt-5 text-sm">
          <p>
            <Badge tone={USER_TONE[u.status] ?? "grey"}>{cap(u.status)}</Badge>{" "}
            <span className="ml-2 text-muted-foreground">
              Signed in on {u.sessions} {u.sessions === 1 ? "device" : "devices"}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            {can("users.resetPassword") && (u.status === "active" || u.status === "invited") && (
              <Btn
                disabled={busy}
                onClick={() =>
                  void run(async () => showLink(await api(`users/${u.id}/reset`, "POST")))
                }
              >
                {u.status === "invited" ? "New invitation link" : "Password reset link"}
              </Btn>
            )}
            {u.sessions > 0 && u.id !== me.id && can("users.suspend", "security.edit") && (
              <Btn
                disabled={busy}
                onClick={() =>
                  void run(() => api(`users/${u.id}/sessions`, "POST")).then(onChanged)
                }
              >
                Sign out everywhere
              </Btn>
            )}
            {can("users.suspend") && u.id !== me.id && (
              <>
                {u.status !== "active" && u.status !== "invited" && (
                  <Btn
                    disabled={busy}
                    onClick={() => void status("active", "They can sign in again.")}
                  >
                    Activate
                  </Btn>
                )}
                {u.status !== "suspended" && (
                  <Btn
                    disabled={busy}
                    onClick={() =>
                      void status(
                        "suspended",
                        "They are signed out at once and can't sign in until you activate them.",
                      )
                    }
                  >
                    Suspend
                  </Btn>
                )}
                {u.status !== "deactivated" && (
                  <Btn
                    kind="danger"
                    disabled={busy}
                    onClick={() =>
                      void status(
                        "deactivated",
                        "For people who left. They are signed out at once. Their records stay.",
                      )
                    }
                  >
                    Deactivate
                  </Btn>
                )}
              </>
            )}
            {can("audit.view") && <Btn onClick={() => go("audit", u.email)}>Activity</Btn>}
            {can("leads.viewAll") && <Btn onClick={() => go("leads")}>Leads</Btn>}
          </div>
        </div>
      )}
      {dialog}
    </Drawer>
  );
}

function LinkBox({ url, hours }: { url: string; hours: number }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-4">
      <Notice>
        Send this link to the person yourself. It works once and stops working after {hours} hours.
        It is not shown again.
      </Notice>
      <input
        readOnly
        aria-label="Private link"
        value={url}
        onFocus={(e) => e.target.select()}
        className={fieldClass}
      />
      <Btn
        kind="primary"
        onClick={() =>
          void navigator.clipboard.writeText(url).then(
            () => setCopied(true),
            () => undefined,
          )
        }
      >
        <Copy className="size-4" aria-hidden /> {copied ? "Copied" : "Copy link"}
      </Btn>
    </div>
  );
}

/* ---- Roles ---- */

export function Roles() {
  const { can } = useAdmin();
  const list = useLoad<Role[]>("roles");
  const [open, setOpen] = useState<{ role: Role | null; copy?: Role } | null>(null);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          Built-in roles can't be changed. Duplicate one to make your own. Changes apply to the
          person's next click.
        </p>
        {can("roles.create") && (
          <Btn kind="primary" onClick={() => setOpen({ role: null })}>
            <Plus className="size-4" aria-hidden /> Add role
          </Btn>
        )}
      </div>
      <State of={list}>
        <ul className={cn(panel, "divide-y divide-border")}>
          {list.data?.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-4 p-4 text-sm">
              <button
                type="button"
                onClick={() => setOpen({ role: r })}
                className="min-w-0 flex-1 cursor-pointer text-left"
              >
                <span className="font-semibold text-primary hover:underline">{r.name}</span>
                <span className="block text-xs text-muted-foreground">{r.description}</span>
                <span className="mt-1 block text-xs">
                  {r.permissions.length} permissions.{" "}
                  {r.users.length
                    ? `Held by ${r.users.map((u) => u.name).join(", ")}`
                    : "Nobody has it"}
                </span>
              </button>
              {r.archived_at ? (
                <Badge tone="grey">Archived</Badge>
              ) : (
                <Badge tone={r.system ? "blue" : "green"}>
                  {r.system ? "Built in" : "Your own"}
                </Badge>
              )}
              {can("roles.create") && (
                <Btn onClick={() => setOpen({ role: null, copy: r })}>Duplicate</Btn>
              )}
            </li>
          ))}
        </ul>
      </State>
      {open && (
        <RoleDrawer
          key={open.role?.id ?? open.copy?.id ?? "new"}
          role={open.role}
          {...(open.copy ? { copy: open.copy } : {})}
          onClose={() => setOpen(null)}
          onChanged={list.reload}
        />
      )}
    </div>
  );
}

function RoleDrawer({
  role,
  copy,
  onClose,
  onChanged,
}: {
  role: Role | null;
  copy?: Role;
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const { can, user } = useAdmin();
  const from = role ?? copy;
  const [name, setName] = useState(role?.name ?? (copy ? `${copy.name} copy` : ""));
  const [description, setDescription] = useState(from?.description ?? "");
  const [has, setHas] = useState(new Set(from?.permissions));
  const { busy, error, run } = useAction();
  const { confirm, dialog } = useConfirm();
  const edit = role ? can("roles.edit") && !role.system && !role.archived_at : can("roles.create");
  const groups = [...new Set(Object.values(RESOURCES).map((r) => r.group))];
  const touched =
    edit &&
    (name !== (role?.name ?? (copy ? `${copy.name} copy` : "")) ||
      description !== (from?.description ?? "") ||
      [...has].sort().join() !== [...(from?.permissions ?? [])].sort().join());
  const toggle = (list: string[], on: boolean) =>
    setHas((now) => {
      const next = new Set(now);
      for (const p of list)
        if (on) next.add(p);
        else next.delete(p);
      // Nothing can be done with something you can't see.
      if (on)
        for (const p of list)
          if (`${p.split(".")[0]}.view` in ALL) next.add(`${p.split(".")[0]}.view`);
      return next;
    });
  const act = async (action: "archive" | "restore" | "delete") => {
    if (
      action !== "restore" &&
      (await confirm({
        title: `${cap(action)} the role ${role!.name}?`,
        text:
          action === "archive"
            ? "It can't be given to anyone until you restore it."
            : "This can't be undone.",
        action: cap(action),
        danger: true,
      })) === null
    )
      return;
    if (await run(() => api(`roles/${role!.id}/${action}`, "POST"))) {
      await onChanged();
      onClose();
    }
  };
  return (
    <Drawer
      wide
      title={role ? role.name : "Add a role"}
      hint={
        role?.system
          ? "Built in. You can look, and duplicate it to make changes."
          : "Tick what people with this role may do."
      }
      onClose={() => mayLeave(touched) && onClose()}
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}>
          Name
          <input
            disabled={!edit}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
          />
        </label>
        <label className={labelClass}>
          Description
          <input
            disabled={!edit}
            maxLength={300}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
          />
        </label>
      </div>
      {groups.map((g) => (
        <section key={g} aria-label={g}>
          <h3 className="border-b border-border pb-2 font-semibold text-primary">{g}</h3>
          <ul className="divide-y divide-border">
            {(Object.keys(RESOURCES) as Resource[])
              .filter((r) => RESOURCES[r].group === g)
              .map((r) => {
                const all = RESOURCES[r].actions.map((a) => `${r}.${a}`);
                const mine = all.filter((p) => user.isSuper || can(p));
                return (
                  <li key={r} className="py-3">
                    <label className="flex items-center gap-2.5 text-sm font-semibold">
                      <input
                        type="checkbox"
                        disabled={!edit}
                        checked={all.every((p) => has.has(p))}
                        onChange={(e) => toggle(mine, e.target.checked)}
                      />
                      {RESOURCES[r].label}
                    </label>
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1.5 pl-6">
                      {RESOURCES[r].actions.map((a) => {
                        const p = `${r}.${a}`;
                        return (
                          <label key={a} className="flex items-center gap-2 text-sm">
                            <input
                              type="checkbox"
                              disabled={!edit || !mine.includes(p)}
                              checked={has.has(p)}
                              onChange={(e) => toggle([p], e.target.checked)}
                            />
                            {ACTION_LABELS[a] ?? a}
                          </label>
                        );
                      })}
                    </div>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
      {error && <Notice tone="error">{error}</Notice>}
      <div className="sticky -bottom-6 flex flex-wrap items-center gap-3 border-t border-border bg-background py-4">
        {edit && (
          <Btn
            kind="primary"
            disabled={busy || name.trim().length < 2}
            onClick={() =>
              void run(() =>
                api(role ? `roles/${role.id}` : "roles", role ? "PUT" : "POST", {
                  name,
                  description,
                  permissions: [...has],
                }),
              ).then(async (done) => {
                if (done) {
                  await onChanged();
                  onClose();
                }
              })
            }
          >
            {busy ? "Saving…" : role ? "Save changes" : "Add role"}
          </Btn>
        )}
        {role && !role.system && (
          <span className="ml-auto flex gap-4 text-sm">
            {role.archived_at
              ? can("roles.archive") && (
                  <TextBtn onClick={() => void act("restore")}>Restore</TextBtn>
                )
              : can("roles.archive") && (
                  <TextBtn onClick={() => void act("archive")}>Archive</TextBtn>
                )}
            {can("roles.delete") && role.users.length === 0 && (
              <TextBtn danger onClick={() => void act("delete")}>
                Delete
              </TextBtn>
            )}
          </span>
        )}
      </div>
      {dialog}
    </Drawer>
  );
}
const ALL = Object.fromEntries(
  Object.entries(RESOURCES).flatMap(([r, d]) => d.actions.map((a) => [`${r}.${a}`, true])),
);

/* ---- Notifications ---- */

type Message = {
  id: string;
  title: string;
  body: string;
  link: string;
  at: string;
  read_at: string | null;
};
export function Notifications({ onRead }: { onRead: () => Promise<void> }) {
  const { go } = useAdmin();
  const [all, setAll] = useState(false);
  const list = useLoad<{ items: Message[]; unread: number }>(`notifications${all ? "?all=1" : ""}`);
  const { error, run } = useAction();
  const read = (id = "") =>
    run(async () => {
      await api(`notifications${id ? `/${id}` : ""}`, "POST");
      await Promise.all([list.reload(), onRead()]);
    });
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label="Which messages"
          tabs={
            [
              ["new", "Unread"],
              ["all", "All"],
            ] as const
          }
          value={all ? "all" : "new"}
          onChange={(v) => setAll(v === "all")}
        />
        {Boolean(list.data?.unread) && <Btn onClick={() => void read()}>Mark all as read</Btn>}
      </div>
      {error && <Notice tone="error">{error}</Notice>}
      <State
        of={list}
        empty={list.data?.items.length === 0 && (all ? "No messages yet." : "Nothing new.")}
      >
        <ul className={cn(panel, "divide-y divide-border")}>
          {list.data?.items.map((m) => {
            const to = linkTarget(m.link);
            return (
              <li
                key={m.id}
                className={cn(
                  "flex flex-wrap items-center gap-3 p-4 text-sm",
                  !m.read_at && "bg-primary/5",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className={cn("block", !m.read_at && "font-semibold")}>{m.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {[m.body, formatWhen(m.at)].filter(Boolean).join(". ")}
                  </span>
                </span>
                {to && (
                  <Btn
                    onClick={() => {
                      void read(m.id);
                      go(to.section, to.id);
                    }}
                  >
                    Open
                  </Btn>
                )}
                {!m.read_at && <Btn onClick={() => void read(m.id)}>Mark as read</Btn>}
              </li>
            );
          })}
        </ul>
      </State>
    </div>
  );
}

/* ---- Audit log ---- */

type Log = {
  id: number;
  at: string;
  actor: string;
  action: string;
  resource: string;
  record_id: string;
  summary: string;
  before: unknown;
  after: unknown;
  ip: string;
};
const dayStart = (d: string) => (d ? new Date(`${d}T00:00:00`).toISOString() : "");
const dayEnd = (d: string) =>
  d ? new Date(new Date(`${d}T00:00:00`).getTime() + 864e5).toISOString() : "";
export function AuditLog({ id }: { id: string }) {
  const { can } = useAdmin();
  const [q, setQ] = useState(id);
  const [area, setArea] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(0);
  const text = useDebounced(q);
  const p = new URLSearchParams(
    Object.entries({ q: text, resource: area, from: dayStart(from), to: dayEnd(to) }).filter(
      ([, v]) => v,
    ),
  );
  const list = useLoad<{
    items: Log[];
    total: number;
    page: number;
    size: number;
    resources: string[];
  }>(`audit?${p}&page=${page}`);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <input
          type="search"
          aria-label="Search the log"
          placeholder="Search person or summary"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setPage(1);
          }}
          className={cn(fieldClass, "w-full sm:w-64")}
        />
        <select
          aria-label="Area"
          value={area}
          onChange={(e) => {
            setArea(e.target.value);
            setPage(1);
          }}
          className={cn(fieldClass, "w-auto")}
        >
          <option value="">All areas</option>
          {list.data?.resources.map((r) => (
            <option key={r} value={r}>
              {cap(r)}
            </option>
          ))}
        </select>
        <DateRange
          from={from}
          to={to}
          onFrom={(v) => {
            setFrom(v);
            setPage(1);
          }}
          onTo={(v) => {
            setTo(v);
            setPage(1);
          }}
        />
        {can("audit.export") && (
          <span className="ml-auto">
            <Download path={`auditfile?${p}`}>Export</Download>
          </span>
        )}
      </div>
      <State of={list} empty={list.data?.items.length === 0 && "Nothing matches."}>
        <ul className={cn(panel, "divide-y divide-border")}>
          {list.data?.items.map((l) => (
            <li key={l.id} className="p-4 text-sm">
              <div className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{l.summary}</span>
                  <span className="block text-xs text-muted-foreground">
                    {l.actor || "System"}, {formatWhen(l.at)}
                    {l.ip && `, from ${l.ip}`}
                  </span>
                </span>
                {Boolean(l.before || l.after) && (
                  <Btn
                    aria-expanded={open === l.id}
                    onClick={() => setOpen(open === l.id ? 0 : l.id)}
                  >
                    Details
                  </Btn>
                )}
              </div>
              {open === l.id && <Diff before={l.before} after={l.after} />}
            </li>
          ))}
        </ul>
        {list.data && (
          <Pager
            page={list.data.page}
            size={list.data.size}
            total={list.data.total}
            onPage={setPage}
          />
        )}
      </State>
    </div>
  );
}
const DateRange = ({
  from,
  to,
  onFrom,
  onTo,
}: {
  from: string;
  to: string;
  onFrom: (v: string) => void;
  onTo: (v: string) => void;
}) => (
  <>
    <label className={labelClass}>
      From
      <input
        type="date"
        value={from}
        onChange={(e) => onFrom(e.target.value)}
        className={cn(fieldClass, "mt-1 block w-auto font-normal text-foreground")}
      />
    </label>
    <label className={labelClass}>
      To
      <input
        type="date"
        value={to}
        onChange={(e) => onTo(e.target.value)}
        className={cn(fieldClass, "mt-1 block w-auto font-normal text-foreground")}
      />
    </label>
  </>
);
const plain = (v: unknown): string =>
  v === null || v === undefined || v === ""
    ? "Empty"
    : Array.isArray(v)
      ? v.map(plain).join(", ") || "Empty"
      : typeof v === "object"
        ? Object.entries(v)
            .map(([k, x]) => `${k}: ${plain(x)}`)
            .join("; ")
        : String(v);
function Diff({ before, after }: { before: unknown; after: unknown }) {
  const [a, b] = [before, after].map((x) =>
    x && typeof x === "object" ? (x as Record<string, unknown>) : {},
  );
  const keys = [...new Set([...Object.keys(a!), ...Object.keys(b!)])];
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead>
          <tr className="text-muted-foreground">
            <th className="py-1 pr-4">Field</th>
            <th className="py-1 pr-4">Before</th>
            <th className="py-1">After</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => (
            <tr key={k} className="border-t border-border align-top">
              <td className="py-1.5 pr-4 font-medium">{k.replaceAll("_", " ")}</td>
              <td className="max-w-xs py-1.5 pr-4 break-words">{plain(a![k]).slice(0, 600)}</td>
              <td className="max-w-xs py-1.5 break-words">{plain(b![k]).slice(0, 600)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---- Security ---- */

type SessionRow = {
  id: string;
  user_id: string;
  name: string;
  email: string;
  seen_at: string;
  ip: string;
  agent: string;
  mine: boolean;
};
export function Security() {
  const { can, user } = useAdmin();
  return (
    <div className="space-y-6">
      <ChangePassword />
      {can("security.view") ? <Sessions /> : <EndMine id={user.id} />}
    </div>
  );
}
function EndMine({ id }: { id: string }) {
  const { busy, error, run } = useAction();
  const [done, setDone] = useState(false);
  return (
    <section className={cn(panel, "space-y-3 p-5")}>
      <h2 className="font-semibold text-primary">Other devices</h2>
      <Btn
        disabled={busy}
        onClick={() =>
          void run(() => api(`users/${id}/sessions`, "POST")).then((ok) => setDone(ok))
        }
      >
        Sign out my other devices
      </Btn>
      {done && <Notice>Your other devices are signed out.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
    </section>
  );
}
function ChangePassword() {
  const [v, setV] = useState({ current: "", next: "", again: "" });
  const [done, setDone] = useState(false);
  const { busy, error, run, setError } = useAction();
  const input = (key: keyof typeof v, label: string, auto: string) => (
    <label className={labelClass}>
      {label}
      <input
        type="password"
        autoComplete={auto}
        required
        value={v[key]}
        onChange={(e) => setV({ ...v, [key]: e.target.value })}
        className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
      />
    </label>
  );
  return (
    <form
      className={cn(panel, "max-w-xl space-y-4 p-5")}
      onSubmit={(e) => {
        e.preventDefault();
        if (v.next !== v.again) return setError("The two new passwords are not the same.");
        void run(() => api("password", "POST", { current: v.current, next: v.next })).then((ok) => {
          setDone(ok);
          if (ok) setV({ current: "", next: "", again: "" });
        });
      }}
    >
      <h2 className="font-semibold text-primary">Change your password</h2>
      {input("current", "Current password", "current-password")}
      {input("next", "New password, at least 12 characters", "new-password")}
      {input("again", "New password again", "new-password")}
      {error && <Notice tone="error">{error}</Notice>}
      {done && <Notice>Password changed. Your other devices are signed out.</Notice>}
      <Btn kind="primary" type="submit" disabled={busy}>
        Change password
      </Btn>
    </form>
  );
}
function Sessions() {
  const { can } = useAdmin();
  const list = useLoad<{
    sessions: SessionRow[];
    failed: { at: string; actor: string; ip: string }[];
  }>("security");
  const { busy, error, run } = useAction();
  return (
    <State of={list}>
      <section className="space-y-3">
        <h2 className="font-semibold text-primary">Signed-in devices</h2>
        {error && <Notice tone="error">{error}</Notice>}
        <ul className={cn(panel, "divide-y divide-border")}>
          {list.data?.sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
              <span className="min-w-0 flex-1">
                <span className="font-medium">{s.name}</span>{" "}
                {s.mine && <Badge tone="green">This device</Badge>}
                <span className="block truncate text-xs text-muted-foreground">
                  Last used {formatWhen(s.seen_at)}
                  {s.ip && ` from ${s.ip}`}. {s.agent}
                </span>
              </span>
              {can("security.edit") && !s.mine && (
                <Btn
                  disabled={busy}
                  onClick={() =>
                    void run(() => api(`users/${s.user_id}/sessions`, "POST")).then(() =>
                      list.reload(),
                    )
                  }
                >
                  Sign {s.name} out
                </Btn>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-6 space-y-3">
        <h2 className="font-semibold text-primary">Failed sign-ins, last 30 days</h2>
        {list.data?.failed.length === 0 ? (
          <Empty>None.</Empty>
        ) : (
          <ul className={cn(panel, "divide-y divide-border text-sm")}>
            {list.data?.failed.map((f, i) => (
              <li key={i} className="p-3">
                {f.actor || "Unknown"} from {f.ip || "an unknown address"}, {formatWhen(f.at)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </State>
  );
}

/* ---- Integrations, health, backups ---- */

export function Integrations() {
  const list =
    useLoad<{ name: string; state: "on" | "off" | "problem"; detail: string }[]>("integrations");
  return (
    <State of={list}>
      <ul className={cn(panel, "divide-y divide-border")}>
        {list.data?.map((i) => (
          <li key={i.name} className="flex flex-wrap items-start gap-4 p-4 text-sm">
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-primary">{i.name}</span>
              <span className="mt-0.5 block text-muted-foreground">{i.detail}</span>
            </span>
            <Badge tone={i.state === "on" ? "green" : i.state === "off" ? "grey" : "red"}>
              {i.state === "on" ? "Working" : i.state === "off" ? "Not connected" : "Problem"}
            </Badge>
          </li>
        ))}
      </ul>
    </State>
  );
}

export function Health() {
  const list = useLoad<{
    checks: { name: string; ok: boolean | null; detail: string }[];
    mode: string;
    node: string;
  }>("health");
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-5">
      <Btn
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void list.reload().finally(() => setBusy(false));
        }}
      >
        {busy ? "Checking…" : "Check again"}
      </Btn>
      <State of={list}>
        <ul className={cn(panel, "divide-y divide-border")}>
          {list.data?.checks.map((c) => (
            <li key={c.name} className="flex flex-wrap items-center gap-4 p-4 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-primary">{c.name}</span>
                <span className="block text-muted-foreground">{c.detail}</span>
              </span>
              <Badge tone={c.ok === null ? "grey" : c.ok ? "green" : "red"}>
                {c.ok === null ? "Not in use" : c.ok ? "Fine" : "Needs attention"}
              </Badge>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">
          {list.data?.mode === "local" ? "Test mode on this computer" : "Hosted database"}, Node{" "}
          {list.data?.node}
        </p>
      </State>
    </div>
  );
}

type Backup = {
  id: string;
  at: string;
  by: string;
  note: string;
  bytes: number;
  counts: Record<string, number>;
};
export function Backups() {
  const { can } = useAdmin();
  const list = useLoad<Backup[]>("backups");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");
  const { busy, error, run } = useAction();
  const { confirm, dialog } = useConfirm();
  return (
    <div className="space-y-5">
      <p className="max-w-3xl text-sm">
        A backup holds all content, properties, customers, leads and settings, without passwords.
        The last 10 are kept in the database, so download one now and then and keep it somewhere
        safe. Image files are not inside; they stay in storage.
      </p>
      {can("backups.create") && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              await api("backups", "POST", { note });
              setNote("");
              await list.reload();
            }).then((ok) => setMessage(ok ? "Backup made." : ""));
          }}
        >
          <label className={cn(labelClass, "w-full sm:w-80")}>
            Note
            <input
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
            />
          </label>
          <Btn kind="primary" type="submit" disabled={busy}>
            {busy ? "Working…" : "Make a backup"}
          </Btn>
        </form>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      <State of={list} empty={list.data?.length === 0 && "No backup yet."}>
        <ul className={cn(panel, "divide-y divide-border")}>
          {list.data?.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-primary">{formatWhen(b.at)}</span>
                <span className="block text-xs text-muted-foreground">
                  {b.note && `${b.note}. `}By {b.by}, {formatBytes(b.bytes)},{" "}
                  {b.counts["properties"] ?? 0} properties, {b.counts["leads"] ?? 0} leads
                </span>
              </span>
              {can("backups.export") && <Download path={`backupfile/${b.id}`}>Download</Download>}
              {can("backups.restore") && (
                <Btn
                  kind="danger"
                  disabled={busy}
                  onClick={() =>
                    void confirm({
                      title: "Restore the website from this backup?",
                      text: "Website text, properties, articles, lists and image choices go back to how they were, and visitors see that at once. Leads, customers, deals and users are not changed. A backup of the present state is made first.",
                      action: "Restore",
                      danger: true,
                      type: "RESTORE",
                    }).then((typed) => {
                      if (typed !== null)
                        void run(() =>
                          api(`backups/${b.id}/restore`, "POST", { confirm: typed }),
                        ).then(async (ok) => {
                          if (ok) {
                            setMessage("Restored. The website shows that content now.");
                            await list.reload();
                          }
                        });
                    })
                  }
                >
                  Restore
                </Btn>
              )}
            </li>
          ))}
        </ul>
      </State>
      {dialog}
    </div>
  );
}

/* ---- SEO and embeds ---- */

type Seo = {
  pages: {
    id: string;
    name: string;
    path: string;
    title: string;
    description: string;
    own: boolean;
    index: boolean;
    issues: string[];
  }[];
  siteHidden: boolean;
  noAlt: string[];
  assets: { id: string; fileName: string }[];
  missing: { path: string; hits: number; last_at: string }[];
};
export function SeoScreen({ id }: { id: string }) {
  const { go, can } = useAdmin();
  const tab = id === "seo.home" || id === "seo.site" ? id : "report";
  const list = useLoad<Seo>(tab === "report" ? "seo" : null);
  const d = list.data;
  return (
    <div className="space-y-6">
      <Tabs
        label="SEO"
        tabs={
          [
            ["report", "Overview"],
            ["seo.home", "Homepage"],
            ["seo.site", "Whole website"],
          ] as const
        }
        value={tab}
        onChange={(v) => go("seo", v === "report" ? undefined : v)}
      />
      {tab !== "report" ? (
        <DocumentEditor key={tab} id={tab as DocKey} back={false} />
      ) : (
        <State of={list}>
          {d && (
            <div className="space-y-6">
              {d.siteHidden && (
                <Notice tone="error">
                  The whole website is hidden from search engines. You can change this under Whole
                  website.
                </Notice>
              )}
              <div className={cn(panel, "relative overflow-x-auto")}>
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-border bg-muted text-xs text-muted-foreground">
                    <tr>
                      {["Page", "Title and description", "To check"].map((h) => (
                        <th key={h} className="px-4 py-3 font-semibold">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {d.pages.map((p) => {
                      const to = linkTarget(p.id);
                      return (
                        <tr key={p.id} className="align-top">
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              className="cursor-pointer text-left font-medium text-primary hover:underline"
                              onClick={() => to && go(to.section, to.id)}
                            >
                              {p.name}
                            </button>
                            <span className="block text-xs text-muted-foreground">{p.path}</span>
                          </td>
                          <td className="min-w-64 px-4 py-3">
                            <span className="block">{p.title}</span>
                            <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                              {p.description}
                            </span>
                            {!p.own && (
                              <span className="mt-1 block text-xs">Built automatically</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {p.issues.length === 0 ? (
                              <Badge tone="green">Nothing</Badge>
                            ) : (
                              <ul className="space-y-1 text-xs">
                                {p.issues.map((i) => (
                                  <li key={i}>{i}</li>
                                ))}
                              </ul>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <section className={cn(panel, "space-y-3 p-5 text-sm")}>
                  <h2 className="font-semibold text-primary">Images without a description</h2>
                  {d.noAlt.length + d.assets.length === 0 ? (
                    <p>None.</p>
                  ) : (
                    <p>
                      {d.noAlt.length} on the website and {d.assets.length} in the library
                      {d.assets.length > 0 &&
                        `: ${d.assets
                          .slice(0, 8)
                          .map((a) => a.fileName)
                          .join(", ")}${d.assets.length > 8 ? " and more" : ""}`}
                      .
                    </p>
                  )}
                  {can("media.view") && d.assets.length > 0 && (
                    <Btn onClick={() => go("media")}>Open the media library</Btn>
                  )}
                </section>
                <section className={cn(panel, "space-y-3 p-5 text-sm")}>
                  <h2 className="font-semibold text-primary">
                    Addresses people opened that don't exist
                  </h2>
                  {d.missing.length === 0 ? (
                    <p>None recorded.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {d.missing.slice(0, 15).map((m) => (
                        <li key={m.path} className="flex justify-between gap-3">
                          <span className="min-w-0 truncate">{m.path}</span>
                          <span className="shrink-0 text-muted-foreground">{m.hits} times</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {can("redirects.view") && (
                    <Btn onClick={() => go("redirects")}>Open redirects</Btn>
                  )}
                </section>
              </div>
              <p className="text-xs text-muted-foreground">
                This list only shows what can be checked here. It is not a score and does not
                predict ranking.
              </p>
            </div>
          )}
        </State>
      )}
    </div>
  );
}

type Embed = {
  where: string;
  edit: string;
  kind: string;
  draft: string | null;
  live: string | null;
  query?: string;
  shown: boolean;
};
export function Embeds() {
  const { go } = useAdmin();
  const list = useLoad<{ items: Embed[]; providers: string[] }>("embeds");
  const [open, setOpen] = useState("");
  const [test, setTest] = useState("");
  const src = test ? embedSrc(test) : null;
  return (
    <div className="space-y-6">
      <section className={cn(panel, "space-y-3 p-5")}>
        <h2 className="font-semibold text-primary">Check a link or embed code</h2>
        <p className="text-sm text-muted-foreground">
          Allowed: {list.data?.providers.join(", ")}. Only the address inside is kept, never the
          code around it.
        </p>
        <textarea
          rows={2}
          aria-label="Link or embed code"
          value={test}
          onChange={(e) => setTest(e.target.value)}
          className={fieldClass}
        />
        {test &&
          (src ? (
            <>
              <p className="text-sm break-all">This can be used: {src}</p>
              <iframe
                title="Embed check"
                src={src}
                sandbox="allow-scripts allow-same-origin allow-popups"
                className="aspect-video w-full max-w-2xl rounded-md border border-border"
              />
            </>
          ) : (
            <Notice tone="error">This is not from an allowed service.</Notice>
          ))}
      </section>
      <State of={list}>
        <ul className={cn(panel, "divide-y divide-border")}>
          {list.data?.items.map((e) => {
            const to = linkTarget(e.edit);
            const url =
              e.draft ??
              (e.query
                ? `https://www.google.com/maps?q=${encodeURIComponent(e.query)}&output=embed`
                : null);
            return (
              <li key={e.where} className="space-y-3 p-4 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-primary">{e.where}</span>
                    <span className="block text-xs text-muted-foreground">
                      {e.kind}. {e.draft ? "Own embed" : `Found by name: ${e.query ?? ""}`}
                      {e.draft !== e.live && e.shown ? ". Draft differs from the website" : ""}
                    </span>
                  </span>
                  <Badge tone={e.shown ? "green" : "grey"}>
                    {e.shown ? "On the website" : "Team only"}
                  </Badge>
                  {url && (
                    <Btn
                      aria-expanded={open === e.where}
                      onClick={() => setOpen(open === e.where ? "" : e.where)}
                    >
                      Preview
                    </Btn>
                  )}
                  {to && <Btn onClick={() => go(to.section, to.id)}>Edit</Btn>}
                </div>
                {open === e.where && url && (
                  <iframe
                    title={e.where}
                    src={url}
                    loading="lazy"
                    sandbox="allow-scripts allow-same-origin allow-popups"
                    className="aspect-video w-full max-w-2xl rounded-md border border-border"
                  />
                )}
              </li>
            );
          })}
        </ul>
      </State>
    </div>
  );
}

/* ---- Reports ---- */

type Report = {
  title: string;
  columns: [string, string, ("money" | "percent")?][];
  rows: Record<string, unknown>[];
};
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function Reports({ id }: { id: string }) {
  const { can, go } = useAdmin();
  const names = useLoad<{ id: string; title: string }[]>("reports");
  const now = new Date();
  const [from, setFrom] = useState(iso(new Date(now.getFullYear(), now.getMonth() - 2, 1)));
  const [to, setTo] = useState(iso(now));
  const current = names.data?.find((r) => r.id === id)?.id ?? names.data?.[0]?.id;
  const range = `from=${encodeURIComponent(dayStart(from))}&to=${encodeURIComponent(dayEnd(to))}`;
  const data = useLoad<Report>(current && from && to ? `reports/${current}?${range}` : null);
  const r = data.data;
  const first = r?.columns.findIndex((c) => c[0] !== "name") ?? 1;
  const top = Math.max(1, ...(r?.rows.map((x) => Number(x[r.columns[first]![0]]) || 0) ?? []));
  const show = (v: unknown, kind?: string) =>
    kind === "money" ? rupees(Number(v)) : kind === "percent" ? `${Number(v)}%` : String(v ?? "");
  return (
    <State of={names} empty={names.data?.length === 0 && "Your role has no reports."}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className={labelClass}>
            Report
            <select
              value={current}
              onChange={(e) => go("reports", e.target.value)}
              className={cn(fieldClass, "mt-1 block w-auto font-normal text-foreground")}
            >
              {names.data?.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </label>
          {current !== "listings" && (
            <DateRange from={from} to={to} onFrom={setFrom} onTo={setTo} />
          )}
          {can("reports.export") && current && (
            <span className="ml-auto">
              <Download path={`reportfile/${current}?${range}`}>Export</Download>
            </span>
          )}
        </div>
        <State of={data} empty={r?.rows.length === 0 && "Nothing was recorded in this period."}>
          {r && (
            <div className={cn(panel, "relative overflow-x-auto")}>
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{r.title}</caption>
                <thead className="border-b border-border bg-muted text-xs text-muted-foreground">
                  <tr>
                    {r.columns.map((c, i) => (
                      <th
                        key={c[0]}
                        className={cn("px-4 py-3 font-semibold", i > 0 && "text-right")}
                      >
                        {c[1]}
                      </th>
                    ))}
                    <th className="w-1/3 px-4 py-3">
                      <span className="sr-only">Compared</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {r.rows.map((x, i) => (
                    <tr key={i}>
                      {r.columns.map((c, n) => (
                        <td
                          key={c[0]}
                          className={cn("px-4 py-3", n > 0 && "text-right tabular-nums")}
                        >
                          {show(x[c[0]], c[2])}
                        </td>
                      ))}
                      <td className="px-4 py-3" aria-hidden>
                        <span
                          className="block h-2.5 rounded-r-sm bg-primary"
                          style={{
                            width: `${(100 * (Number(x[r.columns[first]![0]]) || 0)) / top}%`,
                          }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </State>
        <p className="text-xs text-muted-foreground">
          Figures come from the records in this panel. Visitor numbers are not shown because no
          analytics service is connected.
        </p>
      </div>
    </State>
  );
}
