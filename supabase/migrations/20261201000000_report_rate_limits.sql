-- Spam protection that does not identify anyone.
--
-- Limits how many reports one ZIP, and the whole county, can receive in the
-- current clock hour. The only inputs are the ZIP the reporter picked and the
-- clock. No IP address, device ID, or other fact about the reporter is read or
-- stored. The limits live in alert_config so they can change without a deploy.
--
-- Known limit: anyone can use up a ZIP's hourly quota and block real reports
-- from that ZIP until the next hour.

alter table public.alert_config
  add column max_reports_per_zip_hour integer not null default 20
    check (max_reports_per_zip_hour >= 1),
  add column max_reports_per_hour integer not null default 200
    check (max_reports_per_hour >= 1);

-- Keeps the county-wide count cheap as the table grows.
create index reports_hour_idx on public.reports (reported_hour);

create function public.reports_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  cfg        public.alert_config%rowtype;
  this_hour  timestamptz := date_trunc('hour', now());
  zip_count  integer;
  all_count  integer;
begin
  select * into cfg from public.alert_config limit 1;

  select count(*) into zip_count
  from public.reports r
  where r.reported_hour = this_hour and r.zip = new.zip;

  select count(*) into all_count
  from public.reports r
  where r.reported_hour = this_hour;

  if zip_count >= cfg.max_reports_per_zip_hour
     or all_count >= cfg.max_reports_per_hour then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  return new;
end;
$$;

-- Triggers on the same event fire in name order, so reports_before_insert
-- (ZIP and area checks) runs first and bad input is rejected before counting.
create trigger reports_rate_limit
  before insert on public.reports
  for each row execute function public.reports_rate_limit();

revoke execute on function public.reports_rate_limit() from public, anon, authenticated;
