-- Overdose Signal: initial schema
--
-- Privacy rules this schema enforces (do not weaken without a reason):
--   1. No accounts, names, phone numbers, IPs or device IDs on a report.
--   2. Location is a ZIP code plus an optional area chosen from a pick list.
--      There is no free-text field anywhere on a report.
--   3. The database sets the report time and rounds it to the hour.
--      The client cannot supply an id or a timestamp.
--   4. The public can submit reports but can never read them back.
--   5. Public trend numbers hide any group with fewer than 3 reports.
--   6. Only staff listed in public.staff can read reports and alerts.

-- ---------------------------------------------------------------------------
-- Lookup tables
-- ---------------------------------------------------------------------------

create table public.zip_codes (
  zip    text primary key check (zip ~ '^[0-9]{5}$'),
  label  text not null,
  active boolean not null default true
);

create table public.areas (
  id     smallint generated always as identity primary key,
  zip    text not null references public.zip_codes (zip),
  name   text not null,
  active boolean not null default true,
  unique (zip, name)
);

create index areas_zip_idx on public.areas (zip);

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------

create type public.yes_no_unknown   as enum ('yes', 'no', 'unknown');
create type public.report_outcome   as enum ('survived', 'died', 'unknown');
create type public.occurred_window  as enum ('within_hour', 'today', 'past_week');
create type public.substance_type   as enum ('opioid', 'stimulant', 'mixed', 'other', 'unknown');
create type public.report_setting   as enum ('home', 'outdoors', 'vehicle', 'shelter', 'business', 'other', 'unknown');
create type public.reporter_type    as enum ('witness', 'self', 'outreach', 'other');

create table public.reports (
  id             uuid primary key default gen_random_uuid(),
  reported_hour  timestamptz not null default date_trunc('hour', now()),
  zip            text not null references public.zip_codes (zip),
  area_id        smallint references public.areas (id),
  occurred       public.occurred_window not null default 'within_hour',
  naloxone_used  public.yes_no_unknown  not null default 'unknown',
  ems_called     public.yes_no_unknown  not null default 'unknown',
  outcome        public.report_outcome  not null default 'unknown',
  substance      public.substance_type  not null default 'unknown',
  setting        public.report_setting  not null default 'unknown',
  reporter       public.reporter_type   not null default 'witness'
);

create index reports_zip_hour_idx  on public.reports (zip, reported_hour desc);
create index reports_area_hour_idx on public.reports (area_id, reported_hour desc) where area_id is not null;

-- The server, not the client, decides the id and the time.
create function public.reports_before_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.id := gen_random_uuid();
  new.reported_hour := date_trunc('hour', now());

  if not exists (
    select 1 from public.zip_codes z where z.zip = new.zip and z.active
  ) then
    raise exception 'ZIP code % is not in the service area', new.zip
      using errcode = 'check_violation';
  end if;

  if new.area_id is not null and not exists (
    select 1 from public.areas a
    where a.id = new.area_id and a.zip = new.zip and a.active
  ) then
    raise exception 'Area does not belong to ZIP code %', new.zip
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger reports_before_insert
  before insert on public.reports
  for each row execute function public.reports_before_insert();

-- ---------------------------------------------------------------------------
-- Staff
-- ---------------------------------------------------------------------------

-- Add a row here (from the Supabase dashboard) to give a signed-in user
-- access to the staff dashboard. Nobody can add themselves.
create table public.staff (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.staff s where s.user_id = (select auth.uid())
  );
$$;

-- ---------------------------------------------------------------------------
-- Hotspot alerts
-- ---------------------------------------------------------------------------

-- One row. Change these numbers to tune when an alert fires.
create table public.alert_config (
  id           boolean primary key default true check (id),
  window_hours integer not null default 48 check (window_hours between 1 and 720),
  threshold    integer not null default 3  check (threshold >= 2)
);

insert into public.alert_config default values;

create type public.alert_status as enum ('open', 'acknowledged', 'resolved');

create table public.alerts (
  id              bigint generated always as identity primary key,
  zip             text not null references public.zip_codes (zip),
  area_id         smallint references public.areas (id),  -- null = whole ZIP
  report_count    integer not null,
  window_hours    integer not null,
  status          public.alert_status not null default 'open',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  acknowledged_by uuid references auth.users (id),
  acknowledged_at timestamptz
);

-- At most one live (open or acknowledged) alert per ZIP or per area.
create unique index alerts_one_live_per_cell
  on public.alerts (zip, coalesce(area_id, 0))
  where status <> 'resolved';

create index alerts_status_idx on public.alerts (status, created_at desc);

-- After every report, count recent reports for the ZIP (and for the area,
-- if one was picked). Open an alert, or bump the count on the live one.
create function public.reports_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cfg        public.alert_config%rowtype;
  since      timestamptz;
  zip_count  integer;
  area_count integer;
begin
  select * into cfg from public.alert_config limit 1;
  since := now() - make_interval(hours => cfg.window_hours);

  select count(*) into zip_count
  from public.reports r
  where r.zip = new.zip and r.reported_hour >= since;

  if zip_count >= cfg.threshold then
    insert into public.alerts (zip, area_id, report_count, window_hours)
    values (new.zip, null, zip_count, cfg.window_hours)
    on conflict (zip, coalesce(area_id, 0)) where status <> 'resolved'
    do update set report_count = excluded.report_count, updated_at = now();
  end if;

  if new.area_id is not null then
    select count(*) into area_count
    from public.reports r
    where r.area_id = new.area_id and r.reported_hour >= since;

    if area_count >= cfg.threshold then
      insert into public.alerts (zip, area_id, report_count, window_hours)
      values (new.zip, new.area_id, area_count, cfg.window_hours)
      on conflict (zip, coalesce(area_id, 0)) where status <> 'resolved'
      do update set report_count = excluded.report_count, updated_at = now();
    end if;
  end if;

  return null;
end;
$$;

create trigger reports_after_insert
  after insert on public.reports
  for each row execute function public.reports_after_insert();

-- A signed-in user editing an alert directly can only change its status;
-- everything else is fixed. Updates made by the report trigger above run at
-- trigger depth 2 and pass through untouched.
create function public.alerts_before_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_trigger_depth() = 1 and (select auth.uid()) is not null then
    new.zip          := old.zip;
    new.area_id      := old.area_id;
    new.report_count := old.report_count;
    new.window_hours := old.window_hours;
    new.created_at   := old.created_at;
    new.updated_at   := now();
    if new.status = 'acknowledged' and old.status = 'open' then
      new.acknowledged_by := (select auth.uid());
      new.acknowledged_at := now();
    else
      new.acknowledged_by := old.acknowledged_by;
      new.acknowledged_at := old.acknowledged_at;
    end if;
  end if;
  return new;
end;
$$;

create trigger alerts_before_update
  before update on public.alerts
  for each row execute function public.alerts_before_update();

-- ---------------------------------------------------------------------------
-- Public trends (aggregated, small numbers hidden)
-- ---------------------------------------------------------------------------

-- Weekly report counts per ZIP. Any ZIP-week with fewer than 3 reports is
-- left out entirely, so a small number can never point at one person.
create function public.public_trends(weeks integer default 12)
returns table (zip text, week_start date, report_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select r.zip,
         date_trunc('week', r.reported_hour)::date as week_start,
         count(*)::integer as report_count
  from public.reports r
  where r.reported_hour >= date_trunc('week', now())
        - make_interval(weeks => least(greatest(coalesce(weeks, 12), 1), 52))
  group by r.zip, date_trunc('week', r.reported_hour)
  having count(*) >= 3
  order by week_start, r.zip;
$$;

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------

alter table public.zip_codes    enable row level security;
alter table public.areas        enable row level security;
alter table public.reports      enable row level security;
alter table public.staff        enable row level security;
alter table public.alert_config enable row level security;
alter table public.alerts       enable row level security;

-- Start from nothing, then grant only what each role needs.
revoke all on public.zip_codes, public.areas, public.reports, public.staff,
              public.alert_config, public.alerts
  from anon, authenticated;

revoke execute on function public.reports_before_insert() from public, anon, authenticated;
revoke execute on function public.reports_after_insert()  from public, anon, authenticated;
revoke execute on function public.alerts_before_update()  from public, anon, authenticated;

-- Pick lists: anyone can read the active ones.
grant select on public.zip_codes, public.areas to anon, authenticated;

create policy "anyone can read active zips" on public.zip_codes
  for select to anon, authenticated using (active);

create policy "anyone can read active areas" on public.areas
  for select to anon, authenticated using (active);

-- Reports: anyone can submit, and only these columns.
grant insert (zip, area_id, occurred, naloxone_used, ems_called, outcome,
              substance, setting, reporter)
  on public.reports to anon, authenticated;

create policy "anyone can submit a report" on public.reports
  for insert to anon, authenticated with check (true);

-- Reports: only staff can read.
grant select on public.reports to authenticated;

create policy "staff can read reports" on public.reports
  for select to authenticated using ((select public.is_staff()));

-- Staff table: a signed-in user can see only their own row.
grant select on public.staff to authenticated;

create policy "users can see their own staff row" on public.staff
  for select to authenticated using (user_id = (select auth.uid()));

-- Alerts: staff can read them and change the status.
grant select on public.alerts to authenticated;
grant update (status) on public.alerts to authenticated;

create policy "staff can read alerts" on public.alerts
  for select to authenticated using ((select public.is_staff()));

create policy "staff can update alerts" on public.alerts
  for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

-- Alert settings: staff can read. Change them from the Supabase dashboard.
grant select on public.alert_config to authenticated;

create policy "staff can read alert config" on public.alert_config
  for select to authenticated using ((select public.is_staff()));

-- Functions the app calls.
revoke execute on function public.is_staff() from public, anon;
grant  execute on function public.is_staff() to authenticated;

revoke execute on function public.public_trends(integer) from public;
grant  execute on function public.public_trends(integer) to anon, authenticated;

-- Live updates for the staff dashboard.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.alerts;
  end if;
end;
$$;
