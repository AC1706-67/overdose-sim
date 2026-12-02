# Requirements Document

## Introduction

The Staff Dashboard is a protected section of Overdose SIM at `/staff`. It gives authorized outreach staff a real-time view of active hotspot alerts and a 7-day report history, plus a patterns section showing aggregated trends over the last 90 days. Access is gated behind Supabase email/password authentication followed by a staff-membership check. All data calls go through `src/lib/api.ts`; the aggregation and privacy-filter logic lives in a pure module `src/lib/patterns.ts`. Two new dev dependencies are added — vitest and fast-check — solely for unit-testing `patterns.ts`.

## Glossary

- **Staff_Page**: The React component at `src/pages/Staff.tsx` that renders the `/staff` route.
- **Auth_Layer**: The sign-in form and session-tracking logic within `Staff_Page`, using `signIn()`, `signOut()`, `getSession()`, and `onAuthChange()` from `src/lib/api.ts`.
- **Alert_Panel**: The live-alert section at the top of the dashboard, fed by `getAlerts()` and kept current by `subscribeToAlerts()`.
- **Reports_Table**: The 7-day recent-report table rendered from `getRecentReports()`.
- **Patterns_Module**: The pure TypeScript module `src/lib/patterns.ts`. It accepts a `Report[]` array and returns aggregated, privacy-filtered summaries. It imports nothing from Supabase, the API layer, or React.
- **Patterns_Section**: The UI section of the dashboard that displays output from `Patterns_Module`.
- **Report**: A stored report object as defined in `src/lib/types.ts`. Fields used by `Patterns_Module`: `zip`, `area_id`, `occurred`, `naloxone_used`, `ems_called`, `outcome`, `substance`, `setting`, `reporter`, `naloxone_doses`, `naloxone_source`, `police_present`, `no_911_reason`, `recent_release`, `age_band`, `knows_good_samaritan`, `reported_hour`.
- **Alert**: A stored alert object as defined in `src/lib/types.ts`.
- **Hidden_Group**: A count group whose value is fewer than 3 reports. It is replaced with the string "Fewer than 3, hidden" in all displayed output.
- **Time_Eligible_Report**: A `Report` whose `occurred` field is `within_hour` or `today`. Reports with `occurred = past_week` are excluded from time-pattern calculations.
- **ZipCodeMap**: A `Map<string, string>` from ZIP code to its display label, returned by `getZipCodeMap()` in `src/lib/api.ts`.
- **AreaMap**: A `Map<number, string>` from area `id` to area `name`, returned by `getAreaMap()` in `src/lib/api.ts`.

---

## Requirements

### Requirement 1: Authentication and Access Control

**User Story:** As a staff member, I want to sign in with my email and password so that I can access the dashboard; and as a non-staff user, I want a clear message telling me I am not authorized.

#### Acceptance Criteria

1. WHEN the `/staff` route is loaded and no active session exists, THE `Auth_Layer` SHALL display an email input, a password input, and a "Sign in" button.
2. WHEN the user submits the sign-in form, THE `Auth_Layer` SHALL call `signIn(email, password)` from `src/lib/api.ts`.
3. IF `signIn()` returns an error, THEN THE `Auth_Layer` SHALL display an error message below the form without clearing the email field.
4. WHEN `signIn()` succeeds, THE `Auth_Layer` SHALL call `isStaff()` from `src/lib/api.ts` to determine whether the authenticated user is a staff member.
5. IF `isStaff()` returns `false`, THEN THE `Auth_Layer` SHALL display a "You don't have access" message and a "Sign out" button, and SHALL NOT render the dashboard panels.
6. IF `isStaff()` returns `true`, THEN THE `Auth_Layer` SHALL render the dashboard (Alert_Panel, Reports_Table, and Patterns_Section) and a "Sign out" button.
7. WHEN the "Sign out" button is clicked, THE `Auth_Layer` SHALL call `signOut()` and return to the sign-in form.
8. WHEN `Staff_Page` mounts, THE `Auth_Layer` SHALL call `getSession()` to restore any existing session without requiring the user to sign in again.
9. WHILE `Staff_Page` is mounted, THE `Auth_Layer` SHALL subscribe to `onAuthChange()` to react to sign-in and sign-out events that occur in other tabs.
10. THE `Staff_Page` SHALL NOT use `localStorage` for any session or user data; Supabase's own `sessionStorage`-backed session is acceptable.
11. THE `Staff_Page` SHALL NOT import the Supabase client directly; all calls SHALL go through functions in `src/lib/api.ts`.

---

### Requirement 2: Live Alerts Panel

**User Story:** As a staff member, I want to see active hotspot alerts in real time so that I can respond quickly to emerging clusters.

#### Acceptance Criteria

1. WHEN the dashboard renders, THE `Alert_Panel` SHALL call `getAlerts()` to fetch the initial list of open and acknowledged alerts, ordered newest first.
2. WHEN the dashboard renders, THE `Alert_Panel` SHALL call `subscribeToAlerts()` and re-fetch alerts via `getAlerts()` whenever the subscription fires a change event.
3. WHEN `Alert_Panel` unmounts, THE `Alert_Panel` SHALL call the unsubscribe function returned by `subscribeToAlerts()` to clean up the subscription.
4. THE `Alert_Panel` SHALL call `getZipCodeMap()` from `src/lib/api.ts` to resolve ZIP labels for display, and SHALL NOT query `zip_codes` directly from a component.
5. THE `Alert_Panel` SHALL call `getAreaMap()` from `src/lib/api.ts` to resolve neighborhood names for display, and SHALL NOT query `areas` directly from a component.
6. WHEN an alert has a non-null `area_id`, THE `Alert_Panel` SHALL display the neighborhood name resolved from `AreaMap` alongside the ZIP label.
7. THE `Alert_Panel` SHALL display each alert's `report_count` as both a number and a horizontal meter bar; the meter bar width SHALL be proportional to the count relative to the highest count currently displayed.
8. THE `Alert_Panel` SHALL NOT use color as the sole means of conveying alert information; every alert SHALL include a visible text label or count.
9. THE `Alert_Panel` SHALL display how long ago each alert opened, expressed in human-readable relative time (for example, "3 hours ago").
10. WHEN an alert has `status = 'open'`, THE `Alert_Panel` SHALL display an "Acknowledge" button that calls `setAlertStatus(id, 'acknowledged')`.
11. THE `Alert_Panel` SHALL display a "Resolve" button on every non-resolved alert that calls `setAlertStatus(id, 'resolved')`.
12. IF `getAlerts()` returns an empty array, THEN THE `Alert_Panel` SHALL display a "No active alerts" message in place of the alert list.
13. WHEN `setAlertStatus()` is called, THE `Alert_Panel` SHALL re-fetch alerts via `getAlerts()` after the call completes to reflect the updated state immediately.

---

### Requirement 3: Recent Reports Table

**User Story:** As a staff member, I want to see a table of the last 7 days of reports so that I can review recent activity.

#### Acceptance Criteria

1. WHEN the dashboard renders, THE `Reports_Table` SHALL call `getRecentReports()` with a `days` argument of `7` to fetch the data.
2. THE `Reports_Table` SHALL display the following columns for each report: time (reported hour), ZIP, neighborhood (blank if `area_id` is null), substance, naloxone used, 911 called, outcome.
3. THE `Reports_Table` SHALL resolve neighborhood names using `AreaMap` obtained from `getAreaMap()` from `src/lib/api.ts`.
4. THE `Reports_Table` SHALL be usable on a mobile viewport; each row SHALL be readable without horizontal scrolling on a 375 px wide screen.
5. THE `Reports_Table` SHALL display reports with the most recent first.

---

### Requirement 4: Lookup Map API Functions

**User Story:** As a developer, I want dedicated lookup-map functions in `src/lib/api.ts` so that components can resolve ZIP labels and neighborhood names without querying pick-list tables directly.

#### Acceptance Criteria

1. THE `api.ts` module SHALL export a `getZipCodeMap()` function that calls `getZipCodes()` and returns a `Map<string, string>` keyed by ZIP code with the label as the value.
2. THE `api.ts` module SHALL export a `getAreaMap()` function that fetches all active areas and returns a `Map<number, string>` keyed by area `id` with the area `name` as the value.
3. WHEN `getZipCodeMap()` or `getAreaMap()` encounters a Supabase error, THE function SHALL throw that error so the caller can handle it.

---

### Requirement 5: Patterns Module — Time Patterns

**User Story:** As a staff member, I want to see when overdoses cluster by day of week, time of day, and part of the month so that outreach teams can schedule deployments effectively.

#### Acceptance Criteria

1. THE `Patterns_Module` SHALL export a `computeTimePatterns(reports: Report[])` function that accepts a `Report` array and returns day-of-week, time-of-day, and part-of-month counts.
2. WHEN computing time patterns, THE `Patterns_Module` SHALL include only `Time_Eligible_Report` records (i.e., reports whose `occurred` is `within_hour` or `today`), and SHALL exclude any report with `occurred = 'past_week'`.
3. THE `Patterns_Module` SHALL group time patterns by day of week (Monday through Sunday) using the `reported_hour` timestamp.
4. THE `Patterns_Module` SHALL group time patterns by time of day: morning (hour 6–11 inclusive), afternoon (hour 12–17 inclusive), evening (hour 18–23 inclusive), and overnight (hour 0–5 inclusive).
5. THE `Patterns_Module` SHALL group time patterns by part of month: first (day 1–3), mid (day 4–15), and late (day 16–end of month).
6. WHEN any time-pattern group contains fewer than 3 reports, THE `Patterns_Module` SHALL mark that group as a `Hidden_Group` rather than returning its count.

---

### Requirement 6: Patterns Module — Share Patterns

**User Story:** As a staff member, I want to see the share of reports for key response indicators (911 calls, police presence, naloxone source) so that I can understand what is happening on the ground.

#### Acceptance Criteria

1. THE `Patterns_Module` SHALL export a `computeSharePatterns(reports: Report[])` function that accepts a `Report` array and returns grouped counts for each share pattern.
2. THE `Patterns_Module` SHALL compute the following share patterns across all reports (not filtered by `occurred`): `ems_called`, `police_present` (restricted to reports where `ems_called = 'yes'`), `no_911_reason` (restricted to reports where `ems_called = 'no'`), `naloxone_source`, and `naloxone_doses`.
3. WHEN any share-pattern group contains fewer than 3 reports, THE `Patterns_Module` SHALL mark that group as a `Hidden_Group`.

---

### Requirement 7: Patterns Module — County-Wide Only Fields

**User Story:** As a staff member, I want to see age band, recent release, and Good Samaritan awareness data at the county level so that I can understand population-level context without risking re-identification.

#### Acceptance Criteria

1. THE `Patterns_Module` SHALL export a `computeCountyPatterns(reports: Report[])` function that accepts a `Report` array and returns grouped counts for `age_band`, `recent_release`, and `knows_good_samaritan`.
2. THE `Patterns_Module` SHALL compute `age_band` and `recent_release` distributions across all reports without splitting by ZIP, area, or any other geographic field.
3. THE `Patterns_Module` SHALL compute `knows_good_samaritan` as two separate distributions: one for reports where `ems_called = 'yes'` and one for reports where `ems_called` is `'no'` or `'unknown'`.
4. WHEN any county-pattern group contains fewer than 3 reports, THE `Patterns_Module` SHALL mark that group as a `Hidden_Group`.
5. THE output of `computeCountyPatterns()` SHALL NOT include a `zip` field or an `area_id` field, ensuring county-level aggregation only.

---

### Requirement 8: Patterns Section — Display

**User Story:** As a staff member, I want the patterns section to display aggregated trends clearly so that I can interpret the data at a glance without specialized training.

#### Acceptance Criteria

1. WHEN the dashboard renders, THE `Patterns_Section` SHALL call `getRecentReports(90)` to fetch the last 90 days of reports for pattern analysis.
2. THE `Patterns_Section` SHALL pass the fetched reports to `computeTimePatterns()`, `computeSharePatterns()`, and `computeCountyPatterns()` from `Patterns_Module` and display the results.
3. THE `Patterns_Section` SHALL display each count group as a plain HTML/CSS horizontal bar; THE `Patterns_Section` SHALL NOT use any external charting library.
4. WHEN a group is a `Hidden_Group`, THE `Patterns_Section` SHALL display the text "Fewer than 3, hidden" in place of a bar and count.
5. THE `Patterns_Section` SHALL NOT use color as the sole means of distinguishing data categories.

---

### Requirement 9: Internationalisation

**User Story:** As a user of the app, I want all visible strings on the staff page to be available in both English and Spanish so that bilingual staff can use their preferred language.

#### Acceptance Criteria

1. THE `Staff_Page`, `Alert_Panel`, `Reports_Table`, and `Patterns_Section` SHALL source every user-visible string from `src/i18n.tsx` using the `useLanguage()` hook.
2. THE `i18n.tsx` module SHALL contain matching English and Spanish entries for every string key added for the staff dashboard; no key SHALL be present in the English set without a corresponding Spanish entry.

---

### Requirement 10: Accessibility and Mobile Usability

**User Story:** As a staff member using a phone in the field, I want the dashboard to work reliably on a small touchscreen with large tap targets so that I can use it one-handed.

#### Acceptance Criteria

1. THE `Staff_Page` SHALL use only components and styles from the existing `src/index.css` design system; it SHALL NOT introduce a new CSS framework.
2. EVERY interactive control in `Staff_Page` (buttons, inputs, links) SHALL have a minimum touch target height of 44 px.
3. THE `Reports_Table` SHALL be readable on a 375 px wide viewport without requiring horizontal scrolling.
4. EVERY interactive control SHALL have a visible focus indicator meeting the existing `:focus-visible` style defined in `src/index.css`.

---

### Requirement 11: Property-Based Tests for Patterns Module

**User Story:** As a developer, I want automated property-based tests for `Patterns_Module` so that privacy guarantees are verified against arbitrary input data.

#### Acceptance Criteria

1. THE project SHALL add `vitest` and `fast-check` as dev dependencies; no other new dependencies SHALL be added for testing.
2. THE `package.json` SHALL include an `npm run test` script that runs the vitest suite.
3. THE test suite SHALL use `fast-check` to generate random `Report` arrays and verify the following properties:
   a. WHEN `computeTimePatterns()`, `computeSharePatterns()`, or `computeCountyPatterns()` processes any input array, THE function SHALL NOT return any visible (non-hidden) group whose count is fewer than 3.
   b. WHEN any of the three pattern functions processes any input array, THE sum of visible counts plus the number of hidden groups (each representing at least 1 and at most 2 reports) SHALL account for the full set of input reports assigned to that grouping dimension.
   c. WHEN `computeCountyPatterns()` processes any input array, THE function SHALL NOT include a `zip` or `area_id` field in any output group object.
   d. WHEN `computeTimePatterns()` processes any input array, THE time-pattern counts SHALL NOT change if reports with `occurred = 'past_week'` are removed from the input before the call.
4. THE test suite SHALL be runnable with `npm run test` and SHALL exit with a non-zero code on failure.

---

### Requirement 12: Build and Lint Compliance

**User Story:** As a developer, I want all existing quality gates to pass after the staff dashboard is built so that the codebase stays in a releasable state.

#### Acceptance Criteria

1. WHEN `npm run build` is executed, THE TypeScript compiler and Vite bundler SHALL complete without errors.
2. WHEN `npm run lint` is executed, THE oxlint linter SHALL report zero errors.
3. WHEN `npm run test` is executed, THE vitest suite SHALL pass all property-based tests.
4. WHEN `npm run test:db` is executed, THE PGlite database test suite SHALL pass all existing tests unchanged.
5. THE `Staff_Page` and all new modules SHALL use union types (not TypeScript `enum`) in compliance with the `erasableSyntaxOnly` compiler option.
