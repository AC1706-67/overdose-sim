# Design: Hardening

## 1. Spam protection

**Migration:** `supabase/migrations/20261201000000_report_rate_limits.sql`.

- `alter table public.alert_config add column max_reports_per_zip_hour integer
  not null default 20 check (max_reports_per_zip_hour >= 1)`, and the same for
  `max_reports_per_hour` with default 200.
- `create index reports_hour_idx on public.reports (reported_hour)` so the
  overall count stays cheap as the table grows.
- `public.reports_rate_limit()` is a `BEFORE INSERT ... FOR EACH ROW` trigger
  function. It is `security definer` with `set search_path = ''`, so it can
  count rows the public cannot read. Execute is revoked from `public`, `anon`,
  `authenticated`, like the other trigger functions.
- The trigger is named `reports_rate_limit`. Postgres fires same-event triggers
  in name order, so `reports_before_insert` runs first. Bad ZIPs and bad areas
  are rejected before anything is counted.
- It runs `count(*)` for `zip = new.zip` and for all rows, both with
  `reported_hour = date_trunc('hour', now())`. If `zip_count >= per-ZIP limit`
  or `total >= overall limit`, it raises `rate_limited` with errcode `P0001`.

**Why this does not identify anyone.** The only inputs are the ZIP the reporter
chose and the clock. There is no IP, header, or device value in the database
path, and nothing is written. Supabase and Vercel keep their own request logs,
which is already listed under Known limits.

**Known limits to say in the demo.**

- Anyone can fill a ZIP's hourly quota and block real reports from that ZIP
  for the rest of the hour. This protects the data from flooding. It does not
  stop a determined attacker from blocking a ZIP. A zero-knowledge proof of
  uniqueness stays a stretch goal.
- Under parallel inserts the count can go over a limit by a few rows.
- The limit is on the clock hour, so the quota resets at the top of the hour.

**Client.**

- `api.ts` exports `class RateLimitedError extends Error`. `submitReport()`
  checks `error.message === 'rate_limited'` and throws it. The class has no
  constructor parameter properties (`erasableSyntaxOnly`).
- `Report.tsx` keeps a second boolean, `rateLimited`. The catch block sets it
  when `err instanceof RateLimitedError`, otherwise sets `submitError`. The
  error paragraph shows `reportRateLimited` instead of `reportError`.
- New string `reportRateLimited` in English and Spanish.

## 2. Security headers

`vercel.json` gets a `headers` array with one entry for `/(.*)`. The rewrite is
unchanged. `style-src` keeps `'unsafe-inline'` because pages use React `style`
props. `script-src 'self'` works because Vite emits only external module
scripts. The Supabase host appears in `connect-src` for REST and realtime.

## 3. CI

`.github/workflows/ci.yml`: `actions/checkout`, `actions/setup-node` with
Node 22 and npm cache, `npm ci`, then lint, build, test, test:db as separate
steps. Permissions are `contents: read`. Badge URL:
`https://github.com/AC1706-67/overdose-sim/actions/workflows/ci.yml/badge.svg`.

The build does not read the Supabase environment variables (supabase.ts checks them at runtime in the browser), so CI needs no secrets.

## 4. Keep-alive

`.github/workflows/keep-alive.yml`: cron `0 14 * * 1,4` plus
`workflow_dispatch`. One step runs `curl --fail-with-body -X POST
"$SUPABASE_URL/rest/v1/rpc/public_trends"` with `apikey` and
`Authorization: Bearer` headers set to the publishable key, and body
`{"weeks": 1}`. `public_trends` is a read-only function that hides groups
under 3, so the ping adds no data and exposes nothing the trends page does
not. Secrets pass through `env`, never inline in the command.

## 5. Accessibility

- **Focus:** `Report` has an effect keyed on `stepIndex`. After a step change
  (not on first load) it finds the `h1` in `main`, sets `tabindex="-1"`, and
  calls `focus()`.
- **Live regions:** the "Sending..." paragraph becomes a persistent
  `aria-live="polite"` container so screen readers announce changes. Error
  paragraphs keep `role="alert"`. Staff loading text gets `role="status"`.
- **Labels:** the ZIP input gets a visible `<label>` (new string
  `reportZipLabel`) in place of `aria-label`. Alert Acknowledge and Resolve
  buttons add the ZIP to the accessible name. Table headers get
  `scope="col"`.
- **Contrast:** checked with a throwaway script (not committed) against the
  CSS variables. Fixes: error text uses a new `.error` class with
  `--alert-bg` (`red` on the page background is about 3.9:1), the focus ring
  color is darkened and set to white on the red emergency banner, and input and
  toggle borders use `--muted` instead of `--line` so they are visible.
- **Motion:** a `prefers-reduced-motion: reduce` block turns off transitions,
  animations and smooth scrolling.
- **Tap targets:** interactive elements already use at least 44px. The two
  stand-alone links on the thank-you page get a `.link-block` class with
  `min-height: 44px`.
- **Disabled buttons:** a `:disabled` style lowers opacity so the state is
  visible. Disabled controls are exempt from contrast rules.

Trends is a placeholder page. It has a heading and a paragraph and needs no
change. Its accessibility is covered when the trends spec is built.

## Testing

`scripts/test-db.mjs` gets a "Spam protection" section. It lowers limits with
the superuser connection, tests as `anon`, and restores the defaults. Other
checks: the config check constraint rejects 0, and the public still cannot
read reports after the trigger exists.
