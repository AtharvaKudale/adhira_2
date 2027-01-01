// @vitest-environment node
import { describe, expect, it } from "vitest";
import { withSecurityHeaders } from "@/lib/security-headers";
import { call, ok, ORIGIN } from "./media-helper";

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const blank = {
  phone: "",
  job_title: "",
  department: "",
  photo: "",
  notes: "",
  manager_id: null,
};
const post = async (path: string, body: unknown, as = {}) =>
  ok<Any>(await call(path, "POST", body, as));
const put = (path: string, body: unknown, as = {}) => call(path, "PUT", body, as);

async function person(name: string, roles: string[]) {
  const email = `${name}@adhira.test`;
  const made = await post("users", { ...blank, name, email, roles });
  const token = new URL(made["path"], ORIGIN).searchParams.get("welcome")!;
  const res = await call(
    "welcome",
    "POST",
    { token, password: "a-long-test-passphrase" },
    { cookie: "", "x-forwarded-for": name },
  );
  expect(res.status).toBe(200);
  const as = { cookie: res.headers.get("set-cookie")!.split(";")[0]! };
  return { id: made["id"] as string, name, email, roles, as };
}
const role = async (name: string, permissions: string[]) =>
  (await post("roles", { name, description: "", permissions }))["id"] as string;

describe("amounts and approvals", () => {
  const setup = async (name: string) => {
    const customer = await post("data/customers", {
      data: { name, phone: "9800012345", status: "Active" },
    });
    return post("data/deals", {
      data: {
        title: name,
        customer_id: customer["id"],
        property_id: "vedpuram",
        stage: "Negotiation",
        value: 5000000,
      },
    });
  };

  it("an approved commission keeps its amount", async () => {
    const deal = await setup("Commission");
    const editor = await person("commissioneditor", ["sales-manager"]);
    const make = (more: Any) =>
      post("data/commissions", {
        data: { deal_id: deal["id"], payee: "Broker", status: "Pending", ...more },
      });
    const approve = async (c: Any) =>
      ok<Any>(
        await put(`data/commissions/${c["id"]}`, {
          data: { status: "Approved" },
          version: c["version"],
        }),
      );

    const fixed = await approve(await make({ basis: "Fixed", fixed: 1000 }));
    const raised = await put(
      `data/commissions/${fixed["id"]}`,
      { data: { fixed: 900000 }, version: fixed["version"] },
      editor.as,
    );
    expect(raised.status).toBe(409);

    const percent = await approve(await make({ basis: "Percent", rate: 2 }));
    await ok(
      await put(`data/deals/${deal["id"]}`, {
        data: { value: 90000000 },
        version: deal["version"],
      }),
    );
    const noted = await ok<Any>(
      await put(
        `data/commissions/${percent["id"]}`,
        { data: { notes: "Call first" }, version: percent["version"] },
        editor.as,
      ),
    );
    expect(noted["amount"]).toBe(100000);
  });

  it("a deal can't skip approval by going straight to Agreement", async () => {
    const deal = await setup("Agreement");
    const clerk = await person("clerk", [
      await role("Deal clerk", ["deals.view", "deals.viewAll", "deals.edit"]),
    ]);
    const move = (stage: string, version: number, as = {}) =>
      put(`data/deals/${deal["id"]}`, { data: { stage }, version }, as);
    expect((await move("Agreement", deal["version"], clerk.as)).status).toBe(403);
    const booked = await ok<Any>(await move("Booked", deal["version"]));
    expect((await move("Agreement", booked["version"], clerk.as)).status).toBe(200);
  });
});

it("changing someone's sign-in address needs the right to reset passwords", async () => {
  const target = await person("target", ["read-only"]);
  const view = ["users.view", "users.edit"];
  const readOnly = (await ok<Any[]>(await call("roles"))).find((r) => r["id"] === "read-only")!;
  const editor = await person("usereditor", [
    await role("User editor", [...view, ...readOnly["permissions"]]),
  ]);
  const input = { ...blank, name: target.name, roles: target.roles };
  const change = (email: string, as = {}) => put(`users/${target.id}`, { ...input, email }, as);

  expect((await change(target.email, editor.as)).status, "other details").toBe(200);
  expect((await change("mine@adhira.test", editor.as)).status).toBe(403);
  expect((await change("moved@adhira.test")).status).toBe(200);
  expect((await call("dashboard", "GET", undefined, target.as)).status, "signed out").toBe(401);
});

it("adds protective headers without replacing stricter ones", () => {
  const page = withSecurityHeaders(new Request(`${ORIGIN}/`), new Response("x"));
  expect(page.headers.get("x-content-type-options")).toBe("nosniff");
  expect(page.headers.get("content-security-policy")).not.toContain("frame-ancestors");
  const admin = withSecurityHeaders(new Request(`${ORIGIN}/admin`), new Response("x"));
  expect(admin.headers.get("content-security-policy")).toContain("frame-ancestors 'self'");
  const file = withSecurityHeaders(
    new Request(`${ORIGIN}/api/admin/file/1/full`),
    new Response("x", { headers: { "content-security-policy": "sandbox" } }),
  );
  expect(file.headers.get("content-security-policy")).toBe("sandbox");
  const moved = withSecurityHeaders(
    new Request(`${ORIGIN}/old`),
    new Response(null, { status: 301, headers: { location: "/" } }),
  );
  expect([moved.status, moved.headers.get("location")]).toEqual([301, "/"]);
});
