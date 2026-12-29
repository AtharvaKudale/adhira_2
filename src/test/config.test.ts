// @vitest-environment node
import { expect, it } from "vitest";
import { env } from "@/lib/media/config.server";

it("ignores quotes and spaces that came along when a setting was copied", () => {
  const right = "postgresql://user:pa%22ss@host:6543/postgres";
  for (const typed of [right, `${right}"`, `"${right}"`, ` '${right}' `, `${right}\n`]) {
    process.env["DATABASE_URL"] = typed;
    expect(env("DATABASE_URL")).toBe(right);
  }
  process.env["DATABASE_URL"] = '""';
  expect(env("DATABASE_URL")).toBeUndefined();
});
