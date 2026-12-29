/** What staff may do. A permission is "resource.action"; anything not granted is refused. */
export const RESOURCES = {
  dashboard: { label: "Dashboard", group: "General", actions: ["view"] },
  properties: {
    label: "Properties",
    group: "Properties",
    actions: [
      "view",
      "create",
      "edit",
      "publish",
      "archive",
      "delete",
      "purge",
      "import",
      "export",
    ],
  },
  propertySeo: { label: "Property SEO", group: "Properties", actions: ["edit"] },
  documents: {
    label: "Private documents",
    group: "Properties",
    actions: ["view", "create", "delete"],
  },
  categories: {
    label: "Property categories",
    group: "Properties",
    actions: ["view", "create", "edit", "archive", "delete"],
  },
  amenities: {
    label: "Amenities",
    group: "Properties",
    actions: ["view", "create", "edit", "archive", "delete"],
  },
  lists: {
    label: "Other property lists",
    group: "Properties",
    actions: ["view", "create", "edit", "archive", "delete"],
  },
  sections: {
    label: "Website pages and sections",
    group: "Website",
    actions: ["view", "edit", "publish"],
  },
  hero: { label: "Hero", group: "Website", actions: ["view", "edit", "publish"] },
  header: {
    label: "Header and navigation",
    group: "Website",
    actions: ["view", "edit", "publish"],
  },
  footer: { label: "Footer", group: "Website", actions: ["view", "edit", "publish"] },
  business: {
    label: "Business information",
    group: "Website",
    actions: ["view", "edit", "publish"],
  },
  articles: {
    label: "Articles",
    group: "Website",
    actions: ["view", "create", "edit", "publish", "archive", "delete", "purge"],
  },
  media: {
    label: "Media library",
    group: "Website",
    actions: ["view", "create", "edit", "publish", "archive", "delete"],
  },
  seo: { label: "SEO", group: "Website", actions: ["view", "edit", "publish"] },
  redirects: {
    label: "Redirects",
    group: "Website",
    actions: ["view", "create", "edit", "delete"],
  },
  leads: {
    label: "Leads",
    group: "Customers and sales",
    actions: [
      "view",
      "viewAll",
      "create",
      "edit",
      "assign",
      "merge",
      "archive",
      "delete",
      "purge",
      "import",
      "export",
    ],
  },
  customers: {
    label: "Customers",
    group: "Customers and sales",
    actions: [
      "view",
      "viewAll",
      "create",
      "edit",
      "assign",
      "archive",
      "delete",
      "purge",
      "export",
    ],
  },
  tasks: {
    label: "Follow-ups and tasks",
    group: "Customers and sales",
    actions: ["view", "viewAll", "create", "edit", "assign", "delete", "purge"],
  },
  visits: {
    label: "Site visits",
    group: "Customers and sales",
    actions: ["view", "viewAll", "create", "edit", "assign", "delete", "purge"],
  },
  deals: {
    label: "Bookings and deals",
    group: "Customers and sales",
    actions: [
      "view",
      "viewAll",
      "create",
      "edit",
      "approve",
      "assign",
      "delete",
      "purge",
      "export",
    ],
  },
  commissions: {
    label: "Commissions",
    group: "Customers and sales",
    actions: ["view", "viewAll", "create", "edit", "approve", "delete", "purge", "export"],
  },
  reports: { label: "Reports", group: "General", actions: ["view", "export"] },
  users: {
    label: "Users",
    group: "Administration",
    actions: ["view", "create", "edit", "suspend", "resetPassword"],
  },
  roles: {
    label: "Roles and permissions",
    group: "Administration",
    actions: ["view", "create", "edit", "assign", "archive", "delete"],
  },
  audit: { label: "Audit log", group: "Administration", actions: ["view", "export"] },
  settings: {
    label: "Website settings",
    group: "Administration",
    actions: ["view", "edit", "publish"],
  },
  integrations: { label: "Integrations", group: "Administration", actions: ["view"] },
  security: { label: "Security", group: "Administration", actions: ["view", "edit"] },
  backups: {
    label: "Backups",
    group: "Administration",
    actions: ["view", "create", "restore", "export"],
  },
  health: { label: "System health", group: "Administration", actions: ["view"] },
} as const satisfies Record<string, { label: string; group: string; actions: readonly string[] }>;

export type Resource = keyof typeof RESOURCES;

export const ACTION_LABELS: Record<string, string> = {
  view: "View",
  viewAll: "View everyone's",
  create: "Create",
  edit: "Edit",
  publish: "Publish and unpublish",
  approve: "Approve or reject",
  assign: "Assign",
  merge: "Merge duplicates",
  archive: "Archive and restore",
  delete: "Move to trash and restore",
  purge: "Delete forever",
  import: "Import",
  export: "Export",
  suspend: "Activate and suspend",
  resetPassword: "Reset passwords",
  restore: "Restore",
};

export const ALL_PERMISSIONS: string[] = Object.entries(RESOURCES).flatMap(([r, d]) =>
  d.actions.map((a) => `${r}.${a}`),
);
export const isPermission = (p: string) => ALL_PERMISSIONS.includes(p);

/** "leads.*" stands for every action of leads. */
const expand = (...list: string[]) =>
  list.flatMap((p) =>
    p.endsWith(".*") ? ALL_PERMISSIONS.filter((x) => x.startsWith(p.slice(0, -1))) : [p],
  );
const except = (list: string[], ...drop: string[]) => list.filter((p) => !drop.includes(p));

const WEBSITE = expand(
  "sections.*",
  "hero.*",
  "header.*",
  "footer.*",
  "business.*",
  "articles.*",
  "media.*",
  "seo.*",
  "redirects.*",
);
const LISTS = expand("categories.*", "amenities.*", "lists.*");
const SALES = expand("leads.*", "customers.*", "tasks.*", "visits.*", "deals.*");
const noPurge = (list: string[]) => list.filter((p) => !p.endsWith(".purge"));

export const SUPER_ADMIN = "super-admin";

export const DEFAULT_ROLES: {
  id: string;
  name: string;
  description: string;
  permissions: string[];
}[] = [
  {
    id: SUPER_ADMIN,
    name: "Super Admin",
    description: "Everything, including roles, backups and permanent deletion.",
    permissions: ALL_PERMISSIONS,
  },
  {
    id: "admin",
    name: "Admin",
    description: "Runs the website, properties and sales. Can't restore backups or change roles.",
    permissions: except(
      noPurge(ALL_PERMISSIONS),
      "roles.create",
      "roles.edit",
      "roles.archive",
      "roles.delete",
      "backups.restore",
      "security.edit",
    ),
  },
  {
    id: "content-manager",
    name: "Website Content Manager",
    description: "Edits and publishes all website content.",
    permissions: noPurge([
      ...expand("dashboard.view", "properties.view", "settings.view"),
      ...WEBSITE,
    ]),
  },
  {
    id: "content-editor",
    name: "Content Editor",
    description: "Edits website text and images. Someone else publishes.",
    permissions: expand(
      "dashboard.view",
      "sections.view",
      "sections.edit",
      "hero.view",
      "hero.edit",
      "header.view",
      "header.edit",
      "footer.view",
      "footer.edit",
      "business.view",
      "business.edit",
      "articles.view",
      "articles.create",
      "articles.edit",
      "media.view",
      "media.create",
      "media.edit",
    ),
  },
  {
    id: "property-manager",
    name: "Property Manager",
    description: "Manages properties and their lists. No financial records.",
    permissions: noPurge([
      ...expand(
        "dashboard.view",
        "properties.*",
        "propertySeo.edit",
        "documents.*",
        "media.view",
        "media.create",
        "media.edit",
        "media.publish",
        "visits.view",
        "visits.viewAll",
        "tasks.view",
        "tasks.create",
        "tasks.edit",
      ),
      ...LISTS,
    ]),
  },
  {
    id: "sales-manager",
    name: "Sales Manager",
    description: "Sees and assigns all sales work.",
    permissions: noPurge([
      ...expand(
        "dashboard.view",
        "properties.view",
        "documents.view",
        "commissions.view",
        "commissions.viewAll",
        "commissions.create",
        "commissions.edit",
        "reports.*",
        "users.view",
      ),
      ...SALES,
    ]),
  },
  {
    id: "sales-agent",
    name: "Sales Agent",
    description: "Sees only leads, customers and visits assigned to them.",
    permissions: expand(
      "dashboard.view",
      "properties.view",
      "leads.view",
      "leads.create",
      "leads.edit",
      "customers.view",
      "customers.create",
      "customers.edit",
      "tasks.view",
      "tasks.create",
      "tasks.edit",
      "visits.view",
      "visits.create",
      "visits.edit",
      "deals.view",
      "commissions.view",
    ),
  },
  {
    id: "crm-manager",
    name: "CRM Manager",
    description: "Runs leads, customers, follow-ups and visits.",
    permissions: noPurge([
      ...expand(
        "dashboard.view",
        "properties.view",
        "leads.*",
        "customers.*",
        "tasks.*",
        "visits.*",
        "deals.view",
        "deals.viewAll",
        "reports.view",
        "users.view",
      ),
    ]),
  },
  {
    id: "seo-manager",
    name: "SEO Manager",
    description: "Edits search titles, descriptions, sitemap and redirects.",
    permissions: expand(
      "dashboard.view",
      "seo.*",
      "redirects.*",
      "properties.view",
      "propertySeo.edit",
      "sections.view",
      "media.view",
      "media.create",
    ),
  },
  {
    id: "media-manager",
    name: "Media Manager",
    description: "Uploads, describes and publishes images.",
    permissions: expand("dashboard.view", "media.*", "properties.view", "sections.view"),
  },
  {
    id: "accountant",
    name: "Accountant",
    description: "Deals, commissions and financial reports.",
    permissions: noPurge(
      expand(
        "dashboard.view",
        "deals.view",
        "deals.viewAll",
        "deals.edit",
        "deals.export",
        "commissions.*",
        "reports.*",
        "customers.view",
        "customers.viewAll",
      ),
    ),
  },
  {
    id: "read-only",
    name: "Read-Only User",
    description:
      "Looks at the website content and properties. Changes nothing and sees no customer data.",
    permissions: expand(
      "dashboard.view",
      "properties.view",
      "categories.view",
      "amenities.view",
      "lists.view",
      "sections.view",
      "hero.view",
      "header.view",
      "footer.view",
      "business.view",
      "articles.view",
      "media.view",
      "seo.view",
    ),
  },
];
