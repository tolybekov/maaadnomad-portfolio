create extension if not exists "pgcrypto";

create table if not exists public.admin_users (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where lower(admin_users.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create table if not exists public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  label text not null unique,
  kind text not null check (kind in ('designs', 'videos')),
  title text not null default '',
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.portfolio_item_media (
  id bigint generated always as identity primary key,
  item_id uuid not null references public.portfolio_items(id) on delete cascade,
  media_type text not null check (media_type in ('image', 'video')),
  url text not null,
  poster_url text,
  storage_path text,
  poster_storage_path text,
  alt_text text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.portfolio_item_media
add column if not exists storage_path text;

alter table public.portfolio_item_media
add column if not exists poster_storage_path text;

create index if not exists portfolio_items_kind_sort_idx
on public.portfolio_items (kind, sort_order);

create index if not exists portfolio_item_media_item_sort_idx
on public.portfolio_item_media (item_id, sort_order);

alter table public.portfolio_items enable row level security;
alter table public.portfolio_item_media enable row level security;

drop policy if exists "Public can read active portfolio items"
on public.portfolio_items;

create policy "Public can read active portfolio items"
on public.portfolio_items
for select
to anon
using (is_active = true);

drop policy if exists "Authenticated users can manage portfolio items"
on public.portfolio_items;

drop policy if exists "Admins can manage portfolio items"
on public.portfolio_items;

create policy "Admins can manage portfolio items"
on public.portfolio_items
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "Public can read active portfolio media"
on public.portfolio_item_media;

create policy "Public can read active portfolio media"
on public.portfolio_item_media
for select
to anon
using (
  exists (
    select 1
    from public.portfolio_items
    where portfolio_items.id = portfolio_item_media.item_id
      and portfolio_items.is_active = true
  )
);

drop policy if exists "Authenticated users can manage portfolio media"
on public.portfolio_item_media;

drop policy if exists "Admins can manage portfolio media"
on public.portfolio_item_media;

create policy "Admins can manage portfolio media"
on public.portfolio_item_media
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

insert into storage.buckets (id, name, public, allowed_mime_types)
values (
  'portfolio-media',
  'portfolio-media',
  true,
  array[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/gif',
    'video/mp4',
    'video/webm',
    'video/quicktime'
  ]
)
on conflict (id) do update
set public = excluded.public,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can read portfolio media files"
on storage.objects;

create policy "Public can read portfolio media files"
on storage.objects
for select
to anon
using (bucket_id = 'portfolio-media');

drop policy if exists "Authenticated users can upload portfolio media files"
on storage.objects;

drop policy if exists "Admins can upload portfolio media files"
on storage.objects;

create policy "Admins can upload portfolio media files"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'portfolio-media' and public.is_admin());

drop policy if exists "Authenticated users can update portfolio media files"
on storage.objects;

drop policy if exists "Admins can update portfolio media files"
on storage.objects;

create policy "Admins can update portfolio media files"
on storage.objects
for update
to authenticated
using (bucket_id = 'portfolio-media' and public.is_admin())
with check (bucket_id = 'portfolio-media' and public.is_admin());

drop policy if exists "Authenticated users can delete portfolio media files"
on storage.objects;

drop policy if exists "Admins can delete portfolio media files"
on storage.objects;

create policy "Admins can delete portfolio media files"
on storage.objects
for delete
to authenticated
using (bucket_id = 'portfolio-media' and public.is_admin());

insert into public.portfolio_items (label, kind, title, sort_order)
values
  ('TH-01', 'designs', 'TH-01', 1),
  ('TH-02', 'designs', 'TH-02', 2),
  ('TH-03', 'designs', 'TH-03', 3),
  ('TH-04', 'designs', 'TH-04', 4),
  ('TH-05', 'designs', 'TH-05', 5),
  ('TH-06', 'designs', 'TH-06', 6),
  ('TH-07', 'designs', 'TH-07', 7),
  ('TH-08', 'designs', 'TH-08', 8),
  ('TH-09', 'designs', 'TH-09', 9),
  ('TH-10', 'designs', 'TH-10', 10),
  ('TH-11', 'designs', 'TH-11', 11),
  ('TH-12', 'designs', 'TH-12', 12),
  ('TH-13', 'designs', 'TH-13', 13),
  ('TH-14', 'designs', 'TH-14', 14),
  ('TH-15', 'designs', 'TH-15', 15),
  ('TH-16', 'designs', 'TH-16', 16),
  ('TH-17', 'designs', 'TH-17', 17),
  ('TH-18', 'designs', 'TH-18', 18),
  ('VD-01', 'videos', 'VD-01', 101),
  ('VD-02', 'videos', 'VD-02', 102),
  ('VD-03', 'videos', 'VD-03', 103),
  ('VD-04', 'videos', 'VD-04', 104),
  ('VD-05', 'videos', 'VD-05', 105),
  ('VD-06', 'videos', 'VD-06', 106),
  ('VD-07', 'videos', 'VD-07', 107),
  ('VD-08', 'videos', 'VD-08', 108),
  ('VD-09', 'videos', 'VD-09', 109),
  ('VD-10', 'videos', 'VD-10', 110),
  ('VD-11', 'videos', 'VD-11', 111),
  ('VD-12', 'videos', 'VD-12', 112)
on conflict (label) do nothing;
