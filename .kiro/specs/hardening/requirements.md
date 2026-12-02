# Requirements: Hardening

## Introduction

Five changes that make Overdose SIM safer to run in public and easier to keep
alive during judging: spam protection that does not identify anyone, browser
security headers, CI, a keep-alive ping, and an accessibility pass.

No page changes how it works, except where a requirement below says so.

## Privacy constraints (from `.kiro/steering/privacy.md`)

- No IP address, device ID, user agent, fingerprint, or any other fact about the
  reporter is read, used, or stored by the spam limit.
- The public (`anon`) still cannot read, update, or delete reports.
- Nothing here adds a public query that returns counts under 3, per-area
  counts, or per-hour counts.
- No analytics, ad, or session-replay scripts. No third-party fonts or CDNs.
- No cookies or local storage for public visitors.
- No new dependencies.

## Requirements

### 1. Spam protection without identity

1.1 `public.alert_config` has two new columns, both `integer not null` with a
check of `>= 1`: `max_reports_per_zip_hour` (default 20) and
`max_reports_per_hour` (default 200).

1.2 A `BEFORE INSERT` trigger on `public.reports` (`security definer`,
`set search_path = ''`) counts reports where `reported_hour =
date_trunc('hour', now())`, for the same ZIP and for all ZIPs. If either count
has reached its limit, the insert fails with errcode `P0001` and message
`rate_limited`.

1.3 The trigger reads only `reports.zip`, `reports.reported_hour`, and
`alert_config`. It stores nothing.

1.4 The limits come from `alert_config` on every insert. Changing the row
changes the behavior with no deploy.

1.5 The change is one new migration file. No existing migration is edited.

1.6 `submitReport()` in `src/lib/api.ts` throws a `RateLimitedError` when the
database error message is `rate_limited`. Other errors are thrown unchanged.

1.7 The Report page shows this message in English and Spanish when
`RateLimitedError` is thrown: "Too many reports from this area right now.
Please try again later. If someone needs help, call 911." Any other error keeps
the current generic message.

1.8 `npm run test:db` covers: limit reached is rejected, under limit works, a
different ZIP still works, limits are read from `alert_config`, and the public
still cannot read reports.

### 2. Security headers

2.1 `vercel.json` keeps the existing rewrite and adds these headers for every
route (`/(.*)`):

- `Content-Security-Policy`: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://kwslrlrmqzjvzpbxltuv.supabase.co wss://kwslrlrmqzjvzpbxltuv.supabase.co; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`
- `Referrer-Policy`: `no-referrer`
- `Permissions-Policy`: `geolocation=(), camera=(), microphone=(), interest-cohort=()`
- `X-Content-Type-Options`: `nosniff`
- `Strict-Transport-Security`: `max-age=63072000; includeSubDomains`

2.2 The built app must not need anything the CSP blocks (no inline scripts,
no third-party hosts).

### 3. CI

3.1 `.github/workflows/ci.yml` runs on push and pull request to `main`, with
Node 22 and `npm ci`, then `npm run lint`, `npm run build`, `npm run test`,
`npm run test:db`.

3.2 `README.md` starts with a CI status badge.

### 4. Keep-alive

4.1 `.github/workflows/keep-alive.yml` runs every Monday and Thursday and on
manual trigger.

4.2 It calls the `public_trends` RPC with `curl`, using repo secrets
`SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. It only reads. It fails the job
on an HTTP error.

4.3 `README.md` has a short "Keep-alive" note naming the two secrets.

### 5. Accessibility pass (Report, Trends, Staff, Home, Layout)

5.1 When the Report step changes, keyboard focus moves to that step's heading.

5.2 Error and status messages use `role="alert"` or `aria-live="polite"`.

5.3 Every input has a visible label. Every button has a clear name, including
repeated buttons such as per-alert Acknowledge and Resolve.

5.4 Text and button colors in `src/index.css` meet WCAG AA contrast (4.5:1).
Error text no longer uses the plain `red` keyword.

5.5 `prefers-reduced-motion: reduce` is respected.

5.6 Tap targets are at least 44px.

### Cross-cutting

6.1 Every new public string is in `src/i18n.tsx` in English and Spanish.

6.2 `npm run lint`, `npm run build`, `npm run test` and `npm run test:db` all
pass.
