-- Nookwise database: run once in Supabase → SQL Editor.

create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.consult_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete set null,
  name text not null default '' check (char_length(name) <= 200),
  email text not null check (char_length(email) <= 320),
  phone text not null check (char_length(phone) <= 40),
  topic text not null default '' check (char_length(topic) <= 200),
  message text not null default '' check (char_length(message) <= 4000),
  status text not null default 'New' check (status in ('New', 'Contacted')),
  created_at timestamptz not null default now()
);

create table if not exists public.site_content (
  lang text primary key check (lang in ('en', 'ar')),
  content jsonb not null,
  updated_at timestamptz not null default now()
);

-- New sign-ups get a profile (never an admin).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name) values (new.id, new.raw_user_meta_data ->> 'name');
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.consult_requests enable row level security;
alter table public.site_content enable row level security;

-- Profiles: read your own (admins read all); users may edit their name only.
drop policy if exists "profiles read" on public.profiles;
create policy "profiles read" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update using (id = auth.uid())
  with check (id = auth.uid() and is_admin = (select p.is_admin from public.profiles p where p.id = auth.uid()));

-- Projects: each user only sees and writes their own.
drop policy if exists "projects own" on public.projects;
create policy "projects own" on public.projects for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Consultation requests: anyone (signed in or not) can send one; only admins read and manage them.
drop policy if exists "requests insert" on public.consult_requests;
create policy "requests insert" on public.consult_requests for insert to anon, authenticated
  with check (status = 'New' and (user_id is null or user_id = auth.uid()));
drop policy if exists "requests admin read" on public.consult_requests;
create policy "requests admin read" on public.consult_requests for select using (public.is_admin());
drop policy if exists "requests admin update" on public.consult_requests;
create policy "requests admin update" on public.consult_requests for update using (public.is_admin());
drop policy if exists "requests admin delete" on public.consult_requests;
create policy "requests admin delete" on public.consult_requests for delete using (public.is_admin());

-- Site content: public read, admin write.
drop policy if exists "content read" on public.site_content;
create policy "content read" on public.site_content for select using (true);
drop policy if exists "content admin write" on public.site_content;
create policy "content admin write" on public.site_content for all using (public.is_admin()) with check (public.is_admin());

-- Make yourself an admin after signing up on the site (replace the email):
-- update public.profiles set is_admin = true where id = (select id from auth.users where email = 'you@example.com');
