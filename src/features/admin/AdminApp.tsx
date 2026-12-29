import { useCallback, useEffect, useState } from "react";
import { getRouteApi } from "@tanstack/react-router";
import { isDocKey } from "@/lib/cms/documents";
import { company, logoUrl } from "@/lib/content";
import type { Session } from "@/lib/media/types";
import { cn } from "@/lib/utils";
import { AdminShell } from "./AdminShell";
import { api } from "./api";
import { CatalogEditor, CatalogList, FeaturedOrder } from "./Catalog";
import { AdminProvider, useAdmin } from "./context";
import { Dashboard, Drafts } from "./Dashboard";
import { MediaLibrary } from "./MediaLibrary";
import { Calendar, Leads, PersonPage } from "./People";
import { PropertyLists, RecordList } from "./Records";
import { sectionOf, SECTIONS, type SectionId } from "./sections";
import {
  AuditLog,
  Backups,
  Embeds,
  Health,
  Integrations,
  Notifications,
  Reports,
  Roles,
  Security,
  SeoScreen,
  Users,
} from "./System";
import { Btn, Empty, fieldClass, labelClass, Notice, panel, State, useAction, useLoad } from "./ui";
import { DocumentEditor, WebsitePages } from "./Website";

const route = getRouteApi("/admin");

export function AdminApp() {
  const [session, setSession] = useState<Session | null>(null);
  const { welcome } = route.useSearch();
  const { error, run } = useAction();
  const refresh = useCallback(async () => setSession(await api<Session>("session")), []);
  useEffect(() => void run(refresh), [run, refresh]);

  if (!session) return <Centered>{error ? <Notice tone="error">{error}</Notice> : null}</Centered>;
  if (session.mode === "disabled")
    return (
      <Centered>
        <h1 className="text-xl font-semibold text-primary">Admin panel is switched off</h1>
        <p className="mt-2 text-sm">
          Set ADMIN_MODE on the server to use it. See docs/admin/SETUP.md.
        </p>
      </Centered>
    );
  if (welcome) return <Welcome token={welcome} onDone={refresh} />;
  const { user } = session;
  if (!user) return <Login session={session} onDone={refresh} />;
  return (
    <AdminProvider key={user.id} session={{ ...session, user }}>
      <Panel
        onSignOut={() =>
          void run(async () => {
            await api("logout", "POST");
            await refresh();
          })
        }
      />
    </AdminProvider>
  );
}

function Panel({ onSignOut }: { onSignOut: () => void }) {
  const { can, testMode, user } = useAdmin();
  const { section, id = "" } = route.useSearch();
  const inbox = useLoad<{ unread: number }>("notifications");
  const allowed = (s: SectionId) => {
    const { needs } = sectionOf(s);
    return needs.length === 0 || can(...needs);
  };
  const { reload } = inbox;
  useEffect(() => {
    const timer = window.setInterval(
      () => document.visibilityState === "visible" && void reload(),
      60_000,
    );
    return () => window.clearInterval(timer);
  }, [reload]);
  const current = section ?? SECTIONS.find((s) => allowed(s.id))!.id;
  return (
    <AdminShell
      section={current}
      allowed={allowed}
      name={user.name}
      email={user.email}
      testMode={testMode}
      unread={inbox.data?.unread ?? 0}
      onSignOut={onSignOut}
    >
      {testMode && (
        <Notice>
          Test mode. Everything is saved on this computer only and the live website is not affected.
        </Notice>
      )}
      {allowed(current) ? (
        <Screen key={`${current}:${id}`} section={current} id={id} onRead={reload} />
      ) : (
        <Empty>Your role does not include this screen. Ask a Super Admin if you need it.</Empty>
      )}
    </AdminShell>
  );
}

function Screen({
  section,
  id,
  onRead,
}: {
  section: SectionId;
  id: string;
  onRead: () => Promise<void>;
}) {
  switch (section) {
    default:
    case "dashboard":
      return <Dashboard />;
    case "drafts":
      return <Drafts />;
    case "notifications":
      return <Notifications onRead={onRead} />;
    case "properties":
    case "articles":
      return id ? <CatalogEditor kind={section} id={id} /> : <CatalogList kind={section} />;
    case "featured":
      return <FeaturedOrder />;
    case "lists":
      return <PropertyLists id={id} />;
    case "website":
      return isDocKey(id) ? <DocumentEditor id={id} /> : <WebsitePages />;
    case "hero":
    case "header":
    case "footer":
    case "business":
    case "settings":
      return <DocumentEditor id={section} back={false} />;
    case "media":
      return <Media />;
    case "embeds":
      return <Embeds />;
    case "seo":
      return <SeoScreen id={id} />;
    case "leads":
      return id ? <PersonPage party="leads" id={id} /> : <Leads />;
    case "customers":
      return id ? <PersonPage party="customers" id={id} /> : <RecordList type="customers" />;
    case "calendar":
      return <Calendar />;
    case "tasks":
    case "visits":
    case "deals":
    case "commissions":
    case "redirects":
      return <RecordList type={section} openId={id} />;
    case "reports":
      return <Reports id={id} />;
    case "users":
      return <Users id={id} />;
    case "roles":
      return <Roles />;
    case "audit":
      return <AuditLog id={id} />;
    case "security":
      return <Security />;
    case "integrations":
      return <Integrations />;
    case "backups":
      return <Backups />;
    case "health":
      return <Health />;
  }
}

function Media() {
  const { library, reloadLibrary, can } = useAdmin();
  if (!library)
    return <State of={{ data: null, error: "", loading: true, reload: reloadLibrary }} />;
  return <MediaLibrary library={library} reload={reloadLibrary} canAdd={can("media.create")} />;
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main className="admin-root grid min-h-dvh place-items-center bg-muted px-4 py-10">
      <div className={cn(panel, "w-full max-w-md p-8 empty:hidden")}>{children}</div>
    </main>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  auto,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  auto: string;
}) {
  return (
    <label className={labelClass}>
      {label}
      <input
        type="password"
        autoComplete={auto}
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(fieldClass, "mt-1.5 font-normal text-foreground")}
      />
    </label>
  );
}

/** Opens from a one-time link: the person chooses their own password. */
function Welcome({ token, onDone }: { token: string; onDone: () => Promise<void> }) {
  const navigate = route.useNavigate();
  const [who, setWho] = useState<{ name: string; email: string; kind: string } | null>(null);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const { busy, error, run, setError } = useAction();
  useEffect(
    () => void run(async () => setWho(await api("welcome", "POST", { token }))),
    [run, token],
  );
  return (
    <Centered>
      <img src={logoUrl} alt={company.name} className="mx-auto h-12 w-auto" />
      {who ? (
        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (password !== again) return setError("The two passwords are not the same.");
            void run(async () => {
              await api("welcome", "POST", { token, password });
              await navigate({ search: {}, replace: true });
              await onDone();
            });
          }}
        >
          <h1 className="text-center text-xl font-semibold text-primary">
            {who.kind === "invite" ? `Welcome, ${who.name}` : "Choose a new password"}
          </h1>
          <p className="text-center text-sm text-muted-foreground">
            You will sign in as {who.email}.
          </p>
          <PasswordInput
            label="Password, at least 12 characters"
            auto="new-password"
            value={password}
            onChange={setPassword}
          />
          <PasswordInput
            label="Password again"
            auto="new-password"
            value={again}
            onChange={setAgain}
          />
          {error && <Notice tone="error">{error}</Notice>}
          <Btn kind="primary" type="submit" disabled={busy} className="w-full">
            Save and sign in
          </Btn>
        </form>
      ) : (
        error && (
          <div className="mt-6 space-y-4">
            <Notice tone="error">{error}</Notice>
            <Btn className="w-full" onClick={() => void navigate({ search: {}, replace: true })}>
              Go to sign in
            </Btn>
          </div>
        )
      )}
    </Centered>
  );
}

const GoogleMark = () => (
  <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
    <path
      fill="#EA4335"
      d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"
    />
    <path
      fill="#4285F4"
      d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 32 47 24.6z"
    />
    <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6l8-6.2z" />
    <path
      fill="#34A853"
      d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z"
    />
  </svg>
);

function Login({ session, onDone }: { session: Session; onDone: () => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAction();
  const sample = session.sample;
  const { google } = route.useSearch();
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
        <PasswordInput
          label="Password"
          auto="current-password"
          value={password}
          onChange={setPassword}
        />
        {error && <Notice tone="error">{error}</Notice>}
        <Btn kind="primary" type="submit" disabled={busy} className="w-full">
          {busy ? "Signing in…" : "Sign in"}
        </Btn>
      </form>
      {google && (
        <div className="mt-4">
          <Notice tone="error">
            {google === "unknown"
              ? "That Google account is not on the staff list. Ask a Super Admin to add it."
              : "Google sign-in did not finish. Please try again."}
          </Notice>
        </div>
      )}
      {session.google && (
        <a
          href="/api/admin/google"
          className="mt-3 flex min-h-11 w-full items-center justify-center gap-3 rounded-md border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
        >
          <GoogleMark />
          Sign in with Google
        </a>
      )}
      {sample ? (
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
      ) : (
        <p className="mt-6 text-center text-xs text-muted-foreground">
          Forgot your password? Ask a Super Admin for a reset link.
        </p>
      )}
    </Centered>
  );
}
