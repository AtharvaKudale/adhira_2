import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useBlocker, useNavigate } from "@tanstack/react-router";
import type { Library, Session } from "@/lib/media/types";
import { api } from "./api";
import type { SectionId } from "./sections";

type User = NonNullable<Session["user"]>;
type Admin = {
  user: User;
  testMode: boolean;
  /** True when the person holds any of the permissions. The server checks again. */
  can: (...permissions: string[]) => boolean;
  /** Images. Null while loading, or for staff who may not see them. */
  library: Library | null;
  reloadLibrary: () => Promise<void>;
  go: (section: SectionId, id?: string) => void;
  /** Forms report unsaved changes here, so leaving asks first. */
  setDirty: (key: string, dirty: boolean) => void;
};
const Context = createContext<Admin | null>(null);

export function useAdmin() {
  const v = useContext(Context);
  if (!v) throw new Error("Only for admin screens.");
  return v;
}

const LEAVE = "You have changes that are not saved. Leave without saving them?";

export function AdminProvider({
  session,
  children,
}: {
  session: Session & { user: User };
  children: ReactNode;
}) {
  const [library, setLibrary] = useState<Library | null>(null);
  const dirty = useRef(new Set<string>());
  const navigate = useNavigate();
  const { user, mode } = session;
  const permissions = useMemo(() => new Set(user.permissions), [user]);
  const can = useCallback((...p: string[]) => p.some((x) => permissions.has(x)), [permissions]);
  const images = can("media.view");
  const reloadLibrary = useCallback(async () => {
    if (images) setLibrary(await api<Library>("library"));
  }, [images]);
  useEffect(() => void reloadLibrary().catch(() => undefined), [reloadLibrary]);

  useBlocker({
    shouldBlockFn: () => dirty.current.size > 0 && !window.confirm(LEAVE),
    enableBeforeUnload: () => dirty.current.size > 0,
  });
  const setDirty = useCallback((key: string, on: boolean) => {
    if (on) dirty.current.add(key);
    else dirty.current.delete(key);
  }, []);
  const go = useCallback(
    (section: SectionId, id?: string) =>
      void navigate({ to: "/admin", search: { section, ...(id ? { id } : {}) } }),
    [navigate],
  );
  const value = useMemo(
    () => ({ user, testMode: mode === "local", can, library, reloadLibrary, go, setDirty }),
    [user, mode, can, library, reloadLibrary, go, setDirty],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** For closing a side panel, which is not a page change. */
export const mayLeave = (dirty: boolean) => !dirty || window.confirm(LEAVE);

/** Marks a form as changed while `dirty` is true, and clears the mark when the form goes away. */
export function useDirty(dirty: boolean) {
  const { setDirty } = useAdmin();
  const key = useRef(crypto.randomUUID?.() ?? String(Math.random()));
  useEffect(() => {
    const k = key.current;
    setDirty(k, dirty);
    return () => setDirty(k, false);
  }, [dirty, setDirty]);
  /** After saving: the next page change must not ask. */
  return useCallback(() => setDirty(key.current, false), [setDirty]);
}
