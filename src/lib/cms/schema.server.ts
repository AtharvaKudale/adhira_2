/*
 * Database structure, applied in order and recorded in adhira.migrations. Everything lives in its
 * own "adhira" schema, so tables from the older CMS in the same database are never touched, and
 * Supabase's public web API (which only exposes "public") can't reach it.
 * Never edit an entry that has shipped: add a new one.
 */
const publishable = `
  draft jsonb not null,
  live jsonb,
  scheduled jsonb,
  fallback jsonb,
  version int not null default 1,
  publish_at timestamptz,
  unpublish_at timestamptz,
  published_at timestamptz,
  published_by text,
  created_at timestamptz not null default now(),
  created_by text,
  updated_at timestamptz not null default now(),
  updated_by text`;

const record = `
  version int not null default 1,
  created_at timestamptz not null default now(),
  created_by text,
  updated_at timestamptz not null default now(),
  updated_by text,
  archived_at timestamptz,
  deleted_at timestamptz`;

export const MIGRATIONS: { id: string; sql: string }[] = [
  {
    id: "001_cms",
    sql: `
create table adhira.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  password_hash text,
  status text not null default 'invited' check (status in ('invited','active','suspended','deactivated')),
  phone text not null default '', job_title text not null default '', department text not null default '',
  photo text not null default '', notes text not null default '',
  manager_id uuid references adhira.users(id) on delete set null,
  last_login_at timestamptz,
  ${record}
);
create unique index users_email on adhira.users (lower(email));

create table adhira.roles (
  id text primary key,
  name text not null,
  description text not null default '',
  system boolean not null default false,
  ${record}
);
create unique index roles_name on adhira.roles (lower(name));
create table adhira.role_permissions (
  role_id text not null references adhira.roles(id) on delete cascade,
  permission text not null,
  primary key (role_id, permission)
);
create table adhira.user_roles (
  user_id uuid not null references adhira.users(id) on delete cascade,
  role_id text not null references adhira.roles(id) on delete restrict,
  primary key (user_id, role_id)
);
create index user_roles_role on adhira.user_roles (role_id);
create table adhira.sessions (
  id text primary key,
  user_id uuid not null references adhira.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ip text not null default '', agent text not null default ''
);
create index sessions_user on adhira.sessions (user_id);
create table adhira.access_links (
  token_hash text primary key,
  user_id uuid not null references adhira.users(id) on delete cascade,
  kind text not null check (kind in ('invite','reset')),
  created_at timestamptz not null default now(), created_by text,
  expires_at timestamptz not null,
  used_at timestamptz
);
create table adhira.rate_limits (
  key text primary key, count int not null, resets_at timestamptz not null
);

create table adhira.audit_logs (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor text not null, actor_id uuid,
  action text not null, resource text not null, record_id text not null default '',
  summary text not null default '',
  before jsonb, after jsonb,
  ip text not null default ''
);
create index audit_at on adhira.audit_logs (at desc);
create index audit_record on adhira.audit_logs (resource, record_id);
create function adhira.audit_is_append_only() returns trigger language plpgsql as $f$
begin raise exception 'Audit records can not be changed'; end $f$;
create trigger audit_append_only before update or delete on adhira.audit_logs
  for each row execute function adhira.audit_is_append_only();

create table adhira.documents (id text primary key, ${publishable});

create table adhira.master_items (
  id text primary key,
  kind text not null,
  name text not null check (length(name) between 1 and 120),
  active boolean not null default true,
  filter boolean not null default false,
  position int not null default 0,
  ${record}
);
create unique index master_name on adhira.master_items (kind, lower(name)) where deleted_at is null;

create table adhira.properties (
  id text primary key,
  slug text not null,
  name text not null,
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived','trashed')),
  before_trash text,
  availability text not null default 'Available',
  visible boolean not null default true,
  featured boolean not null default true,
  featured_from timestamptz, featured_until timestamptz,
  position int not null default 0,
  manager_id uuid references adhira.users(id) on delete set null,
  ${publishable}
);
create unique index properties_slug on adhira.properties (slug);
create index properties_status on adhira.properties (status, position);
create table adhira.property_items (
  property_id text not null references adhira.properties(id) on delete cascade,
  item_id text not null references adhira.master_items(id) on delete restrict,
  primary key (property_id, item_id)
);
create index property_items_item on adhira.property_items (item_id);

create table adhira.articles (
  id text primary key,
  slug text not null unique,
  name text not null,
  status text not null default 'draft' check (status in ('draft','scheduled','published','archived','trashed')),
  before_trash text,
  position int not null default 0,
  ${publishable}
);

create table adhira.revisions (
  id uuid primary key default gen_random_uuid(),
  kind text not null, record_id text not null,
  action text not null,
  data jsonb not null,
  at timestamptz not null default now(), by text not null
);
create index revisions_record on adhira.revisions (kind, record_id, at desc);

create table adhira.media_assets (id uuid primary key, created_at timestamptz not null, data jsonb not null);
create table adhira.media_state (key text primary key, value jsonb not null);

create table adhira.redirects (
  id uuid primary key default gen_random_uuid(),
  source text not null, target text not null,
  kind int not null default 301 check (kind in (301, 302)),
  active boolean not null default true,
  hits int not null default 0,
  note text not null default '',
  ${record}
);
create unique index redirects_source on adhira.redirects (source) where deleted_at is null;
create table adhira.missing_pages (
  path text primary key, hits int not null default 1, last_at timestamptz not null default now()
);

create table adhira.backups (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(), by text not null, note text not null default '',
  bytes int not null, checksum text not null, counts jsonb not null, data text not null
);`,
  },
  {
    id: "002_crm",
    sql: `
create table adhira.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null, phone text not null default '', email text not null default '',
  status text not null default 'Active', budget_min numeric, budget_max numeric,
  requirements text not null default '', locations text not null default '', deal text not null default '',
  type_id text references adhira.master_items(id) on delete restrict,
  bhk_id text references adhira.master_items(id) on delete restrict,
  tags jsonb not null default '[]',
  assigned_to uuid references adhira.users(id) on delete set null,
  notes text not null default '',
  ${record}
);
create index customers_phone on adhira.customers (phone);
create index customers_owner on adhira.customers (assigned_to);

create table adhira.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null, phone text not null default '', email text not null default '',
  stage text not null default 'New Enquiry', stage_at timestamptz not null default now(),
  priority text not null default 'Medium', source text not null default 'Other',
  property_id text references adhira.properties(id) on delete set null,
  interest text not null default '',
  message text not null default '', preferred_date date,
  budget_min numeric, budget_max numeric,
  requirements text not null default '', locations text not null default '', deal text not null default '',
  type_id text references adhira.master_items(id) on delete restrict,
  bhk_id text references adhira.master_items(id) on delete restrict,
  tags jsonb not null default '[]',
  assigned_to uuid references adhira.users(id) on delete set null,
  customer_id uuid references adhira.customers(id) on delete set null,
  merged_into uuid references adhira.leads(id) on delete set null,
  lost_reason text not null default '',
  request_key text unique,
  ${record}
);
create index leads_phone on adhira.leads (phone);
create index leads_stage on adhira.leads (stage) where deleted_at is null;
create index leads_owner on adhira.leads (assigned_to);
create index leads_created on adhira.leads (created_at desc);

create table adhira.activities (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references adhira.leads(id) on delete cascade,
  customer_id uuid references adhira.customers(id) on delete cascade,
  deal_id uuid,
  kind text not null, body text not null,
  at timestamptz not null default now(), by text not null,
  check (lead_id is not null or customer_id is not null or deal_id is not null)
);
create index activities_lead on adhira.activities (lead_id, at desc);
create index activities_customer on adhira.activities (customer_id, at desc);

create table adhira.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null, kind text not null default 'Follow-up',
  due_at timestamptz not null, priority text not null default 'Medium',
  status text not null default 'Open' check (status in ('Open','Completed','Cancelled')),
  notes text not null default '', outcome text not null default '',
  lead_id uuid references adhira.leads(id) on delete cascade,
  customer_id uuid references adhira.customers(id) on delete cascade,
  property_id text references adhira.properties(id) on delete set null,
  assigned_to uuid references adhira.users(id) on delete set null,
  completed_at timestamptz, reminded_at timestamptz,
  ${record}
);
create index tasks_due on adhira.tasks (status, due_at);
create index tasks_owner on adhira.tasks (assigned_to);

create table adhira.visits (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references adhira.leads(id) on delete cascade,
  customer_id uuid references adhira.customers(id) on delete cascade,
  property_id text references adhira.properties(id) on delete set null,
  starts_at timestamptz not null, minutes int not null default 60 check (minutes between 15 and 600),
  status text not null default 'Scheduled' check (status in ('Scheduled','Confirmed','Completed','Cancelled','No-show')),
  meeting_place text not null default '', instructions text not null default '',
  feedback text not null default '', next_follow_up timestamptz,
  assigned_to uuid references adhira.users(id) on delete set null,
  reminded_at timestamptz,
  ${record},
  check (lead_id is not null or customer_id is not null)
);
create index visits_when on adhira.visits (starts_at);
create index visits_owner on adhira.visits (assigned_to, starts_at);

create table adhira.shortlists (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid references adhira.leads(id) on delete cascade,
  customer_id uuid references adhira.customers(id) on delete cascade,
  property_id text not null references adhira.properties(id) on delete cascade,
  feedback text not null default '', reaction text not null default 'Shortlisted',
  at timestamptz not null default now(), by text not null,
  check (lead_id is not null or customer_id is not null)
);
create unique index shortlists_lead on adhira.shortlists (lead_id, property_id) where lead_id is not null;
create unique index shortlists_customer on adhira.shortlists (customer_id, property_id) where lead_id is null;

create table adhira.deals (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  customer_id uuid references adhira.customers(id) on delete restrict,
  lead_id uuid references adhira.leads(id) on delete set null,
  property_id text references adhira.properties(id) on delete restrict,
  unit text not null default '',
  stage text not null default 'Negotiation' check (stage in ('Negotiation','Booking Pending','Booked','Agreement','Completed','Cancelled')),
  value numeric check (value >= 0), booking_amount numeric check (booking_amount >= 0),
  booking_date date, closing_date date, closed_at timestamptz,
  payment_refs text not null default '', cancel_reason text not null default '', notes text not null default '',
  assigned_to uuid references adhira.users(id) on delete set null,
  ${record}
);
create index deals_stage on adhira.deals (stage);
create unique index deals_unit on adhira.deals (property_id, lower(unit))
  where unit <> '' and deleted_at is null and stage in ('Booked','Agreement','Completed');
alter table adhira.activities add foreign key (deal_id) references adhira.deals(id) on delete cascade;

create table adhira.commissions (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references adhira.deals(id) on delete restrict,
  user_id uuid references adhira.users(id) on delete restrict,
  payee text not null default '',
  basis text not null default 'Percent' check (basis in ('Percent','Fixed')),
  rate numeric check (rate >= 0 and rate <= 100), amount numeric not null default 0 check (amount >= 0),
  status text not null default 'Pending' check (status in ('Pending','Approved','Rejected','Paid')),
  paid_on date, reference text not null default '', notes text not null default '',
  ${record}
);
create index commissions_deal on adhira.commissions (deal_id);

create table adhira.files (
  id uuid primary key default gen_random_uuid(),
  owner_kind text not null check (owner_kind in ('property','customer','deal')), owner_id text not null,
  name text not null, type text not null, size int not null, key text not null,
  at timestamptz not null default now(), by text not null
);
create index files_owner on adhira.files (owner_kind, owner_id);

create table adhira.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references adhira.users(id) on delete cascade,
  kind text not null, title text not null, body text not null default '', link text not null default '',
  dedupe text, at timestamptz not null default now(), read_at timestamptz
);
create unique index notifications_once on adhira.notifications (user_id, dedupe) where dedupe is not null;
create index notifications_user on adhira.notifications (user_id, at desc);`,
  },
  {
    // The website's own connection owns these tables and is not limited by this. Everyone else,
    // including the public Supabase keys, gets nothing even if the schema is ever exposed.
    id: "003_lock",
    sql: `
do $f$ declare t text; begin
  for t in select tablename from pg_tables where schemaname = 'adhira' loop
    execute format('alter table adhira.%I enable row level security', t);
  end loop;
end $f$;
`,
  },
];
