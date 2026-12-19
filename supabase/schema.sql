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

-- ======================================================================
-- Services marketplace: categories, services, member profiles (homeowners
-- and providers), service requests and two-way ratings, in one table.
-- ======================================================================
create table if not exists public.market_records (
  id text primary key check (char_length(id) <= 80),
  kind text not null check (kind in ('cat', 'service', 'account', 'job', 'rating')),
  owner uuid,   -- account: the member; job: the customer (null = guest); rating: the author
  party uuid,   -- job: the provider; rating: the rated member
  is_provider boolean not null default false,
  data jsonb not null check (pg_column_size(data) < 3000000),
  updated_at timestamptz not null default now()
);
create index if not exists market_kind on public.market_records (kind);
alter table public.market_records enable row level security;

-- Helpers run with owner rights so policies can look at other rows without recursion.
create or replace function public.market_has_job(customer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.market_records j where j.kind = 'job' and j.owner = customer and j.party = auth.uid());
$$;
create or replace function public.market_completed_job(job_id text, a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.market_records j where j.kind = 'job' and j.id = job_id and j.data->>'status' = 'completed'
    and ((j.owner = a and j.party = b) or (j.owner = b and j.party = a)));
$$;

drop policy if exists "market read" on public.market_records;
create policy "market read" on public.market_records for select using (
  kind in ('cat', 'service')
  or (kind = 'rating' and (coalesce((data->>'hidden')::boolean, false) = false or owner = auth.uid() or party = auth.uid() or public.is_admin()))
  or (kind = 'account' and (is_provider or owner = auth.uid() or public.is_admin() or public.market_has_job(owner)))
  or (kind = 'job' and (owner = auth.uid() or party = auth.uid() or public.is_admin()))
);
drop policy if exists "market catalogue" on public.market_records;
create policy "market catalogue" on public.market_records for all
  using (kind in ('cat', 'service') and public.is_admin()) with check (kind in ('cat', 'service') and public.is_admin() and owner is null);
drop policy if exists "market account" on public.market_records;
create policy "market account" on public.market_records for all
  using (kind = 'account' and (owner = auth.uid() or public.is_admin()))
  with check (kind = 'account' and ((owner = auth.uid() and id = auth.uid()::text) or public.is_admin()));
drop policy if exists "market job insert" on public.market_records;
create policy "market job insert" on public.market_records for insert to anon, authenticated
  with check (kind = 'job' and party is not null and data->>'status' = 'requested' and (owner is null or owner = auth.uid()));
drop policy if exists "market job update" on public.market_records;
create policy "market job update" on public.market_records for update
  using (kind = 'job' and (owner = auth.uid() or party = auth.uid() or public.is_admin()));
drop policy if exists "market job delete" on public.market_records;
create policy "market job delete" on public.market_records for delete using (kind = 'job' and public.is_admin());
drop policy if exists "market rating insert" on public.market_records;
create policy "market rating insert" on public.market_records for insert
  with check (kind = 'rating' and owner = auth.uid() and public.market_completed_job(data->>'jobId', auth.uid(), party));
drop policy if exists "market rating update" on public.market_records;
create policy "market rating update" on public.market_records for update
  using (kind = 'rating' and (owner = auth.uid() or party = auth.uid() or public.is_admin()));
drop policy if exists "market rating delete" on public.market_records;
create policy "market rating delete" on public.market_records for delete using (kind = 'rating' and (owner = auth.uid() or public.is_admin()));

-- Members can't verify, feature or un-suspend themselves; a rated member can only change the reply.
create or replace function public.market_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'account' then new.is_provider := (new.data->>'role') = 'provider'; end if;
  new.updated_at := now();
  if public.is_admin() then return new; end if;
  if new.kind = 'account' then
    new.data := jsonb_set(new.data, '{suspended}', coalesce(case when tg_op = 'UPDATE' then old.data->'suspended' end, 'false'::jsonb));
    if new.data ? 'provider' then
      new.data := jsonb_set(new.data, '{provider,verified}', coalesce(case when tg_op = 'UPDATE' then old.data#>'{provider,verified}' end, 'false'::jsonb));
      new.data := jsonb_set(new.data, '{provider,featured}', coalesce(case when tg_op = 'UPDATE' then old.data#>'{provider,featured}' end, 'false'::jsonb));
    end if;
  elsif new.kind = 'rating' and tg_op = 'UPDATE' then
    if old.owner is distinct from auth.uid() then
      new.data := jsonb_set(old.data, '{reply}', coalesce(new.data->'reply', '""'::jsonb));
    else
      new.data := jsonb_set(new.data, '{reply}', coalesce(old.data->'reply', '""'::jsonb));
      new.data := jsonb_set(new.data, '{hidden}', coalesce(old.data->'hidden', 'false'::jsonb));
    end if;
    new.owner := old.owner; new.party := old.party;
  elsif new.kind = 'job' and tg_op = 'UPDATE' then
    new.owner := old.owner; new.party := old.party;
  end if;
  return new;
end $$;
drop trigger if exists market_guard on public.market_records;
create trigger market_guard before insert or update on public.market_records
  for each row execute function public.market_guard();

-- ======================================================================
-- Availability, open requests, offers (quotations) and quote templates.
-- Safe to run again on a database that already has the tables above.
-- ======================================================================
alter table public.market_records drop constraint if exists market_records_kind_check;
alter table public.market_records add constraint market_records_kind_check
  check (kind in ('cat', 'service', 'account', 'job', 'rating', 'request', 'offer', 'template'));

create or replace function public.market_is_provider() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.market_records a where a.kind = 'account' and a.owner = auth.uid() and a.is_provider
    and coalesce((a.data->>'suspended')::boolean, false) = false);
$$;
create or replace function public.market_offered(request_id text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.market_records o where o.kind = 'offer' and o.owner = auth.uid() and o.data->>'requestId' = request_id);
$$;
-- A provider may offer on a request that is open, before its deadline, for a service they list,
-- respecting "verified only" and the maximum number of offers.
create or replace function public.market_can_offer(request_id text, customer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.market_records r, public.market_records p
    where r.kind = 'request' and r.id = request_id and r.owner = customer and r.owner <> auth.uid()
      and r.data->>'status' = 'open' and (r.data->>'closesAt')::timestamptz > now()
      and p.kind = 'account' and p.owner = auth.uid() and p.is_provider and coalesce((p.data->>'suspended')::boolean, false) = false
      and ((p.data->'provider'->>'core') = (r.data->>'serviceId') or (p.data->'provider'->'extra') ? (r.data->>'serviceId'))
      and (coalesce((r.data->>'verifiedOnly')::boolean, false) = false or coalesce((p.data->'provider'->>'verified')::boolean, false))
      and (select count(*) from public.market_records o where o.kind = 'offer' and o.data->>'requestId' = request_id
             and o.data->>'status' <> 'withdrawn' and o.owner <> auth.uid()) < coalesce((r.data->>'maxOffers')::int, 5)
  );
$$;
create or replace function public.market_offer_accepted(offer_id text, customer uuid, provider uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.market_records o where o.kind = 'offer' and o.id = offer_id and o.owner = provider and o.party = customer
    and o.data->>'status' = 'accepted');
$$;
-- Offer counts per request for everyone (the offers themselves stay private).
create or replace function public.market_offer_counts() returns table (request_id text, n bigint)
language sql stable security definer set search_path = public as $$
  select o.data->>'requestId', count(*) from public.market_records o
  where o.kind = 'offer' and o.data->>'status' <> 'withdrawn' group by 1;
$$;
grant execute on function public.market_offer_counts() to anon, authenticated;

drop policy if exists "market read" on public.market_records;
create policy "market read" on public.market_records for select using (
  kind in ('cat', 'service')
  or (kind = 'rating' and (coalesce((data->>'hidden')::boolean, false) = false or owner = auth.uid() or party = auth.uid() or public.is_admin()))
  or (kind = 'account' and (is_provider or owner = auth.uid() or public.is_admin() or public.market_has_job(owner)))
  or (kind = 'job' and (owner = auth.uid() or party = auth.uid() or public.is_admin()))
  or (kind = 'request' and (owner = auth.uid() or public.is_admin() or (data->>'status' = 'open' and public.market_is_provider()) or public.market_offered(id)))
  or (kind = 'offer' and (owner = auth.uid() or party = auth.uid() or public.is_admin()))
  or (kind = 'template' and (owner = auth.uid() or public.is_admin()))
);

-- Jobs can also be created as "accepted" when the homeowner hires from an accepted offer.
drop policy if exists "market job insert" on public.market_records;
create policy "market job insert" on public.market_records for insert to anon, authenticated
  with check (kind = 'job' and party is not null and (owner is null or owner = auth.uid())
    and (data->>'status' = 'requested' or (data->>'status' = 'accepted' and public.market_offer_accepted(data->>'offerId', auth.uid(), party))));

drop policy if exists "market request insert" on public.market_records;
create policy "market request insert" on public.market_records for insert
  with check (kind = 'request' and owner = auth.uid() and data->>'status' = 'open');
drop policy if exists "market request change" on public.market_records;
create policy "market request change" on public.market_records for update using (kind = 'request' and (owner = auth.uid() or public.is_admin()));
drop policy if exists "market request delete" on public.market_records;
create policy "market request delete" on public.market_records for delete using (kind = 'request' and (owner = auth.uid() or public.is_admin()));

drop policy if exists "market offer insert" on public.market_records;
create policy "market offer insert" on public.market_records for insert
  with check (kind = 'offer' and owner = auth.uid() and public.market_can_offer(data->>'requestId', party));
drop policy if exists "market offer update" on public.market_records;
create policy "market offer update" on public.market_records for update
  using (kind = 'offer' and (owner = auth.uid() or party = auth.uid() or public.is_admin()));
drop policy if exists "market offer delete" on public.market_records;
create policy "market offer delete" on public.market_records for delete using (kind = 'offer' and (owner = auth.uid() or public.is_admin()));

drop policy if exists "market template" on public.market_records;
create policy "market template" on public.market_records for all
  using (kind = 'template' and (owner = auth.uid() or public.is_admin())) with check (kind = 'template' and owner = auth.uid());

-- Guard: members can't verify themselves; a rated member only changes the reply; the homeowner only
-- changes an offer's status and messages; a provider can only send or withdraw their own offer.
create or replace function public.market_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'account' then new.is_provider := (new.data->>'role') = 'provider'; end if;
  new.updated_at := now();
  if public.is_admin() then return new; end if;
  if new.kind = 'account' then
    new.data := jsonb_set(new.data, '{suspended}', coalesce(case when tg_op = 'UPDATE' then old.data->'suspended' end, 'false'::jsonb));
    if new.data ? 'provider' then
      new.data := jsonb_set(new.data, '{provider,verified}', coalesce(case when tg_op = 'UPDATE' then old.data#>'{provider,verified}' end, 'false'::jsonb));
      new.data := jsonb_set(new.data, '{provider,featured}', coalesce(case when tg_op = 'UPDATE' then old.data#>'{provider,featured}' end, 'false'::jsonb));
    end if;
  elsif new.kind = 'rating' and tg_op = 'UPDATE' then
    if old.owner is distinct from auth.uid() then
      new.data := jsonb_set(old.data, '{reply}', coalesce(new.data->'reply', '""'::jsonb));
    else
      new.data := jsonb_set(new.data, '{reply}', coalesce(old.data->'reply', '""'::jsonb));
      new.data := jsonb_set(new.data, '{hidden}', coalesce(old.data->'hidden', 'false'::jsonb));
    end if;
    new.owner := old.owner; new.party := old.party;
  elsif new.kind = 'offer' and tg_op = 'UPDATE' then
    if old.owner is distinct from auth.uid() then
      -- homeowner: status (shortlist, decline, accept) and the Q&A thread only
      if (new.data->>'status') not in ('submitted', 'shortlisted', 'declined', 'accepted') then new.data := jsonb_set(new.data, '{status}', old.data->'status'); end if;
      new.data := jsonb_set(jsonb_set(old.data, '{status}', new.data->'status'), '{thread}', coalesce(new.data->'thread', old.data->'thread'));
    elsif (new.data->>'status') not in ('submitted', 'shortlisted', 'withdrawn') then
      new.data := jsonb_set(new.data, '{status}', old.data->'status');
    end if;
    new.owner := old.owner; new.party := old.party;
  elsif new.kind in ('job', 'request', 'template') and tg_op = 'UPDATE' then
    new.owner := old.owner; new.party := old.party;
  end if;
  return new;
end $$;

-- ======================================================================
-- Notifications, private contact details, merchant catalogue and site settings.
-- Requests and quotes go through the portal: members' phone numbers and emails
-- live in a private "contact" record that only the member and admins can read.
-- Safe to run again.
-- ======================================================================
alter table public.market_records drop constraint if exists market_records_kind_check;
alter table public.market_records add constraint market_records_kind_check
  check (kind in ('cat', 'service', 'account', 'job', 'rating', 'request', 'offer', 'template', 'notification', 'product', 'merchant', 'settings', 'contact'));

-- Are two members linked by a job, offer, rating, or an open request (homeowner → matching provider, or provider who offered)?
create or replace function public.market_linked(ref_kind text, ref_id text, a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.market_records r where r.id = ref_id and r.kind = ref_kind and (
      (ref_kind in ('job', 'offer', 'rating') and ((r.owner = a and r.party = b) or (r.owner = b and r.party = a)))
      or (ref_kind = 'request' and r.owner = a and exists (
            select 1 from public.market_records p where p.kind = 'account' and p.owner = b and p.is_provider
              and ((p.data->'provider'->>'core') = (r.data->>'serviceId') or (p.data->'provider'->'extra') ? (r.data->>'serviceId'))))
      or (ref_kind = 'request' and r.owner = b and exists (
            select 1 from public.market_records o where o.kind = 'offer' and o.owner = a and o.data->>'requestId' = ref_id))
    ));
$$;

drop policy if exists "market read" on public.market_records;
create policy "market read" on public.market_records for select using (
  kind in ('cat', 'service', 'product', 'merchant', 'settings')
  or (kind = 'rating' and (coalesce((data->>'hidden')::boolean, false) = false or owner = auth.uid() or party = auth.uid() or public.is_admin()))
  or (kind = 'account' and (is_provider or owner = auth.uid() or public.is_admin() or public.market_has_job(owner)))
  or (kind = 'job' and (owner = auth.uid() or party = auth.uid() or public.is_admin()))
  or (kind = 'request' and (owner = auth.uid() or public.is_admin() or (data->>'status' = 'open' and public.market_is_provider()) or public.market_offered(id)))
  or (kind = 'offer' and (owner = auth.uid() or party = auth.uid() or public.is_admin()))
  or (kind = 'template' and (owner = auth.uid() or public.is_admin()))
  or (kind = 'notification' and (owner = auth.uid() or party = auth.uid() or public.is_admin()))
  or (kind = 'contact' and (owner = auth.uid() or public.is_admin()))
);

-- Quote requests and visits need an account now (no guest jobs).
drop policy if exists "market job insert" on public.market_records;
create policy "market job insert" on public.market_records for insert to authenticated
  with check (kind = 'job' and party is not null and owner = auth.uid()
    and (data->>'status' = 'requested' or (data->>'status' = 'accepted' and public.market_offer_accepted(data->>'offerId', auth.uid(), party))));

drop policy if exists "market notification insert" on public.market_records;
create policy "market notification insert" on public.market_records for insert to authenticated
  with check (kind = 'notification' and owner = auth.uid() and party is not null and party <> auth.uid()
    and public.market_linked(data->'ref'->>'kind', data->'ref'->>'id', auth.uid(), party));
drop policy if exists "market notification update" on public.market_records;
create policy "market notification update" on public.market_records for update
  using (kind = 'notification' and (owner = auth.uid() or party = auth.uid() or public.is_admin()));
drop policy if exists "market notification delete" on public.market_records;
create policy "market notification delete" on public.market_records for delete using (kind = 'notification' and public.is_admin());

drop policy if exists "market contact" on public.market_records;
create policy "market contact" on public.market_records for all
  using (kind = 'contact' and (owner = auth.uid() or public.is_admin())) with check (kind = 'contact' and owner = auth.uid() and id = 'c-' || auth.uid()::text);

drop policy if exists "market product" on public.market_records;
create policy "market product" on public.market_records for all
  using (kind = 'product' and (owner = auth.uid() or public.is_admin()))
  with check (kind = 'product' and (public.is_admin() or (owner = auth.uid() and public.market_is_provider())));

drop policy if exists "market admin records" on public.market_records;
create policy "market admin records" on public.market_records for all
  using (kind in ('merchant', 'settings') and public.is_admin()) with check (kind in ('merchant', 'settings') and public.is_admin());

-- Guard (replaces the earlier version): as before, plus a recipient may only mark a
-- notification read, a sender may only update its delivery status, and nobody can
-- change who a notification is from or to.
create or replace function public.market_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'account' then new.is_provider := (new.data->>'role') = 'provider'; end if;
  new.updated_at := now();
  if public.is_admin() or auth.role() = 'service_role' then return new; end if;
  if new.kind = 'account' then
    new.data := jsonb_set(new.data, '{suspended}', coalesce(case when tg_op = 'UPDATE' then old.data->'suspended' end, 'false'::jsonb));
    if new.data ? 'provider' then
      new.data := jsonb_set(new.data, '{provider,verified}', coalesce(case when tg_op = 'UPDATE' then old.data#>'{provider,verified}' end, 'false'::jsonb));
      new.data := jsonb_set(new.data, '{provider,featured}', coalesce(case when tg_op = 'UPDATE' then old.data#>'{provider,featured}' end, 'false'::jsonb));
    end if;
  elsif new.kind = 'rating' and tg_op = 'UPDATE' then
    if old.owner is distinct from auth.uid() then
      new.data := jsonb_set(old.data, '{reply}', coalesce(new.data->'reply', '""'::jsonb));
    else
      new.data := jsonb_set(new.data, '{reply}', coalesce(old.data->'reply', '""'::jsonb));
      new.data := jsonb_set(new.data, '{hidden}', coalesce(old.data->'hidden', 'false'::jsonb));
    end if;
    new.owner := old.owner; new.party := old.party;
  elsif new.kind = 'offer' and tg_op = 'UPDATE' then
    if old.owner is distinct from auth.uid() then
      if (new.data->>'status') not in ('submitted', 'shortlisted', 'declined', 'accepted') then new.data := jsonb_set(new.data, '{status}', old.data->'status'); end if;
      new.data := jsonb_set(jsonb_set(old.data, '{status}', new.data->'status'), '{thread}', coalesce(new.data->'thread', old.data->'thread'));
    elsif (new.data->>'status') not in ('submitted', 'shortlisted', 'withdrawn') then
      new.data := jsonb_set(new.data, '{status}', old.data->'status');
    end if;
    new.owner := old.owner; new.party := old.party;
  elsif new.kind = 'notification' then
    if tg_op = 'UPDATE' then
      if old.party = auth.uid() then
        new.data := jsonb_set(old.data, '{read}', coalesce(new.data->'read', old.data->'read'));
      else
        new.data := jsonb_set(old.data, '{channels}', coalesce(new.data->'channels', old.data->'channels'));
      end if;
      new.owner := old.owner; new.party := old.party;
    else
      new.data := jsonb_set(jsonb_set(new.data, '{from}', to_jsonb(auth.uid()::text)), '{to}', to_jsonb(new.party::text));
    end if;
  elsif new.kind in ('job', 'request', 'template', 'contact', 'product') and tg_op = 'UPDATE' then
    new.owner := old.owner; new.party := old.party;
  end if;
  return new;
end $$;
