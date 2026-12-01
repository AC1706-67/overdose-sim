-- report-flow: add seven new columns to public.reports
--
-- This migration is purely additive. It does not modify 20261113000000_init.sql.
--
-- New enum types
-- -------------
-- naloxone_doses, naloxone_source, no_911_reason, recent_release, age_band
--
-- Extended enum
-- -------------
-- reporter_type gains 'prefer_not_to_say'
--
-- New columns on public.reports (all NOT NULL DEFAULT 'unknown')
-- -------------
-- naloxone_doses, naloxone_source, police_present, no_911_reason,
-- recent_release, age_band, knows_good_samaritan

-- ---------------------------------------------------------------------------
-- New enum types
-- ---------------------------------------------------------------------------

create type public.naloxone_doses as enum (
  'one', 'two', 'three_plus', 'unknown'
);

create type public.naloxone_source as enum (
  'raep', 'pharmacy', 'vending_box', 'friend_family',
  'other', 'not_applicable', 'unknown'
);

create type public.no_911_reason as enum (
  'fear_of_police', 'handled_it', 'no_phone',
  'other', 'not_applicable', 'unknown'
);

create type public.recent_release as enum (
  'jail_prison', 'detox', 'treatment', 'none', 'unknown'
);

create type public.age_band as enum (
  'under_18', '18_24', '25_34', '35_54', '55_plus', 'unknown'
);

-- ---------------------------------------------------------------------------
-- Extend the existing reporter_type enum
-- ---------------------------------------------------------------------------

alter type public.reporter_type add value 'prefer_not_to_say';

-- ---------------------------------------------------------------------------
-- New columns on public.reports
-- ---------------------------------------------------------------------------

alter table public.reports
  add column naloxone_doses       public.naloxone_doses  not null default 'unknown',
  add column naloxone_source      public.naloxone_source not null default 'unknown',
  add column police_present       public.yes_no_unknown  not null default 'unknown',
  add column no_911_reason        public.no_911_reason   not null default 'unknown',
  add column recent_release       public.recent_release  not null default 'unknown',
  add column age_band             public.age_band        not null default 'unknown',
  add column knows_good_samaritan public.yes_no_unknown  not null default 'unknown';

-- ---------------------------------------------------------------------------
-- Grant INSERT on the new columns to anon and authenticated
-- (additive — the existing init grant on the original columns is unchanged)
-- ---------------------------------------------------------------------------

grant insert (naloxone_doses, naloxone_source, police_present,
              no_911_reason, recent_release, age_band, knows_good_samaritan)
  on public.reports to anon, authenticated;
