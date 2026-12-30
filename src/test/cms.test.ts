// @vitest-environment node
import { describe, expect, it } from "vitest";
import { handleAdmin } from "@/lib/cms/api.server";
import { db } from "@/lib/cms/db.server";
import { DEFAULTS, DOC_KEYS } from "@/lib/cms/documents";
import { saveEnquiry } from "@/lib/cms/enquiry.server";
import { ALL_PERMISSIONS, DEFAULT_ROLES } from "@/lib/cms/permissions";
import { noteMissing, redirectFor } from "@/lib/cms/redirects.server";
import { BUILT_IN, projectsForSection } from "@/lib/cms/site";
import { loadSite, robots, sitemap } from "@/lib/cms/site.server";
import { call, ok, ORIGIN, picture, place, uploaded } from "./media-helper";

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const get = async (path: string, as = {}) => ok<Any>(await call(path, "GET", undefined, as));
const post = async (path: string, body: unknown = {}, as = {}) =>
  ok<Any>(await call(path, "POST", body, as));
const status = async (path: string, method = "GET", body?: unknown, as = {}) =>
  (await call(path, method, body, as)).status;
const site = (query: { project?: string; preview?: string } = {}, cookie = "") =>
  loadSite(new Request(`${ORIGIN}/`, { headers: { cookie } }), query);
const edit = async (path: string, change: Any, as = {}) => {
  const now = await get(`content/${path}`, as);
  return ok<Any>(
    await call(
      `content/${path}`,
      "PUT",
      { data: { ...now["draft"], ...change }, version: now["version"] },
      as,
    ),
  );
};
const publish = async (path: string, as = {}) =>
  post(`content/${path}/publish`, { version: (await get(`content/${path}`, as))["version"] }, as);

const PASSWORD = "a-long-test-passphrase";
async function person(name: string, roles: string[]) {
  const made = await post("users", {
    name,
    email: `${name}@adhira.test`,
    phone: "",
    job_title: "",
    department: "",
    photo: "",
    notes: "",
    manager_id: null,
    roles,
  });
  const token = new URL(made["path"], ORIGIN).searchParams.get("welcome")!;
  const res = await call(
    "welcome",
    "POST",
    { token, password: PASSWORD },
    { cookie: "", "x-forwarded-for": name },
  );
  expect(res.status).toBe(200);
  return {
    id: made["id"] as string,
    token,
    as: { cookie: res.headers.get("set-cookie")!.split(";")[0]! },
  };
}

describe("website content", () => {
  it("shows exactly the original website before anything is edited", async () => {
    const live = (await site())!;
    for (const key of DOC_KEYS) expect(BUILT_IN.docs[key]).toMatchObject(live.docs[key] as object);
    expect(live.docs.faq).toEqual(BUILT_IN.docs.faq);
    expect(live.projects).toEqual(BUILT_IN.projects);
    expect(live.domains).toEqual(BUILT_IN.domains);
    expect(live.filters).toEqual(BUILT_IN.filters);
    expect(live.blogs.map(({ excerpt: _, ...b }) => b)).toEqual(
      BUILT_IN.blogs.map(({ excerpt: _, ...b }) => b),
    );
    expect(Object.keys(live.images)).toEqual([]);
  });

  it("scenario 1: a phone number edited in one place changes everywhere", async () => {
    await edit("documents/business", { phone: "98765 00000" });
    expect((await site())!.docs.business.phone, "drafts stay private").toBe(
      DEFAULTS.business.phone,
    );
    await publish("documents/business");
    const live = (await site())!;
    expect(live.docs.business.phone).toBe("98765 00000");
    expect(JSON.stringify(live.head.structured)).toContain("+919876500000");
    expect(JSON.stringify(live.docs), "team-only fields never leave the server").not.toContain(
      '"gst"',
    );
  });

  it("reviews saved before stars existed still save, and only show stars that were filled in", async () => {
    const items = DEFAULTS.reviews.items.map(({ stars: _, when: __, ...old }, i) =>
      i ? old : { ...old, stars: 5, when: "May 2026" },
    );
    await edit("documents/reviews", { items });
    await publish("documents/reviews");
    const shown = (await site())!.docs.reviews.items;
    expect(shown[0]).toMatchObject({ stars: 5, when: "May 2026" });
    expect(shown[1]).toMatchObject({ stars: null, when: "" });
    const now = await get("content/documents/reviews");
    const wrong = items.map((r) => ({ ...r, stars: 6 }));
    expect(
      await status("content/documents/reviews", "PUT", {
        data: { ...now["draft"], items: wrong },
        version: now["version"],
      }),
    ).toBe(400);
  });

  it("every part of the site saves and publishes unchanged, and rejects unsafe input", async () => {
    for (const key of DOC_KEYS) {
      await edit(`documents/${key}`, {});
      await publish(`documents/${key}`);
    }
    const bad = async (key: string, change: Any) => {
      const now = await get(`content/documents/${key}`);
      return status(`content/documents/${key}`, "PUT", {
        data: { ...now["draft"], ...change },
        version: now["version"],
      });
    };
    expect(await bad("header", { ctaHref: "javascript:alert(1)" })).toBe(400);
    expect(
      await bad("business", { mapEmbed: '<iframe src="https://evil.example/x"></iframe>' }),
    ).toBe(400);
    expect(await bad("hero", { slides: [] })).toBe(400);
    expect(await bad("faq", { extra: 1 })).toBe(400);
    expect(await bad("seo.site", { robotsExtra: ["/"] })).toBe(400);
    expect(await status("content/documents/nothing")).toBe(404);
  });

  it("two people editing the same text don't overwrite each other", async () => {
    const now = await get("content/documents/faq");
    const send = (heading: string) =>
      status("content/documents/faq", "PUT", {
        data: { ...now["draft"], heading },
        version: now["version"],
      });
    expect([await send("First"), await send("Second")]).toEqual([200, 409]);
    await post("content/documents/faq/discard");
    expect((await get("content/documents/faq"))["draft"].heading).toBe(DEFAULTS.faq.heading);
  });

  it("scenario 2: a new hero slide is previewed, then published with its image", async () => {
    const { asset } = await uploaded(await picture().jpeg().toBuffer(), "slide.jpg", "hero");
    const slides = [
      ...DEFAULTS.hero.slides,
      { id: "new1", on: true, name: "New", from: null, until: null },
    ];
    await edit("documents/hero", { slides });
    expect(
      await status("content/documents/hero/publish", "POST", {
        version: (await get("content/documents/hero"))["version"],
      }),
      "no image yet",
    ).toBe(409);
    await ok(await place("hero.new1", asset));
    expect((await site())!.docs.hero.slides).toHaveLength(DEFAULTS.hero.slides.length);
    expect(await site({ preview: "documents:hero" }), "previews need a login").toBeNull();
    const { cookie } = await import("./media-helper");
    const preview = (await site({ preview: "documents:hero" }, cookie))!;
    expect(preview.images["hero.new1"]![0]!.src).toContain("/api/admin/file/");
    expect(preview.head.robots).toContain("noindex");
    await publish("documents/hero");
    const live = (await site())!;
    expect(live.docs.hero.slides).toHaveLength(slides.length);
    expect(live.images["hero.new1"]![0]!.src).toMatch(/^\/media\//);
  });

  it("schedules start and end by themselves, and bring the old text back", async () => {
    const now = await edit("documents/why", { heading: "For a festival" });
    const later = (ms: number) => new Date(Date.now() + ms).toISOString();
    expect(
      await status("content/documents/why/schedule", "POST", {
        version: now["version"],
        publishAt: later(-1000),
        unpublishAt: null,
      }),
    ).toBe(400);
    await post("content/documents/why/schedule", {
      version: now["version"],
      publishAt: later(60_000),
      unpublishAt: later(120_000),
    });
    expect((await site())!.docs.why.heading).toBe(DEFAULTS.why.heading);
    const on = await db();
    await on.query(
      "update adhira.documents set publish_at = now() - interval '1 second' where id = 'why'",
    );
    expect((await site())!.docs.why.heading).toBe("For a festival");
    await on.query(
      "update adhira.documents set unpublish_at = now() - interval '1 second' where id = 'why'",
    );
    expect((await site())!.docs.why.heading).toBe(DEFAULTS.why.heading);
  });

  it("older versions can be brought back", async () => {
    await edit("documents/journey", { heading: "One" });
    await publish("documents/journey");
    await edit("documents/journey", { heading: "Two" });
    await publish("documents/journey");
    const list = (await get("content/documents/journey/revisions")) as unknown as Any[];
    const one = list.find((r) => r["action"] === "Published" && r["data"].data.heading === "One")!;
    await post(`content/documents/journey/revisions/${one["id"]}`);
    await publish("documents/journey");
    expect((await site())!.docs.journey.heading).toBe("One");
  });

  it("sections can be hidden and reordered, but not the hero or the form", async () => {
    const sections = DEFAULTS.layout.sections.map((s) => ({ ...s, on: s.id !== "gallery" }));
    await edit("documents/layout", { sections: [...sections].reverse() });
    await publish("documents/layout");
    const live = (await site())!;
    expect(live.docs.layout.sections[0]!.id).toBe("visit");
    expect(live.docs.header.links.some((l) => l.href === "#gallery")).toBe(false);
    const now = await get("content/documents/layout");
    expect(
      await status("content/documents/layout", "PUT", {
        data: { sections: sections.map((s) => ({ ...s, on: s.id !== "visit" })) },
        version: now["version"],
      }),
    ).toBe(400);
    await edit("documents/layout", DEFAULTS.layout);
    await publish("documents/layout");
  });
});

describe("properties", () => {
  it("scenarios 3 to 5: create, publish, change price, mark sold, and remove a property", async () => {
    const p = await post("content/properties", { name: "Riverside 2 BHK" });
    const id = p["id"] as string;
    expect((await site())!.projects.some((x) => x.id === id)).toBe(false);
    expect(
      await status(`content/properties/${id}/publish`, "POST", { version: p["version"] }),
      "not complete",
    ).toBe(400);
    await edit(`properties/${id}`, {
      category: "residential",
      type: "type-residential-na-plots",
      bhk: "bhk-2-bhk",
      construction: "construction-ongoing",
      summary: "Two bedrooms by the river.",
      place: "Baner, Pune",
      mapQuery: "Baner, Pune",
      onRequest: false,
      price: 8500000,
      carpet: 780,
      amenities: [],
      rera: "P521000",
      reraChecked: false,
    });
    expect(
      await status(`content/properties/${id}/publish`, "POST", {
        version: (await get(`content/properties/${id}`))["version"],
      }),
      "no cover",
    ).toBe(409);
    const { asset } = await uploaded(await picture().jpeg().toBuffer(), "cover.jpg");
    await ok(await place(`project.${id}.cover`, asset));
    await publish(`properties/${id}`);
    let live = (await site())!.projects.find((x) => x.id === id)!;
    expect(live).toMatchObject({ price: "₹85 L", place: "Baner, Pune" });
    expect(live.facts).toContainEqual({ label: "Carpet area", value: "780 sq.ft" });
    expect(JSON.stringify(live), "unchecked RERA numbers are never published").not.toContain(
      "P521000",
    );
    expect(await sitemap(new Request(`${ORIGIN}/sitemap.xml`))).toContain(`project=${id}`);

    await edit(`properties/${id}`, { price: 9000000 });
    expect((await site())!.projects.find((x) => x.id === id)!.price).toBe("₹85 L");
    await publish(`properties/${id}`);
    await ok(await call(`content/properties/${id}`, "PATCH", { availability: "Sold" }));
    live = (await site())!.projects.find((x) => x.id === id)!;
    expect(live.price).toBe("₹90 L");
    expect(live.facts).toContainEqual({ label: "Availability", value: "Sold" });

    await edit(`properties/${id}`, { slug: "riverside-baner" });
    await publish(`properties/${id}`);
    const moved = await redirectFor(new Request(`${ORIGIN}/?project=${id}`));
    expect([moved!.status, moved!.headers.get("location")]).toEqual([
      301,
      "/?project=riverside-baner",
    ]);
    expect((await site({ project: "riverside-baner" }))!.head.canonical).toContain(
      "project=riverside-baner",
    );

    await ok(await call(`content/properties/${id}`, "PATCH", { featured: true }));
    const listed = async () => projectsForSection((await site())!).some((x) => x.id === id);
    expect(await listed()).toBe(true);
    await post(`content/properties/${id}/unpublish`);
    expect(await listed()).toBe(false);
    await publish(`properties/${id}`);
    expect(await listed()).toBe(true);

    await post(`content/properties/${id}/archive`);
    expect(await site({ project: "riverside-baner" }), "archived pages are gone").toBeNull();
    expect(await sitemap(new Request(`${ORIGIN}/sitemap.xml`))).not.toContain("riverside-baner");
    await post(`content/properties/${id}/restore`);
    expect((await get(`content/properties/${id}`))["status"], "comes back as a draft").toBe(
      "draft",
    );
    await post(`content/properties/${id}/trash`);
    expect(await status(`content/properties/${id}/purge`, "POST", { confirm: "wrong" })).toBe(400);
    await post(`content/properties/${id}/purge`, { confirm: "Riverside 2 BHK" });
    expect(await status(`content/properties/${id}`)).toBe(404);
  });

  it("duplicates, reorders, hides and lists in bulk", async () => {
    const copy = await post("content/properties", { name: "Vedpuram Two", from: "vedpuram" });
    expect(copy["draft"].summary.length).toBeGreaterThan(10);
    const ids = ((await get("content/properties"))["items"] as Any[]).map((x) => x["id"] as string);
    const live = (await site())!.projects.map((p) => p.id);
    await post("content/properties/order", { ids: [...ids].reverse() });
    expect((await site())!.projects[0]!.id).toBe(live.at(-1));
    await post("content/properties/order", { ids });
    await ok(await call("content/properties/warak", "PATCH", { visible: false }));
    expect((await site())!.projects.some((p) => p.id === "warak")).toBe(false);
    await ok(await call("content/properties/warak", "PATCH", { visible: true }));
    const done = await post("content/properties/bulk", {
      ids: [copy["id"], "nothing"],
      action: "trash",
    });
    expect(done).toMatchObject({ done: 1, failed: 1 });
  });

  it("lists: a new domain appears once it has a photo; used entries can't be deleted", async () => {
    const made = await post("data/master:category", { data: { name: "Hill plots", active: true } });
    expect((await site())!.domains.some((d) => d.name === "Hill plots")).toBe(false);
    const { asset } = await uploaded(await picture().jpeg().toBuffer(), "hill.jpg");
    await ok(await place(`category.${made["id"]}`, asset));
    await post("publish", { slots: [`category.${made["id"]}`] });
    expect((await site())!.domains.some((d) => d.name === "Hill plots")).toBe(true);
    expect(await status("data/master:category/residential/trash", "POST", {})).toBe(409);
    await post(`data/master:category/${made["id"]}/trash`);
    expect((await site())!.domains.some((d) => d.name === "Hill plots")).toBe(false);
    expect(
      await status("data/master:category", "POST", { data: { name: "residential", active: true } }),
      "duplicate name",
    ).toBe(409);
  });

  it("exports and imports with checks, as drafts only", async () => {
    const csv = await (await call("export/properties")).text();
    expect(csv).toContain("Vedpuram");
    const text =
      'Title,Domain,Property type,Stage,Place as shown,Price\r\n"Sunrise, Phase 1",Residential,,Ongoing,Wakad,"45,00,000"\r\nBroken,No such domain,,,,\r\n';
    const check = await post("importfile/properties", { text, commit: false });
    expect(check).toMatchObject({ rows: 2, ready: 1, saved: 0 });
    expect(await post("importfile/properties", { text, commit: true })).toMatchObject({ saved: 1 });
    const added = ((await get("content/properties"))["items"] as Any[]).find(
      (p) => p["name"] === "Sunrise, Phase 1",
    )!;
    expect(added["status"]).toBe("draft");
  });
});

describe("people and roles", () => {
  it("scenario 6: a custom role works, can't grow itself, and stops working when suspended", async () => {
    const role = await post("roles", {
      name: "FAQ writer",
      description: "",
      permissions: ["dashboard.view", "sections.view", "sections.edit"],
    });
    const u = await person("writer", [role["id"]]);
    expect((await get("session", u.as))["user"].permissions).toHaveLength(3);
    await edit("documents/faq", { heading: "Asked often" }, u.as);
    const v = (await get("content/documents/faq", u.as))["version"];
    expect(await status("content/documents/faq/publish", "POST", { version: v }, u.as)).toBe(403);
    for (const path of [
      "users",
      "roles",
      "data/leads",
      "audit",
      "backups",
      "content/properties",
      "library",
      "security",
      "health",
      "export/leads",
      "reports/source",
    ])
      expect(await status(path, "GET", undefined, u.as), path).toBe(403);
    expect(
      await status(
        `roles/${role["id"]}`,
        "PUT",
        { name: "FAQ writer", description: "", permissions: ALL_PERMISSIONS },
        u.as,
      ),
    ).toBe(403);
    // Rights follow the role at once.
    await ok(
      await call(`roles/${role["id"]}`, "PUT", {
        name: "FAQ writer",
        description: "",
        permissions: ["dashboard.view", "sections.view", "sections.edit", "sections.publish"],
      }),
    );
    await publish("documents/faq", u.as);
    expect((await site())!.docs.faq.heading).toBe("Asked often");
    expect(await status(`roles/${role["id"]}/delete`, "POST", {}), "still in use").toBe(409);
    await post(`users/${u.id}/status`, { status: "suspended" });
    expect(await status("dashboard", "GET", undefined, u.as)).toBe(401);
    expect(
      await status(
        "login",
        "POST",
        { email: "writer@adhira.test", password: PASSWORD },
        { cookie: "" },
      ),
    ).toBe(401);
  });

  it("a person can hold every role, and a refused form names the field", async () => {
    const person = {
      name: "Every Role",
      email: "every@adhira.test",
      phone: "",
      job_title: "",
      department: "",
      photo: "",
      notes: "",
      manager_id: null,
      roles: DEFAULT_ROLES.map((r) => r.id),
    };
    expect((await post("users", person))["path"]).toContain("welcome=");
    const res = await call("users", "POST", { ...person, job_title: "x".repeat(200) });
    expect((await res.json())["error"]).toContain("job title");
  });

  it("invitation links work once, and never show the password", async () => {
    const u = await person("once", ["read-only"]);
    expect(
      await status("welcome", "POST", { token: u.token }, { cookie: "" }),
    ).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(await get("users"))).not.toMatch(/password|scrypt/);
    expect(JSON.stringify(await get("audit"))).not.toContain(PASSWORD);
    expect(JSON.stringify(await get("audit"))).not.toContain(u.token);
  });

  it("nobody hands out more than they have; the last Super Admin stays", async () => {
    const admin = await person("boss", ["admin"]);
    const base = {
      phone: "",
      job_title: "",
      department: "",
      photo: "",
      notes: "",
      manager_id: null,
    };
    expect(
      await status(
        "users",
        "POST",
        { ...base, name: "Sneaky", email: "s@adhira.test", roles: ["super-admin"] },
        admin.as,
      ),
    ).toBe(403);
    const owner = ((await get("users")) as unknown as Any[]).find(
      (x) => x["status"] === "active" && x["roles"].includes("super-admin"),
    )!;
    expect(
      await status(`users/${owner["id"]}/status`, "POST", { status: "suspended" }, admin.as),
    ).toBe(403);
    expect(await status(`users/${owner["id"]}/reset`, "POST", {}, admin.as)).toBe(403);
    expect(
      await status(`users/${owner["id"]}`, "PUT", {
        ...base,
        name: owner["name"],
        email: owner["email"],
        roles: ["admin"],
      }),
    ).toBe(409);
    expect(
      await status("roles/admin", "PUT", { name: "Admin", description: "", permissions: [] }),
    ).toBe(409);
  });

  it("each built-in role reaches only its own modules", async () => {
    const doors: Record<string, string> = {
      "properties.view": "content/properties",
      "leads.view": "data/leads",
      "customers.view": "data/customers",
      "deals.view": "data/deals",
      "commissions.view": "data/commissions",
      "users.view": "users",
      "audit.view": "audit",
      "backups.view": "backups",
      "seo.view": "seo",
      "media.view": "library",
      "reports.view": "reports",
      "sections.view": "content/documents/faq",
      "hero.view": "content/documents/hero",
    };
    for (const [i, role] of DEFAULT_ROLES.filter((r) => r.id !== "super-admin").entries()) {
      const u = await person(`role${i}`, [role.id]);
      for (const [perm, path] of Object.entries(doors))
        expect(await status(path, "GET", undefined, u.as), `${role.id} ${path}`).toBe(
          role.permissions.includes(perm) ? 200 : 403,
        );
    }
  }, 60_000);
});

describe("customers and sales", () => {
  const enquiry = (phone: string, key = crypto.randomUUID(), more = {}) =>
    saveEnquiry(
      new Request(`${ORIGIN}/`, { headers: { "x-forwarded-for": `1.1.1.${phone.slice(-2)}` } }),
      {
        name: "Asha Kulkarni",
        phone,
        project: "Vedpuram",
        date: "2027-01-10",
        key,
        seconds: 20,
        ...more,
      },
    );
  const leads = async (q = "", as = {}) =>
    (await get(`data/leads?q=${encodeURIComponent(q)}`, as)) as {
      items: Any[];
      total: number;
      names: Any;
    };

  it("scenario 7: a website enquiry becomes one lead, with a notification", async () => {
    const key = crypto.randomUUID();
    await enquiry("9876543210", key);
    await enquiry("9876543210", key);
    await enquiry("9876543210");
    await enquiry("9876543299", undefined, { seconds: 0.3 });
    const { items, names } = await leads("Asha");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      stage: "New Enquiry",
      source: "Website",
      preferred_date: "2027-01-10",
      property_id: "vedpuram",
    });
    expect(items[0]).not.toHaveProperty("request_key");
    expect(names["vedpuram"]).toBe("Vedpuram");
    expect(
      (await get("notifications"))["items"].some(
        (n: Any) => n["title"] === "New enquiry: Asha Kulkarni",
      ),
    ).toBe(true);
    await expect(enquiry("123")).rejects.toThrow(/phone/);
  });

  it("scenario 8: assign, follow up, visit, book and convert, and the agent sees only their own", async () => {
    const agent = await person("agent", ["sales-agent"]);
    const lead = (await leads("Asha")).items[0]!;
    expect((await leads("", agent.as)).total).toBe(0);
    expect(await status(`person/leads/${lead["id"]}`, "GET", undefined, agent.as)).toBe(404);
    await ok(
      await call(`data/leads/${lead["id"]}`, "PUT", {
        data: { assigned_to: agent.id },
        version: lead["version"],
      }),
    );
    expect((await leads("", agent.as)).total).toBe(1);
    expect((await get("notifications", agent.as))["items"][0].title).toContain("assigned to you");
    expect(
      await status(
        `data/leads/${lead["id"]}`,
        "PUT",
        { data: { assigned_to: null }, version: lead["version"] + 1 },
        agent.as,
      ),
      "agents can't reassign",
    ).toBe(403);

    await post(
      `person/leads/${lead["id"]}/activity`,
      { kind: "call", body: "Wants a corner plot" },
      agent.as,
    );
    await post(
      "data/tasks",
      {
        data: {
          title: "Call back",
          kind: "Call",
          due_at: "2027-01-02T10:00:00+05:30",
          priority: "High",
          status: "Open",
          lead_id: lead["id"],
        },
      },
      agent.as,
    );
    const at = "2027-01-10T11:00:00+05:30";
    const visit = {
      lead_id: lead["id"],
      property_id: "vedpuram",
      starts_at: at,
      minutes: 60,
      status: "Scheduled",
      assigned_to: agent.id,
    };
    const v = await post("data/visits", { data: visit });
    expect(
      await status("data/visits", "POST", {
        data: { ...visit, starts_at: "2027-01-10T11:30:00+05:30" },
      }),
      "clash",
    ).toBe(422);
    await post("data/visits", { data: { ...visit, starts_at: "2027-01-10T12:00:00+05:30" } });
    expect(
      (
        (await get(
          `calendar?from=2027-01-01T00:00:00Z&to=2027-02-01T00:00:00Z`,
          agent.as,
        )) as unknown as Any[]
      ).length,
    ).toBe(3);
    await ok(
      await call(
        `data/visits/${v["id"]}`,
        "PUT",
        {
          data: {
            status: "Completed",
            feedback: "Liked it",
            next_follow_up: "2027-01-12T10:00:00+05:30",
          },
          version: v["version"],
        },
        agent.as,
      ),
    );
    let p = await get(`person/leads/${lead["id"]}`, agent.as);
    expect(p["record"].stage).toBe("Site Visit Completed");
    expect(p["tasks"].items).toHaveLength(2);

    const best = (await get(`person/leads/${lead["id"]}/matches`, agent.as)) as unknown as Any[];
    expect(best[0]).toMatchObject({ id: "vedpuram", public: true });
    await post(`person/leads/${lead["id"]}/shortlist`, { property: "vedpuram" }, agent.as);
    await post(
      `person/leads/${lead["id"]}/shortlist`,
      { property: "vedpuram", feedback: "Near the road", reaction: "Liked" },
      agent.as,
    );
    expect(await status(`person/leads/${lead["id"]}/convert`, "POST", {}, agent.as)).toBe(200);
    p = await get(`person/leads/${lead["id"]}`);
    expect(p["record"].stage).toBe("Converted");
    const customer = p["record"].customer_id as string;
    expect((await get(`person/customers/${customer}`))["visits"].items).toHaveLength(2);

    const deal = await post("data/deals", {
      data: {
        title: "Plot 7",
        customer_id: customer,
        lead_id: lead["id"],
        property_id: "vedpuram",
        unit: "7",
        stage: "Booked",
        value: 5000000,
      },
    });
    expect(
      await status("data/deals", "POST", {
        data: {
          title: "Plot 7 again",
          customer_id: customer,
          property_id: "vedpuram",
          unit: "7",
          stage: "Booked",
          value: 1,
        },
      }),
      "booked twice",
    ).toBe(409);
    const c = await post("data/commissions", {
      data: {
        deal_id: deal["id"],
        user_id: agent.id,
        basis: "Percent",
        rate: 2,
        status: "Pending",
      },
    });
    expect(c["amount"]).toBe(100000);
    expect(
      await status(`data/deals/${deal["id"]}`, "PUT", {
        data: { stage: "Cancelled" },
        version: deal["version"],
      }),
      "needs a reason",
    ).toBe(400);
    const accountant = await person("money", ["accountant"]);
    expect(
      await status(
        `data/commissions/${c["id"]}`,
        "PUT",
        { data: { status: "Approved" }, version: c["version"] },
        agent.as,
      ),
    ).toBe(403);
    await ok(
      await call(
        `data/commissions/${c["id"]}`,
        "PUT",
        { data: { status: "Approved" }, version: c["version"] },
        accountant.as,
      ),
    );
    expect((await get("dashboard"))["commissions"].approved).toBe(100000);
  });

  it("board, stages, merging, bulk and trash", async () => {
    const add = (name: string, phone: string) =>
      post("data/leads", {
        data: { name, phone, stage: "New Enquiry", priority: "Low", source: "Walk-in" },
      });
    const [a, b] = [await add("Ravi", "9800000001"), await add("Ravi P", "+91 98000 00001")];
    expect((await get(`person/leads/${a["id"]}`))["duplicates"].map((d: Any) => d["id"])).toEqual([
      b["id"],
    ]);
    await post(`person/leads/${b["id"]}/activity`, { kind: "note", body: "From the exhibition" });
    await post(`person/leads/${a["id"]}/merge`, { other: b["id"] });
    expect(JSON.stringify((await get(`person/leads/${a["id"]}`))["activities"])).toContain(
      "exhibition",
    );
    expect(
      await status(`person/leads/${a["id"]}/stage`, "POST", { stage: "Lost", reason: "" }),
    ).toBe(400);
    await post(`person/leads/${a["id"]}/stage`, { stage: "Lost", reason: "Bought elsewhere" });
    expect((await get("board"))["counts"]["Lost"]).toBe(1);
    await edit("documents/settings", { hiddenStages: ["On Hold"] });
    await publish("documents/settings");
    expect((await get("board"))["hiddenStages"]).toEqual(["On Hold"]);
    expect(await post("data/leads/bulk", { ids: [a["id"]], action: "archive" })).toMatchObject({
      done: 1,
    });
    await post(`data/leads/${a["id"]}/restore`);
    await post(`data/leads/${a["id"]}/trash`);
    expect((await get("data/leads?show=trash"))["total"]).toBe(2);
    expect(await status(`data/leads/${a["id"]}/purge`, "POST", {})).toBe(400);
    await post(`data/leads/${a["id"]}/purge`, { confirm: "DELETE" });
  });

  it("files stay private and are what they claim to be", async () => {
    const c = ((await get("data/customers"))["items"] as Any[])[0]!;
    const pdf = Buffer.from("%PDF-1.4 test");
    expect(
      await status(`files/customer/${c["id"]}?name=fake.pdf`, "PUT", Buffer.from("MZ not a pdf")),
    ).toBe(415);
    expect(await status(`files/customer/${c["id"]}?name=run.exe`, "PUT", pdf)).toBe(415);
    const f = await ok<Any>(await call(`files/customer/${c["id"]}?name=agreement.pdf`, "PUT", pdf));
    const res = await call(`files/open/${f["id"]}`);
    expect(res.headers.get("content-disposition")).toContain("agreement.pdf");
    expect(await status(`files/open/${f["id"]}`, "GET", undefined, { cookie: "" })).toBe(401);
    const manager = await person("props", ["property-manager"]);
    expect(await status(`files/open/${f["id"]}`, "GET", undefined, manager.as)).toBe(403);
    await ok(await call(`files/${f["id"]}`, "DELETE", {}));
  });

  it("spreadsheets can't carry formulas, and lead files are checked", async () => {
    await post("data/leads", {
      data: {
        name: '=HYPERLINK("x")',
        phone: "9800000099",
        stage: "New Enquiry",
        priority: "Low",
        source: "Other",
      },
    });
    expect(await (await call("export/leads")).text()).toContain(`"'=HYPERLINK(""x"")"`);
    const text =
      "Name,Phone,Source\r\nMeera,9811111111,Referral\r\nMeera again,9811111111,Referral\r\nNo phone,,\r\n";
    expect(await post("importfile/leads", { text, commit: true })).toMatchObject({
      rows: 3,
      saved: 1,
    });
  });

  it("reports and exports work for every report", async () => {
    const list = (await get("reports")) as unknown as Any[];
    expect(list.length).toBe(9);
    const range = "from=2020-01-01T00:00:00Z&to=2100-01-01T00:00:00Z";
    for (const r of list) {
      expect(Array.isArray((await get(`reports/${r["id"]}?${range}`))["rows"]), r["id"]).toBe(true);
      expect(await status(`reportfile/${r["id"]}?${range}`)).toBe(200);
    }
  });
});

describe("running the panel", () => {
  it("scenario 11: backup, change, restore", async () => {
    const b = await post("backups", { note: "Before the change" });
    const file = await (await call(`backupfile/${b["id"]}`)).text();
    expect(file).not.toMatch(/scrypt|password_hash/);
    await edit("documents/hero", { line1: "Oops" });
    await publish("documents/hero");
    await post("content/properties/warak/archive");
    const before = (await get("data/leads"))["total"];
    expect(await status(`backups/${b["id"]}/restore`, "POST", { confirm: "yes" })).toBe(400);
    await post(`backups/${b["id"]}/restore`, { confirm: "RESTORE" });
    const live = (await site())!;
    expect(live.docs.hero.line1).toBe(DEFAULTS.hero.line1);
    expect(live.projects.some((p) => p.id === "warak")).toBe(true);
    expect((await get("data/leads"))["total"], "customer data is untouched").toBe(before);
    expect(((await get("backups")) as unknown as Any[]).length, "a safety copy was made").toBe(2);
  });

  it("audit log records who did what and can't be changed", async () => {
    const log = await get("audit?q=Published");
    expect(log["total"]).toBeGreaterThan(5);
    await expect((await db()).query("delete from adhira.audit_logs")).rejects.toThrow();
    await expect((await db()).query("update adhira.audit_logs set actor = 'x'")).rejects.toThrow();
    expect(await status("auditfile")).toBe(200);
  });

  it("redirects: no circles, no admin addresses, and missing pages are listed", async () => {
    const add = (source: string, target: string) =>
      status("data/redirects", "POST", { data: { source, target, kind: "302", active: true } });
    expect(await add("/old", "/new")).toBe(200);
    expect(await add("/new", "/old")).toBe(409);
    expect(await add("/admin", "/")).toBe(400);
    expect(await add("/x", "javascript:alert(1)")).toBe(400);
    const res = await redirectFor(new Request(`${ORIGIN}/old/`));
    expect([res!.status, res!.headers.get("location")]).toEqual([302, "/new"]);
    await noteMissing(new Request(`${ORIGIN}/lost-page`));
    expect((await get("seo"))["missing"][0].path).toBe("/lost-page");
  });

  it("health, integrations, security, embeds and overview answer", async () => {
    const h = await get("health");
    expect(h["checks"].filter((c: Any) => c["ok"] === false).map((c: Any) => c["name"])).toEqual(
      [],
    );
    for (const path of ["integrations", "security", "embeds", "overview", "drafts", "seo"])
      await get(path);
    expect(await robots(new Request(`${ORIGIN}/robots.txt`))).toContain("Disallow: /admin");
  });

  it("requests without a login are refused on every address", async () => {
    for (const path of [
      "dashboard",
      "overview",
      "content/documents/faq",
      "content/properties",
      "data/leads",
      "board",
      "calendar",
      "export/leads",
      "users",
      "roles",
      "audit",
      "backups",
      "health",
      "notifications",
      "options/users",
      "reports",
      "seo",
    ])
      expect(await status(path, "GET", undefined, { cookie: "" }), path).toBe(401);
    const res = await handleAdmin(
      new Request(`${ORIGIN}/api/admin/data/leads`, { method: "POST", body: "{}" }),
    );
    expect(res.status, "writes need the site's own origin").toBe(403);
  });
});
