import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

// Tests must never reach the real database or storage named in .env.local.
for (const name of [
  "DATABASE_URL",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
])
  process.env[name] = "";

// Database tests against a real Postgres server still keep their files in a temporary folder.
if (process.env["TEST_DATABASE_URL"])
  vi.doMock("@/lib/media/store.server", async (original) => {
    const real = await original<typeof import("@/lib/media/store.server")>();
    return { ...real, fileStore: () => new real.LocalStore() };
  });

// Server tests run without a browser environment.
if (typeof window !== "undefined") {
  Object.defineProperty(window, "scrollTo", {
    writable: true,
    value: () => {},
  });

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => {},
    }),
  });
}
