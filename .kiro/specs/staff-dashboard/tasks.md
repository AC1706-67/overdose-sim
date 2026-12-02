# Implementation Plan: Staff Dashboard

## Overview

Build the protected `/staff` route in three layers: a testing foundation (vitest + fast-check), a pure patterns analysis module with property-based tests, and the full Staff page (auth gate, live alerts panel, recent reports table, patterns section). All sub-components are defined at module scope. No new CSS frameworks or charting libraries are introduced.

## Tasks

- [x] 1. Add vitest and fast-check dev dependencies and configure the test runner
  - Install `vitest` and `fast-check` as dev dependencies in `package.json`
  - Add `"test": "vitest run"` to the `scripts` section of `package.json`
  - Add `test: { environment: 'node' }` inside `defineConfig` in `vite.config.ts`
  - Confirm `npm run test` exits without error on an empty test suite
  - _Requirements: 11.1, 11.2, 12.3_

- [x] 2. Add lookup-map API functions to `src/lib/api.ts`
  - Implement `getZipCodeMap()`: call `getZipCodes()` and return `Map<string, string>` keyed by ZIP with label as value; throw on Supabase error
  - Implement `getAreaMap()`: query `areas` for all active rows (`eq('active', true)`), return `Map<number, string>` keyed by area `id` with area `name` as value; throw on Supabase error
  - Confirm `getRecentReports(days)` already accepts a numeric argument so calling it with `90` works without change
  - _Requirements: 4.1, 4.2, 4.3_

- [x] 3. Add all staff-dashboard i18n keys to `src/i18n.tsx`
  - Add the following key groups to both the `en` and `es` objects, keeping them together and in the same order:
    - Authentication: `staffSignInTitle`, `staffEmailLabel`, `staffPasswordLabel`, `staffSignInButton`, `staffSignOutButton`, `staffSignInError`, `staffNotAuthorized`, `staffLoading`
    - Dashboard layout: `staffDashboardTitle`, `staffAlertsHeading`, `staffReportsHeading`, `staffPatternsHeading`, `staffLoadError`, `staffRetry`
    - Alert panel: `staffNoAlerts`, `staffAlertZip`, `staffAlertNeighborhood`, `staffAlertCount`, `staffAlertAcknowledge`, `staffAlertResolve`, `staffAlertStatusOpen`, `staffAlertStatusAcknowledged`, `staffAlertAgeMinutes`, `staffAlertAgeHours`, `staffAlertAgeDays`, `staffAlertUpdateError`
    - Recent reports table: `staffReportsColTime`, `staffReportsColZip`, `staffReportsColNeighborhood`, `staffReportsColSubstance`, `staffReportsColNaloxone`, `staffReportsCol911`, `staffReportsColOutcome`, `staffReportsEmpty`
    - Patterns section headings: `staffPatTimeHeading`, `staffPatDayHeading`, `staffPatTimeOfDayHeading`, `staffPatPartOfMonthHeading`, `staffPatShareHeading`, `staffPatEmsHeading`, `staffPatPoliceHeading`, `staffPatNo911Heading`, `staffPatNaloxoneSourceHeading`, `staffPatNaloxoneDosesHeading`, `staffPatCountyHeading`, `staffPatAgeBandHeading`, `staffPatRecentReleaseHeading`, `staffPatGsYesHeading`, `staffPatGsNoHeading`
    - Patterns bucket labels: `staffPatHidden`, `staffPatDaySun`, `staffPatDayMon`, `staffPatDayTue`, `staffPatDayWed`, `staffPatDayThu`, `staffPatDayFri`, `staffPatDaySat`, `staffPatTodOvernight`, `staffPatTodMorning`, `staffPatTodAfternoon`, `staffPatTodEvening`, `staffPatPomFirst`, `staffPatPomMid`, `staffPatPomLate`, `staffPatNo911FearPolice`, `staffPatNo911HandledIt`, `staffPatNo911NoPhone`, `staffPatNo911Other`, `staffPatNo911Na`, `staffPatNo911Unknown`, `staffPatAgeBandUnder18`, `staffPatAgeBand1824`, `staffPatAgeBand2534`, `staffPatAgeBand3554`, `staffPatAgeBand55Plus`, `staffPatAgeBandUnknown`, `staffPatReleaseJailPrison`, `staffPatReleaseDetox`, `staffPatReleaseTreatment`, `staffPatReleaseNone`, `staffPatReleaseUnknown`
  - Every key added to `en` must have a matching key in `es`; use the English and Spanish values from the design document's i18n tables
  - _Requirements: 9.1, 9.2_

- [x] 4. Create `src/lib/patterns.ts` — pure patterns module
  - The file must import **only** `Report` from `src/lib/types.ts`; no imports from Supabase, `api.ts`, React, or any other module
  - Export the `GroupResult` interface: `{ label: string; count: number; hidden: boolean }`
  - Implement the private `isTimeEligible` predicate: returns `true` when `r.occurred === 'within_hour' || r.occurred === 'today'`
  - Implement the private `toGroup` helper: `{ label, count, hidden: count < 3 }`
  - [x] 4.1 Implement time-pattern functions
    - `byDayOfWeek(reports)`: filter to time-eligible, count into 7 buckets by `new Date(r.reported_hour).getDay()`, return exactly 7 `GroupResult` items in Sunday–Saturday order; include zero-count buckets as hidden
    - `byTimeOfDay(reports)`: filter to time-eligible, count into 4 buckets (overnight 0–5, morning 6–11, afternoon 12–17, evening 18–23) by `new Date(r.reported_hour).getHours()`, return exactly 4 items
    - `byPartOfMonth(reports)`: filter to time-eligible, count into 3 buckets (first 1–3, mid 4–15, late 16–31) by `new Date(r.reported_hour).getDate()`, return exactly 3 items
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_
  - [x] 4.2 Implement share-pattern functions
    - `byEmsCalled(reports)`: all reports, 3 buckets: yes, no, unknown
    - `byPolicePresentWhen911Called(reports)`: pre-filter `r.ems_called === 'yes'`, 3 buckets: yes, no, unknown
    - `byNo911Reason(reports)`: pre-filter `r.ems_called === 'no'`, 6 buckets matching the `No911Reason` union
    - `byNaloxoneSource(reports)`: all reports, 7 buckets matching the `NaloxoneSource` union
    - `byNaloxoneDoses(reports)`: all reports, 4 buckets matching the `NaloxoneDoses` union
    - _Requirements: 6.1, 6.2, 6.3_
  - [x] 4.3 Implement county-wide functions
    - `byAgeBand(reports)`: all reports, 6 buckets matching the `AgeBand` union; `GroupResult` objects must contain only `label`, `count`, `hidden` — no `zip` or `area_id` field
    - `byRecentRelease(reports)`: all reports, 5 buckets matching the `RecentRelease` union; same field constraint
    - `byKnewGoodSamaritan(reports)`: returns `{ calledYes: GroupResult[], calledNoOrUnknown: GroupResult[] }`; `calledYes` pre-filters `r.ems_called === 'yes'`, `calledNoOrUnknown` pre-filters `r.ems_called === 'no' || r.ems_called === 'unknown'`; both sub-arrays have 3 buckets (yes, no, unknown); same field constraint
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_
  - [x] 4.4 Implement aggregate wrapper functions
    - `computeTimePatterns(reports)`: thin wrapper returning `{ byDayOfWeek, byTimeOfDay, byPartOfMonth }`
    - `computeSharePatterns(reports)`: thin wrapper returning `{ byEmsCalled, byPolicePresentWhen911Called, byNo911Reason, byNaloxoneSource, byNaloxoneDoses }`
    - `computeCountyPatterns(reports)`: thin wrapper returning `{ byAgeBand, byRecentRelease, byKnewGoodSamaritan }`
    - _Requirements: 5.1, 6.1, 7.1_

- [x] 5. Create `src/lib/patterns.test.ts` — property-based tests
  - Import `vitest` (`it`, `expect`) and `fast-check` (`fc`)
  - Import all ten individual grouping functions and `GroupResult` from `patterns.ts`
  - Import the union types used by `Report` from `src/lib/types.ts`
  - Define `reportArb` using `fc.record` to generate arbitrary `Report` objects; use `fc.constantFrom` for each union-typed field exactly as shown in the design document's testing strategy; set `reported_hour` via `fc.date` mapped to `toISOString()`
  - Define `reportsArb` as `fc.array(reportArb, { minLength: 0, maxLength: 200 })`
  - [x] 5.1 Write property test for Property 1 — no visible group below threshold
    - Use all 12 group arrays (including both sub-arrays of `byKnewGoodSamaritan`)
    - Assert every `GroupResult` where `hidden === false` has `count >= 3`
    - Run with `{ numRuns: 100 }`
    - **Property 1: No visible group has count below the privacy threshold**
    - **Validates: Requirements 5.6, 6.3, 7.4, 11.3a**
  - [x] 5.2 Write property test for Property 2 — group counts sum to filtered input length
    - Verify `sumOf(byDayOfWeek(reports)) === eligible.length` (and likewise for `byTimeOfDay`, `byPartOfMonth`)
    - Verify `sumOf(byEmsCalled)`, `byNaloxoneSource`, `byNaloxoneDoses`, `byAgeBand`, `byRecentRelease` each equal `reports.length`
    - Verify `byPolicePresentWhen911Called` sum equals count of reports with `ems_called === 'yes'`
    - Verify `byNo911Reason` sum equals count of reports with `ems_called === 'no'`
    - Run with `{ numRuns: 100 }`
    - **Property 2: Group counts sum to filtered input length**
    - **Validates: Requirements 5.3, 5.4, 5.5, 6.2, 7.3, 11.3b**
  - [x] 5.3 Write property test for Property 3 — no geographic fields in county-wide output
    - Collect all groups from `byAgeBand`, `byRecentRelease`, and both sub-arrays of `byKnewGoodSamaritan`
    - Assert no group object has a `zip` or `area_id` property
    - Run with `{ numRuns: 100 }`
    - **Property 3: County-wide functions produce no geographic fields**
    - **Validates: Requirements 7.2, 7.5, 11.3c**
  - [x] 5.4 Write property test for Property 4 — past_week reports do not affect time patterns
    - Define `filtered = reports.filter(r => r.occurred !== 'past_week')`
    - Assert `byDayOfWeek(reports)` deep-equals `byDayOfWeek(filtered)`, and likewise for `byTimeOfDay` and `byPartOfMonth`
    - Use element-by-element comparison of `label`, `count`, and `hidden`
    - Run with `{ numRuns: 100 }`
    - **Property 4: Time-pattern functions ignore past_week reports**
    - **Validates: Requirements 5.2, 11.3d**
  - _Requirements: 11.3, 11.4_

- [x] 6. Checkpoint — run `npm run test` and confirm all property tests pass
  - Run `npm run test`; all four property tests must pass before any UI work begins
  - Fix any failures in `patterns.ts` before continuing
  - _Requirements: 11.4, 12.3_

- [x] 7. Build `src/pages/Staff.tsx` — full implementation
  - Define all sub-components (`SignInForm`, `MeterBar`, `AlertCard`, `RecentReportsTable`, `PatternsSection`) at **module scope**, not inside the `Staff` function body, to prevent React from treating them as new types on every render
  - Define the `AuthState` discriminated union: `'loading' | 'signed_out' | 'signed_in_checking' | 'staff' | 'not_staff'`
  - Do not use `localStorage` for session or user data; Supabase's `sessionStorage`-backed session is acceptable
  - Do not import the Supabase client directly; all calls go through `src/lib/api.ts`
  - All user-visible strings must come from `useLanguage()` / `t(key)` from `src/i18n.tsx`
  - [x] 7.1 Implement auth state machine and `SignInForm`
    - In `Staff`, declare `authState: AuthState` state starting at `'loading'`
    - On mount: call `getSession()`; if a session exists set `'signed_in_checking'` and call `isStaff()`, then set `'staff'` or `'not_staff'`; if no session set `'signed_out'`; on `getSession()` failure set `'signed_out'`
    - Subscribe to `onAuthChange()`; on session change repeat the `isStaff()` check and update state; store the unsubscribe function and call it in cleanup
    - When `authState === 'loading'` render a loading indicator using `t('staffLoading')`
    - When `authState === 'signed_out'` render `<SignInForm>`
    - When `authState === 'not_staff'` render the `t('staffNotAuthorized')` message and a "Sign out" button
    - When `authState === 'staff'` render the dashboard panels (implemented in 7.2–7.4) and a "Sign out" button
    - `SignInForm` props: `{ onSuccess: () => void }`; local state: `email`, `password`, `submitting`, `error`; on submit call `signIn(email, password)`, call `onSuccess()` on success, display error below the form on failure without clearing the email field
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 1.10, 1.11_
  - [x] 7.2 Implement `MeterBar`, `AlertCard`, and the live alerts panel
    - `MeterBar({ count, max })`: fill width = `(count / max) * 100`% clamped to `[0, 100]`; when `max === 0` width is `0`; display `count` as text to the right of the bar using existing CSS variables (`--line`, `--accent`); never use color as the sole communication channel
    - `AlertCard({ alert, zipMap, areaMap, maxCount, onAcknowledge, onResolve })`: display ZIP label from `zipMap`, neighborhood from `areaMap` when `area_id` is non-null, `report_count` as a number and as `<MeterBar>`, relative age string, status badge; "Acknowledge" button when `status === 'open'`, "Resolve" button when `status !== 'resolved'`; both buttons use the `.button` class (minimum 44 px touch target)
    - Implement the module-level `formatAge(createdAt, t)` helper: accepts the `t` callback; returns `${minutes} ${t('staffAlertAgeMinutes')}`, `${hours} ${t('staffAlertAgeHours')}`, or `${days} ${t('staffAlertAgeDays')}`
    - In `Staff`, when `authState` becomes `'staff'`: call `getZipCodeMap()`, `getAreaMap()`, `getAlerts()`, `getRecentReports(7)`, `getRecentReports(90)` concurrently via `Promise.all`; on any error set `loadError` and render a retry button without partial panels
    - Subscribe to `subscribeToAlerts()`; on change call `getAlerts()` again; store unsubscribe and call it in cleanup
    - When `setAlertStatus()` is called, re-fetch alerts via `getAlerts()` after the call completes; on failure display an inline error near the affected card
    - When `getAlerts()` returns an empty array, display `t('staffNoAlerts')` in place of the alert list
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12, 2.13, 10.1, 10.2, 10.4_
  - [x] 7.3 Implement `RecentReportsTable`
    - Props: `{ reports: Report[], areaMap: Map<number, string> }`
    - Columns: Time (formatted `reported_hour`), ZIP, Neighborhood (blank when `area_id` is null, resolved from `areaMap`), Substance, Naloxone used, 911 called, Outcome
    - Wrap the table in a container with `overflow-x: auto` so the table is readable on a 375 px viewport without horizontal scrolling
    - Display reports most-recent-first (already ordered by `getRecentReports`)
    - When `reports` is empty, display `t('staffReportsEmpty')` in place of the table
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 10.3_
  - [x] 7.4 Implement `PatternsSection`
    - Props: `{ reports: Report[] }`
    - Call `computeTimePatterns(reports)`, `computeSharePatterns(reports)`, and `computeCountyPatterns(reports)` from `src/lib/patterns.ts`
    - Render each result group as a labeled section with a `<MeterBar>` for non-hidden items; for hidden items render `t('staffPatHidden')` in place of the bar and count; the `max` for `MeterBar` within a group is the highest `count` among non-hidden items in that group
    - For `byKnewGoodSamaritan`, render `calledYes` under `t('staffPatGsYesHeading')` and `calledNoOrUnknown` under `t('staffPatGsNoHeading')` as separate sub-sections
    - Do not use any external charting library; plain HTML/CSS bars only
    - Translate bucket labels using the `staffPat*` keys added in task 3
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5_

- [x] 8. Final checkpoint — all quality gates pass
  - Run `npm run build`: TypeScript compiler and Vite must complete without errors
  - Run `npm run lint`: oxlint must report zero errors; fix any `erasableSyntaxOnly` violations (use union types, not `enum`)
  - Run `npm run test`: all four property-based tests must pass
  - Run `npm run test:db`: all existing PGlite tests must pass unchanged
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5_

## Notes

- Sub-tasks marked `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- All sub-components in `Staff.tsx` must be at module scope — never inside the `Staff` function body — to prevent the remount/focus-loss bug that was fixed in `Report.tsx`
- `patterns.ts` must be a pure module: its only external import is `Report` from `src/lib/types.ts`
- The privacy rule `hidden = count < 3` stores the actual count even when hidden; this is required for Property 2 (count conservation) to be verifiable
- Time patterns (`byDayOfWeek`, `byTimeOfDay`, `byPartOfMonth`) filter to `occurred === 'within_hour' | 'today'` before counting; `past_week` reports are silently excluded
- County-wide `GroupResult` objects (`byAgeBand`, `byRecentRelease`, `byKnewGoodSamaritan`) must contain only `label`, `count`, `hidden` — adding `zip` or `area_id` breaks Property 3

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3"] },
    { "id": 2, "tasks": ["4.1", "4.2", "4.3"] },
    { "id": 3, "tasks": ["4.4"] },
    { "id": 4, "tasks": ["5.1", "5.2", "5.3", "5.4"] },
    { "id": 5, "tasks": ["6"] },
    { "id": 6, "tasks": ["7.1"] },
    { "id": 7, "tasks": ["7.2", "7.3", "7.4"] },
    { "id": 8, "tasks": ["8"] }
  ]
}
```
