# Implementation Plan: Hardening

## Tasks

- [x] 1. Add the rate-limit migration
  - New file `supabase/migrations/20261201000000_report_rate_limits.sql`
  - Two `alert_config` columns, index on `reported_hour`, `reports_rate_limit()` trigger function and trigger, revoke execute
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

- [x] 2. Add "Spam protection" tests to `scripts/test-db.mjs`
  - Limit reached rejected with `rate_limited` / `P0001`
  - Under limit works, different ZIP still works
  - Limits read from `alert_config`, constraint rejects 0
  - Public still cannot read reports
  - _Requirements: 1.8_

- [x] 3. Client handling of `rate_limited`
  - `RateLimitedError` and `submitReport()` change in `src/lib/api.ts`
  - `reportRateLimited` string in English and Spanish
  - Report page shows it for rate limits, generic message otherwise
  - _Requirements: 1.6, 1.7, 6.1_

- [x] 4. Security headers in `vercel.json`
  - Keep the rewrite, add the five headers
  - _Requirements: 2.1, 2.2_

- [x] 5. CI workflow and README badge
  - `.github/workflows/ci.yml`, badge at the top of `README.md`
  - _Requirements: 3.1, 3.2_

- [x] 6. Keep-alive workflow and README note
  - `.github/workflows/keep-alive.yml`, "Keep-alive" section in `README.md`
  - _Requirements: 4.1, 4.2, 4.3_

- [x] 7. Accessibility pass
  - Focus the heading on step change in `Report.tsx`
  - Live regions, visible ZIP label, unique button names, table `scope`
  - Contrast, reduced motion, tap targets in `src/index.css`
  - New strings in English and Spanish
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 6.1_

- [x] 8. Final checks
  - `npm run lint`, `npm run build`, `npm run test`, `npm run test:db` all pass
  - _Requirements: 6.2_
