-- Tables, access rules and private storage for the website image panel.
-- Safe to run more than once. It adds two tables and one bucket; no existing table, row or file changes.
-- It relies on public.is_admin_or_editor() and the public-media bucket, which this database already has.

create table if not exists public.site_media (
  id uuid primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.site_image_state (
  key text primary key check (key in ('draft', 'live', 'published', 'revisions')),
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_media enable row level security;
alter table public.site_image_state enable row level security;

drop policy if exists site_media_editor on public.site_media;
create policy site_media_editor on public.site_media
  for all to authenticated
  using (public.is_admin_or_editor()) with check (public.is_admin_or_editor());

drop policy if exists site_image_state_editor on public.site_image_state;
create policy site_image_state_editor on public.site_image_state
  for all to authenticated
  using (public.is_admin_or_editor()) with check (public.is_admin_or_editor());

-- Visitors can read what is published, and nothing else.
drop policy if exists site_image_state_public on public.site_image_state;
create policy site_image_state_public on public.site_image_state
  for select to anon, authenticated using (key = 'published');

grant select on public.site_image_state to anon;
grant select, insert, update, delete on public.site_media, public.site_image_state to authenticated;

-- Originals and unpublished images. Not public; editors only.
insert into storage.buckets (id, name, public, file_size_limit)
values ('site-media-private', 'site-media-private', false, 20971520)
on conflict (id) do nothing;

drop policy if exists site_media_private_editor on storage.objects;
create policy site_media_private_editor on storage.objects
  for all to authenticated
  using (bucket_id = 'site-media-private' and public.is_admin_or_editor())
  with check (bucket_id = 'site-media-private' and public.is_admin_or_editor());
