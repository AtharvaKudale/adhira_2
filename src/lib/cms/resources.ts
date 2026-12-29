import type { Field } from "./fields";
import { AVAILABILITY, MASTER, type MasterKind } from "./catalog";

/* Business records. One description drives the form, the table, validation, and the export file. */

export const STAGES = [
  "New Enquiry",
  "Contact Pending",
  "Contacted",
  "Qualified",
  "Property Shortlisted",
  "Site Visit Scheduled",
  "Site Visit Completed",
  "Negotiation",
  "Booking Pending",
  "Booked",
  "Converted",
  "Lost",
  "On Hold",
] as const;
export const PRIORITIES = ["Low", "Medium", "High", "Urgent"] as const;
export const SOURCES = [
  "Website",
  "Phone call",
  "WhatsApp",
  "Walk-in",
  "Referral",
  "Facebook",
  "Instagram",
  "Google",
  "Property portal",
  "Exhibition",
  "Other",
] as const;
export const DEAL_STAGES = [
  "Negotiation",
  "Booking Pending",
  "Booked",
  "Agreement",
  "Completed",
  "Cancelled",
] as const;
export const VISIT_STATUS = [
  "Scheduled",
  "Confirmed",
  "Completed",
  "Cancelled",
  "No-show",
] as const;
export { AVAILABILITY };

export type Column = {
  key: string;
  label: string;
  kind?: "text" | "date" | "datetime" | "money" | "badge" | "ref";
  wide?: boolean;
};
export type ResourceDef = {
  key: string;
  /** Permission resource. */
  perm: string;
  table: string;
  title: string;
  one: string;
  hint: string;
  fields: Field[];
  columns: Column[];
  search: string[];
  filters: { key: string; label: string; options?: readonly string[]; from?: string }[];
  sort: [string, "asc" | "desc"];
  /** Column naming the person responsible. Without viewAll, staff only see their own. */
  owner?: string;
  name: string;
  /** Values set by the server only. */
  readonly?: string[];
  importable?: boolean;
};

const t = (key: string, label: string, more: Partial<Field> = {}): Field => ({
  key,
  label,
  kind: "text",
  ...more,
});
const sel = (
  key: string,
  label: string,
  options: readonly string[],
  more: Partial<Field> = {},
): Field => ({ key, label, kind: "select", options, ...more });
const ref = (key: string, label: string, from: string, more: Partial<Field> = {}): Field => ({
  key,
  label,
  kind: "ref",
  from,
  ...more,
});
const area = (key: string, label: string, more: Partial<Field> = {}): Field => ({
  key,
  label,
  kind: "area",
  ...more,
});
const req = { required: true } as const;

const wishes = (group: string): Field[] =>
  [
    { key: "budget_min", label: "Budget from", kind: "number" } as Field,
    { key: "budget_max", label: "Budget to", kind: "number" } as Field,
    sel("deal", "Looking to", ["Sale", "Rent"], { help: "Sale means buying." }),
    ref("type_id", "Property type", "master:type"),
    ref("bhk_id", "Configuration", "master:bhk"),
    t("locations", "Preferred locations", { help: "Separate places with commas.", max: 300 }),
    area("requirements", "Requirements", { max: 2000 }),
  ].map((f) => ({ ...f, group }));
const g = (group: string, list: Field[]) => list.map((f) => ({ ...f, group }));

export const RECORDS: Record<string, ResourceDef> = {
  leads: {
    key: "leads",
    perm: "leads",
    table: "leads",
    title: "Leads",
    one: "lead",
    hint: "Everyone who enquired",
    name: "name",
    owner: "assigned_to",
    search: ["name", "phone", "email", "message", "interest"],
    sort: ["created_at", "desc"],
    importable: true,
    fields: [
      ...g("Person", [
        t("name", "Name", { ...req, max: 100 }),
        { key: "phone", label: "Phone", kind: "phone" },
        { key: "email", label: "Email", kind: "email" },
      ]),
      ...g("Enquiry", [
        sel("stage", "Stage", STAGES, req),
        sel("priority", "Priority", PRIORITIES, req),
        sel("source", "Source", SOURCES, req),
        ref("assigned_to", "Assigned to", "users"),
        ref("property_id", "Interested in", "properties"),
        t("interest", "Other interest", { max: 120 }),
        { key: "preferred_date", label: "Preferred visit date", kind: "date" },
        area("message", "Message", { max: 2000 }),
        t("lost_reason", "Reason it was lost", { max: 300 }),
        { key: "tags", label: "Tags", kind: "tags", max: 40 },
      ]),
      ...wishes("Requirements"),
    ],
    columns: [
      { key: "name", label: "Name", wide: true },
      { key: "phone", label: "Phone" },
      { key: "stage", label: "Stage", kind: "badge" },
      { key: "priority", label: "Priority", kind: "badge" },
      { key: "property_id", label: "Property", kind: "ref" },
      { key: "assigned_to", label: "Assigned to", kind: "ref" },
      { key: "source", label: "Source" },
      { key: "created_at", label: "Received", kind: "datetime" },
    ],
    filters: [
      { key: "stage", label: "Stage", options: STAGES },
      { key: "priority", label: "Priority", options: PRIORITIES },
      { key: "source", label: "Source", options: SOURCES },
      { key: "property_id", label: "Property", from: "properties" },
      { key: "assigned_to", label: "Assigned to", from: "users" },
    ],
  },
  customers: {
    key: "customers",
    perm: "customers",
    table: "customers",
    title: "Customers",
    one: "customer",
    hint: "People you do business with",
    name: "name",
    owner: "assigned_to",
    search: ["name", "phone", "email"],
    sort: ["created_at", "desc"],
    fields: [
      ...g("Person", [
        t("name", "Name", { ...req, max: 100 }),
        { key: "phone", label: "Phone", kind: "phone" },
        { key: "email", label: "Email", kind: "email" },
        sel("status", "Status", ["Active", "Dormant", "Closed"], req),
        ref("assigned_to", "Relationship manager", "users"),
        { key: "tags", label: "Tags", kind: "tags", max: 40 },
        area("notes", "Internal notes"),
      ]),
      ...wishes("Requirements"),
    ],
    columns: [
      { key: "name", label: "Name", wide: true },
      { key: "phone", label: "Phone" },
      { key: "email", label: "Email" },
      { key: "status", label: "Status", kind: "badge" },
      { key: "assigned_to", label: "Manager", kind: "ref" },
      { key: "created_at", label: "Added", kind: "date" },
    ],
    filters: [
      { key: "status", label: "Status", options: ["Active", "Dormant", "Closed"] },
      { key: "assigned_to", label: "Manager", from: "users" },
    ],
  },
  tasks: {
    key: "tasks",
    perm: "tasks",
    table: "tasks",
    title: "Follow-ups and tasks",
    one: "task",
    hint: "What has to be done, and when",
    name: "title",
    owner: "assigned_to",
    search: ["title", "notes"],
    sort: ["due_at", "asc"],
    fields: [
      t("title", "What to do", { ...req, max: 160 }),
      sel(
        "kind",
        "Type",
        ["Follow-up", "Call", "WhatsApp", "Email", "Meeting", "Document", "Task"],
        req,
      ),
      { key: "due_at", label: "Due", kind: "datetime", ...req },
      sel("priority", "Priority", PRIORITIES, req),
      sel("status", "Status", ["Open", "Completed", "Cancelled"], req),
      ref("assigned_to", "Assigned to", "users"),
      ref("lead_id", "Lead", "leads"),
      ref("customer_id", "Customer", "customers"),
      ref("property_id", "Property", "properties"),
      area("notes", "Notes"),
      area("outcome", "Outcome", { help: "What happened. Fill in when you complete it." }),
    ],
    columns: [
      { key: "title", label: "Task", wide: true },
      { key: "kind", label: "Type" },
      { key: "due_at", label: "Due", kind: "datetime" },
      { key: "priority", label: "Priority", kind: "badge" },
      { key: "status", label: "Status", kind: "badge" },
      { key: "lead_id", label: "Lead", kind: "ref" },
      { key: "assigned_to", label: "Assigned to", kind: "ref" },
    ],
    filters: [
      { key: "status", label: "Status", options: ["Open", "Completed", "Cancelled"] },
      { key: "priority", label: "Priority", options: PRIORITIES },
      { key: "assigned_to", label: "Assigned to", from: "users" },
    ],
  },
  visits: {
    key: "visits",
    perm: "visits",
    table: "visits",
    title: "Site visits",
    one: "site visit",
    hint: "Who is seeing which property, and when",
    name: "starts_at",
    owner: "assigned_to",
    search: ["meeting_place", "instructions", "feedback"],
    sort: ["starts_at", "desc"],
    fields: [
      ref("lead_id", "Lead", "leads", { help: "Choose a lead or a customer." }),
      ref("customer_id", "Customer", "customers"),
      ref("property_id", "Property", "properties", req),
      { key: "starts_at", label: "Date and time", kind: "datetime", ...req },
      { key: "minutes", label: "Length in minutes", kind: "number", min: 15, max: 600, ...req },
      ref("assigned_to", "Sales agent", "users"),
      sel("status", "Status", VISIT_STATUS, req),
      t("meeting_place", "Meeting place"),
      area("instructions", "Instructions"),
      area("feedback", "Customer feedback"),
      {
        key: "next_follow_up",
        label: "Next follow-up",
        kind: "datetime",
        help: "Creates a follow-up task.",
      },
    ],
    columns: [
      { key: "starts_at", label: "When", kind: "datetime", wide: true },
      { key: "lead_id", label: "Lead", kind: "ref" },
      { key: "customer_id", label: "Customer", kind: "ref" },
      { key: "property_id", label: "Property", kind: "ref" },
      { key: "status", label: "Status", kind: "badge" },
      { key: "assigned_to", label: "Agent", kind: "ref" },
    ],
    filters: [
      { key: "status", label: "Status", options: VISIT_STATUS },
      { key: "property_id", label: "Property", from: "properties" },
      { key: "assigned_to", label: "Agent", from: "users" },
    ],
  },
  deals: {
    key: "deals",
    perm: "deals",
    table: "deals",
    title: "Bookings and deals",
    one: "deal",
    hint: "From negotiation to completion. Records only, no payments are taken.",
    name: "title",
    owner: "assigned_to",
    search: ["title", "unit", "payment_refs"],
    sort: ["created_at", "desc"],
    fields: [
      t("title", "Deal name", { ...req, max: 160 }),
      ref("customer_id", "Customer", "customers", req),
      ref("lead_id", "Lead", "leads"),
      ref("property_id", "Property", "properties", req),
      t("unit", "Plot or unit", { max: 40, help: "The same unit can't be booked twice." }),
      sel("stage", "Stage", DEAL_STAGES, req),
      ref("assigned_to", "Sales agent", "users"),
      { key: "value", label: "Agreed value", kind: "number" },
      { key: "booking_amount", label: "Booking amount", kind: "number" },
      { key: "booking_date", label: "Booking date", kind: "date" },
      { key: "closing_date", label: "Expected closing date", kind: "date" },
      area("payment_refs", "Payment record references", {
        help: "Receipt or transfer numbers. Never card or bank details.",
      }),
      t("cancel_reason", "Cancellation reason"),
      area("notes", "Notes"),
    ],
    columns: [
      { key: "title", label: "Deal", wide: true },
      { key: "customer_id", label: "Customer", kind: "ref" },
      { key: "property_id", label: "Property", kind: "ref" },
      { key: "unit", label: "Unit" },
      { key: "stage", label: "Stage", kind: "badge" },
      { key: "value", label: "Value", kind: "money" },
      { key: "assigned_to", label: "Agent", kind: "ref" },
    ],
    filters: [
      { key: "stage", label: "Stage", options: DEAL_STAGES },
      { key: "property_id", label: "Property", from: "properties" },
      { key: "assigned_to", label: "Agent", from: "users" },
    ],
  },
  commissions: {
    key: "commissions",
    perm: "commissions",
    table: "commissions",
    title: "Commissions",
    one: "commission",
    hint: "Who earns what on each deal. Records only, no payments are made.",
    name: "payee",
    owner: "user_id",
    search: ["payee", "reference", "notes"],
    sort: ["created_at", "desc"],
    readonly: ["amount"],
    fields: [
      ref("deal_id", "Deal", "deals", req),
      ref("user_id", "Team member", "users"),
      t("payee", "Or an outside broker", { max: 100 }),
      sel("basis", "Worked out as", ["Percent", "Fixed"], req),
      { key: "rate", label: "Percent of the deal value", kind: "number", max: 100 },
      { key: "fixed", label: "Fixed amount", kind: "number" },
      sel("status", "Status", ["Pending", "Approved", "Rejected", "Paid"], req),
      { key: "paid_on", label: "Paid on", kind: "date" },
      t("reference", "Payment reference"),
      area("notes", "Notes"),
    ],
    columns: [
      { key: "deal_id", label: "Deal", kind: "ref", wide: true },
      { key: "user_id", label: "Team member", kind: "ref" },
      { key: "payee", label: "Outside broker" },
      { key: "amount", label: "Amount", kind: "money" },
      { key: "status", label: "Status", kind: "badge" },
      { key: "paid_on", label: "Paid on", kind: "date" },
    ],
    filters: [
      { key: "status", label: "Status", options: ["Pending", "Approved", "Rejected", "Paid"] },
      { key: "user_id", label: "Team member", from: "users" },
    ],
  },
  redirects: {
    key: "redirects",
    perm: "redirects",
    table: "redirects",
    title: "Redirects",
    one: "redirect",
    hint: "Send old addresses to the right page",
    name: "source",
    search: ["source", "target", "note"],
    sort: ["created_at", "desc"],
    fields: [
      t("source", "Old address on this site", {
        ...req,
        help: "Starts with /, such as /old-page.",
        max: 300,
      }),
      t("target", "New address", {
        ...req,
        help: "A page here such as /, or a full https:// address.",
        max: 500,
      }),
      sel("kind", "Type", ["301", "302"], { ...req, help: "301 is permanent. 302 is temporary." }),
      { key: "active", label: "On", kind: "bool" },
      t("note", "Note"),
    ],
    columns: [
      { key: "source", label: "Old address", wide: true },
      { key: "target", label: "New address" },
      { key: "kind", label: "Type" },
      { key: "active", label: "On", kind: "badge" },
      { key: "hits", label: "Used" },
    ],
    filters: [],
  },
};

const LIST_PERM: Partial<Record<MasterKind, string>> = {
  category: "categories",
  amenity: "amenities",
};
for (const [kind, [title, one]] of Object.entries(MASTER) as [
  MasterKind,
  readonly [string, string],
][])
  RECORDS[`master:${kind}`] = {
    key: `master:${kind}`,
    perm: LIST_PERM[kind] ?? "lists",
    table: "master_items",
    title,
    one,
    hint:
      kind === "category"
        ? "The domain cards on the homepage. A new one appears when it has a photo."
        : kind === "construction"
          ? "Stages of a project. Tick filter to show one as a button above the projects."
          : "Choices used in the property form",
    name: "name",
    search: ["name"],
    sort: ["position", "asc"],
    fields: [
      t("name", "Name", { ...req, max: 120 }),
      { key: "active", label: "Can be chosen", kind: "bool" },
      ...(kind === "construction"
        ? [
            {
              key: "filter",
              label: "Show as a filter button on the website",
              kind: "bool",
            } as Field,
          ]
        : []),
    ],
    columns: [
      { key: "name", label: "Name", wide: true },
      { key: "active", label: "Active", kind: "badge" },
      ...(kind === "construction"
        ? [{ key: "filter", label: "Filter button", kind: "badge" } as Column]
        : []),
      { key: "used", label: "Used by" },
    ],
    filters: [],
  };
