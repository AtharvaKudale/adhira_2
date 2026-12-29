import { useCallback, useEffect, useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { company, logoUrl } from "@/lib/content";
import type { Library, Session } from "@/lib/media/types";
import { cn } from "@/lib/utils";
import { AdminShell } from "./AdminShell";
import { api } from "./api";
import { Dashboard, describeRevision } from "./Dashboard";
import { MediaLibrary } from "./MediaLibrary";
import { changedSlots } from "./sections";
import { Badge, Btn, fieldClass, formatWhen, labelClass, Notice, panel, useAction } from "./ui";
import { ProjectImages, SectionImages } from "./WebsiteImages";

const route = getRouteApi("/admin");

export function AdminApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [library, setLibrary] = useState<Library | null>(null);
  const { section = "dashboard" } = route.useSearch();
  const { error, run } = useAction();

  const refresh = useCallback(async () => setSession(await api<Session>("session")), []);
  const reload = useCallback(async () => setLibrary(await api<Library>("library")), []);

  useEffect(() => void run(refresh), [run, refresh]);
  const email = session?.email;
  useEffect(() => {
    if (email) void run(reload);
  }, [email, run, reload]);

  if (!session) return <Centered>{error ? <Notice tone="error">{error}</Notice> : null}</Centered>;
  if (session.mode === "disabled")
    return (
      <Centered>
        <h1 className="text-xl font-semibold text-primary">Admin panel is switched off</h1>
        <p className="mt-2 text-sm">Set ADMIN_MODE on the server to use it. See docs/IMAGES.md.</p>
      </Centered>
    );
  if (!session.email) return <Login session={session} onDone={refresh} />;

  const signOut = () =>
    void run(async () => {
      await api("logout", "POST");
      setLibrary(null);
      await refresh();
    });
  const props = library && { library, reload };

  return (
    <AdminShell
      section={section}
      email={session.email}
      testMode={session.mode === "local"}
      onSignOut={signOut}
    >
      {session.mode === "local" && (
        <Notice>
          Test mode. Images are saved on this computer only and the live website is not affected.
        </Notice>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {!props && !error && <p className="text-sm text-muted-foreground">Loading images…</p>}
      {props && (
        <>
          <PublishBar {...props} />
          {section === "dashboard" && <Dashboard library={props.library} />}
          {section === "hero" && <SectionImages sections={["Hero"]} {...props} />}
          {section === "projects" && <ProjectImages {...props} />}
          {section === "gallery" && <SectionImages sections={["Gallery"]} {...props} />}
          {section === "pages" && (
            <SectionImages sections={["About", "Domains", "Branding"]} {...props} />
          )}
          {section === "media" && <MediaLibrary {...props} />}
          {section === "history" && <History {...props} />}
        </>
      )}
    </AdminShell>
  );
}

/** Shown on every screen while something is waiting to go live. */
function PublishBar({ library, reload }: { library: Library; reload: () => Promise<void> }) {
  const { busy, error, run } = useAction();
  const [done, setDone] = useState(false);
  const count = changedSlots(library).length;
  return (
    <div role="status" className="space-y-3 empty:hidden">
      {count > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p>
            {count} unpublished {count === 1 ? "change" : "changes"}. Visitors still see the current
            images.
          </p>
          <Btn
            kind="primary"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await api("publish", "POST");
                await reload();
                setDone(true);
              })
            }
          >
            {busy ? "Publishing…" : "Publish changes"}
          </Btn>
        </div>
      )}
      {count === 0 && done && <Notice>Published. Visitors now see the new images.</Notice>}
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="admin-root grid min-h-dvh place-items-center bg-muted px-4 py-10">
      <div className={cn(panel, "w-full max-w-md p-8 empty:hidden")}>{children}</div>
    </main>
  );
}

function Login({ session, onDone }: { session: Session; onDone: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAction();
  const sample = session.sample;
  return (
    <Centered>
      <img src={logoUrl} alt={company.name} className="mx-auto h-12 w-auto" />
      <h1 className="mt-6 text-center text-xl font-semibold text-primary">Staff Sign In</h1>
      <form
        className="mt-6 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void run(async () => {
            await api("login", "POST", { email, password });
            await onDone();
          });
        }}
      >
        <label className={labelClass}>
          Email
          <input
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
          />
        </label>
        <label className={labelClass}>
          Password
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
          />
        </label>
        {error && <Notice tone="error">{error}</Notice>}
        <Btn kind="primary" type="submit" disabled={busy} className="w-full">
          {busy ? "Signing in…" : "Sign in"}
        </Btn>
      </form>
      {sample && (
        <div className="mt-6 space-y-3 rounded-md border border-border bg-muted p-4 text-sm">
          <p className="font-semibold">Sample login for testing on this computer</p>
          <p>
            ID: <code>{sample.email}</code>
            <br />
            Password: <code>{sample.password}</code>
          </p>
          <Btn
            onClick={() => {
              setEmail(sample.email);
              setPassword(sample.password);
            }}
          >
            Fill in for me
          </Btn>
        </div>
      )}
    </Centered>
  );
}

function History({ library, reload }: { library: Library; reload: () => Promise<void> }) {
  const { busy, error, run } = useAction();
  const [note, setNote] = useState("");
  const restore = (id: string) =>
    void run(async () => {
      await api(`revisions/${id}`, "POST");
      await reload();
      setNote("Restored. The website now shows that version.");
    });
  return (
    <div className="space-y-4">
      <p className="text-sm">
        Restoring a version changes the live website straight away and replaces any draft.
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      {note && <Notice>{note}</Notice>}
      <ul className={cn(panel, "divide-y divide-border")}>
        {library.revisions.map((r, i) => (
          <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div>
              <p className="flex items-center gap-2 font-medium text-primary">
                {formatWhen(r.at)}
                {i === 0 && <Badge tone="green">On the website</Badge>}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {describeRevision(r)}. Published by {r.by}
              </p>
            </div>
            {i > 0 && (
              <Btn disabled={busy} onClick={() => restore(r.id)}>
                Restore
              </Btn>
            )}
          </li>
        ))}
        <li className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
          <div>
            <p className="font-medium text-primary">Original website photos</p>
            <p className="mt-1 text-xs text-muted-foreground">The images built into the site</p>
          </div>
          <Btn
            disabled={
              busy || Object.keys(library.live).length + Object.keys(library.draft).length === 0
            }
            onClick={() => restore("built-in")}
          >
            Restore
          </Btn>
        </li>
      </ul>
    </div>
  );
}
