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
  {
    id: "004_public_copy",
    sql: `
do $f$ declare edit record; begin
  for edit in select * from (values
    ('documents', 'about', 'Sujata Chavan', 'Dr. Sujata Chavan'),
    ('documents', 'about', 'Dr Sujata Chavan', 'Dr. Sujata Chavan'),
    ('documents', 'about', 'Adhira Realtors Pvt. Ltd. was established on 15th December 2022, with a vision to build a trusted and professionally managed land-development and plotted real-estate business.', 'Adhira Realtors Pvt. Ltd. was established on 15 December 2022 to build a trusted, professionally managed business in land development and plotted real estate.'),
    ('documents', 'about', 'Driven by a dedicated team and a customer-first approach, we believe every plot represents more than just land — it represents an opportunity, a dream, and a legacy for generations to come.', 'Our team puts customers first. We see every plot as an opportunity to realize a dream and build a legacy for future generations.'),
    ('documents', 'trust', 'No. of Projects', 'Projects'),
    ('documents', 'faq', 'Vanbhoomi offers 11 guntha+ farmhouse plots, Urawade offers 11,000 sq.ft residential NA plots, Vedpuram offers 5,500 to 11,000 sq.ft bungalow plots, and Warak and Nive Phase 1 offer 1-acre+ farmhouse plots.', 'Vanbhoomi offers farmhouse plots of 11 gunthas or more. Urawade offers 11,000 sq. ft. residential NA plots, and Vedpuram offers bungalow plots ranging from 5,500 to 11,000 sq. ft. Warak and Nive Phase 1 offer farmhouse plots of 1 acre or more.'),
    ('documents', 'faq', 'The process is simple and transparent. You browse the available plots, select the one that fits your needs, and our team guides you through the entire process, including documentation and financial assistance options.', 'Browse the available plots and choose one that fits your needs. Our team will guide you through the purchase, help with the paperwork, and explain the available financing options.'),
    ('documents', 'faq', 'Use the form on this page, call us, or message us on WhatsApp. There is no commitment required for a site visit.', 'Use the form on this page, call us, or message us on WhatsApp. A site visit does not require a commitment.'),
    ('properties', 'vanbhoomi', 'An ongoing farmhouse plotted development spread over 130+ acres in Kule, Mulshi, known for its Mini Mahabaleshwar climate. Vastu-compliant plots of 11 guntha and above, with tar roads, native tree plantation and rainwater harvesting planned into the layout.', 'This ongoing farmhouse development spans more than 130 acres in Kule, Mulshi, an area known for its Mini Mahabaleshwar climate. The layout includes Vastu-compliant plots of 11 gunthas or more, with paved roads, native trees and rainwater harvesting planned.'),
    ('properties', 'vanbhoomi', '11 guntha+', '11 gunthas or more'),
    ('properties', 'urawade', 'Ongoing NA residential plotting across 3 acres in Urawade.', 'An ongoing residential NA development spanning 3 acres in Urawade.'),
    ('properties', 'urawade', 'An ongoing residential NA plotting project spread across 3 acres in Urawade, offering spacious 11,000 sq.ft plots in the Urawade–Pirangut corridor near Hinjewadi Phase 1.', 'This ongoing residential NA development spans 3 acres and offers 11,000 sq. ft. plots in the Urawade–Pirangut corridor near Hinjewadi Phase 1.'),
    ('properties', 'urawade', 'Residential NA plotting', 'Residential NA plots'),
    ('properties', 'vedpuram', 'Nineteen bungalow plots on level table land, 7 km from Chandani Chowk.', 'Nineteen bungalow plots on level ground, 7 km from Chandani Chowk.'),
    ('properties', 'vedpuram', 'R-Zone bungalow plots of 5,500 to 11,000 sq.ft across 10+ acres of table land in Bhukum. Phase 1 has only 19 plots, with clear title documentation and a separate 7/12 for larger plots.', 'R-Zone bungalow plots range from 5,500 to 11,000 sq. ft. across more than 10 acres of level ground in Bhukum. Phase 1 has 19 plots, with clear title documentation and a separate 7/12 extract for larger plots.'),
    ('properties', 'vedpuram', 'From ₹1,800 per sq.ft + taxes', 'From ₹1,800 per sq. ft. plus taxes'),
    ('properties', 'vedpuram', '5,500 – 11,000 sq.ft', '5,500–11,000 sq. ft.'),
    ('properties', 'urawade', '11,000 sq.ft', '11,000 sq. ft.'),
    ('properties', 'warak', 'A pre-launch farmhouse development in Warak spanning 150 acres, designed for generous 1-acre estate plots surrounded by nature. Register your interest for early project details and site visits.', 'This 150-acre farmhouse development in Warak is planned around 1-acre estate plots surrounded by nature. Register your interest to receive early project details and arrange a site visit.'),
    ('properties', 'nive-phase-1', 'Pre-launch 1-acre+ farmhouse plots spread over 20 acres in Nive.', 'Pre-launch farmhouse plots of 1 acre or more across 20 acres in Nive.'),
    ('properties', 'nive-phase-1', '1 acre+', '1 acre or more'),
    ('articles', 'seven-checks-before-buying-plot', 'Seven essential things to check before buying a plot in Pune or nearby areas.', 'Seven things to check before buying a plot in or around Pune.'),
    ('articles', 'seven-checks-before-buying-plot', 'Check ownership records, 7/12 extract, mutation entries and previous sale deeds, as applicable. Always get the property title independently verified by a qualified lawyer.', 'Check the ownership records, the 7/12 extract, mutation entries and previous sale deeds, as applicable. Ask a qualified lawyer to verify the property title independently.'),
    ('articles', 'seven-checks-before-buying-plot', 'Whether buying for a dream home or investment, consider your intended use, holding period, resale demand and budget. Remember, land appreciation is never guaranteed.', 'Whether you are buying land for a home or as an investment, consider your intended use, holding period, resale demand and budget. Land appreciation is never guaranteed.'),
    ('articles', 'seven-checks-before-buying-plot', 'The right plot is not just about the best view or lowest price. It is about legal clarity, the right location and a decision that suits your future goals. At Adhira Realtors, we believe informed decisions lead to better property buying experiences.', 'When comparing plots, consider the title, location and how each plot fits your long-term plans. At Adhira Realtors, we help buyers make informed decisions.'),
    ('articles', 'gold-vs-stocks-vs-land', 'Comparing three popular investment options to match your goals, risk tolerance, and timeline.', 'Compare three popular investment options based on your goals, risk tolerance and timeline.'),
    ('articles', 'gold-vs-stocks-vs-land', 'Offers exposure to different industries.', 'Stocks offer exposure to different industries.'),
    ('articles', 'gold-vs-stocks-vs-land', 'Provides opportunities for long-term growth.', 'Stocks provide opportunities for long-term growth.'),
    ('articles', 'gold-vs-stocks-vs-land', 'What is your goal? Wealth creation, property ownership, or future home planning?', 'What is your goal? Are you building wealth, looking to own property or planning a future home?'),
    ('documents', 'projects', 'opens full size', 'opens at full size'),
    ('documents', 'blogs', 'Blogs & Buyer Guides', 'Blogs & Buyer’s Guides'),
    ('documents', 'visit', 'This opens WhatsApp with your details filled in. Your request reaches us once you press send there.', 'This opens a WhatsApp message with your details filled in. Tap Send in WhatsApp to send us the message.'),
    ('documents', 'visit', 'WhatsApp has opened with your details filled in. Press send there to reach our team.', 'Your WhatsApp message is ready. Tap Send in WhatsApp to contact our team.'),
    ('documents', 'privacy', 'For any question about your information, write to {email}.', 'If you have questions about your information, email {email}.'),
    ('documents', 'locations', 'Shivaji Nagar, Pune', 'Shivajinagar, Pune')
  ) as corrections(table_name, id, original, corrected) loop
    -- Match complete JSON strings in the original records, including saved drafts and schedules.
    execute format(
      'update adhira.%I
       set draft = replace(draft::text, $2, $3)::jsonb,
           live = replace(live::text, $2, $3)::jsonb,
           scheduled = replace(scheduled::text, $2, $3)::jsonb,
           fallback = replace(fallback::text, $2, $3)::jsonb,
           version = version + 1
       where id = $1 and strpos(concat_ws('''', draft, live, scheduled, fallback), $2) > 0',
       edit.table_name
    ) using edit.id, to_jsonb(edit.original)::text, to_jsonb(edit.corrected)::text;
  end loop;
end $f$;

update adhira.master_items as item
   set name = correction.corrected, version = item.version + 1
  from (values
    ('amenity-club-house', 'Club house', 'Clubhouse'),
    ('amenity-kids-play-area', 'Kids play area', 'Children’s play area'),
    ('amenity-12-m-and-9-m-wide-concrete-roads', '12 m and 9 m wide concrete roads', 'Concrete roads 12 m and 9 m wide')
  ) as correction(id, original, corrected)
 where item.id = correction.id and item.name = correction.original
   and not exists (
     select 1 from adhira.master_items other
     where other.kind = item.kind and other.deleted_at is null
       and lower(other.name) = lower(correction.corrected)
   );
`,
  },
];
