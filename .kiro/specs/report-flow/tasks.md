# Implementation Plan: report-flow

## Overview

Implement the report-flow feature in two sequential parts. Part A lays the
database and code foundation: migration, type updates, database tests, and
i18n strings. Part B builds the multi-step UI in `Report.tsx` on top of that
foundation. No new npm dependencies are introduced.

---

## Tasks

- [ ] 1. Create the database migration file
  - Create `supabase/migrations/20261130000000_report_columns.sql` as a new
    file (do NOT edit `20261113000000_init.sql`).
  - Define five new enum types: `naloxone_doses`, `naloxone_source`,
    `no_911_reason`, `recent_release`, `age_band` — using the exact values
    from the design's "New enum types" section.
  - Extend the existing `reporter_type` enum with
    `ALTER TYPE public.reporter_type ADD VALUE 'prefer_not_to_say'`; do not
    redefine or drop that enum.
  - Add the seven new columns to `public.reports` with `NOT NULL` and
    `DEFAULT 'unknown'`: `naloxone_doses`, `naloxone_source`,
    `police_present` (reuses `yes_no_unknown`), `no_911_reason`,
    `recent_release`, `age_band`, `knows_good_samaritan` (reuses
    `yes_no_unknown`).
  - Add an explicit `GRANT INSERT` on all seven new columns to both `anon`
    and `authenticated` roles (additive — the existing init grant is
    unchanged).
  - No `text`, `varchar`, `json`, or `jsonb` columns may be added (the only
    existing text column is `zip`).
  - _Requirements: 1.1–1.11_

- [ ] 2. Update types and API layer
  - [ ] 2.1 Add new union types and update interfaces in `src/lib/types.ts`
    - Add `NaloxoneDoses`, `NaloxoneSource`, `No911Reason`, `RecentRelease`,
      `AgeBand` as union types matching the migration's enum values exactly.
    - Update `ReporterType` to add `'prefer_not_to_say'` (the existing four
      values remain; this replaces the implicit unknown fallback).
    - Add all seven new fields as **optional** properties on `NewReport`.
    - Add all seven new fields as **required** properties on `Report`.
    - Use union types only — no TypeScript `enum` declarations anywhere.
    - _Requirements: 2.1–2.9_

  - [ ]* 2.2 Verify TypeScript compilation passes
    - Run `npm run build` and confirm zero TypeScript errors from
      `src/lib/types.ts` or `src/lib/api.ts`.
    - _Requirements: 2.10, 13.1_

- [ ] 3. Add database tests for the new columns
  - Extend `scripts/test-db.mjs` with a new `'New report columns'` section
    placed after the existing "Public trends" section.
  - Add a `check` for each of the seven new columns: insert a report without
    supplying that column and assert the stored value equals `'unknown'`
    (confirms the default is active and the column was created).
  - Add a `check` that the `anon` role still cannot read reports after the
    migration (re-runs the existing read-block assertion with the new schema).
  - Add a `check` that `public_trends()` returns exactly the columns
    `zip,week_start,report_count` (no new columns leaked).
  - Add a `check` that no field named `age_band` or `recent_release` appears
    in the `public_trends()` result set.
  - Add a `check` that the `anon` role can insert a report with all seven
    new fields set to explicit non-default values (confirms the grant).
  - _Requirements: 3.1–3.5_

- [ ] 4. Checkpoint — run database tests
  - Run `npm run test:db` and confirm it exits with code 0. All existing
    tests must still pass. If any test fails, fix the migration or test
    additions before continuing. Ask if anything is unclear.

- [ ] 5. Add i18n strings for the report flow
  - Add all 73+ new keys to both the `en` and `es` objects in
    `src/i18n.tsx`, keeping the two maps structurally identical (every key in
    `en` has a matching key in `es`).
  - Keys to add span: progress/navigation (`reportBack`, `reportStep`,
    `reportStepProgress`, `reportSkipSend`, `reportOptionalMore`), ZIP step,
    area step, occurred, substance, setting, naloxone used/doses/source, EMS,
    police present, no-911 reason, outcome, reporter, optional intro, age band,
    recent release, Good Samaritan question, submission states, and the full
    thank-you screen (including `gsCatTitle`, `gsCatBody`, `gsCatDisclaimer`,
    `gsCatLinkLabel`).
  - Use person-first language ("person who overdosed") throughout; no
    stigmatizing terms.
  - Target approximately Grade 6 reading level in both languages.
  - The `StringKey` type is inferred from the `en` object; adding keys to `en`
    automatically extends it.
  - _Requirements: 11.1–11.6_

- [ ] 6. Build the Report.tsx multi-step flow
  - [ ] 6.1 Define internal types and pure logic functions
    - Define `StepName` as a union type (all 18 values from the design's
      step sequence model) inside `Report.tsx` or a co-located module — no
      separate package.
    - Define `ReportDraft` interface with all fields from the design, including
      the `areas?: Area[]` field used by `stepSequence`.
    - Implement `stepSequence(draft: ReportDraft): StepName[]` — a pure
      function with no side effects that returns the ordered step list
      applying all five branching rules from the design table (naloxone branch,
      both 911 branches, area omission on empty list). The sequence always ends
      with `'thankyou'`.
    - Implement `draftToReport(draft: ReportDraft): NewReport` — maps every
      draft field to the corresponding `NewReport` field; unanswered optional
      fields become `'unknown'`; `area_id` becomes `null` (never `undefined`)
      when not set; `reporter` defaults to `'prefer_not_to_say'` when
      unanswered — never `'witness'`.
    - Implement `progress(sequence: StepName[], stepIndex: number): number` —
      returns `stepIndex / sequence.indexOf('thankyou')`, yielding a value in
      `[0, 1)`.
    - _Requirements: 4.1–4.2, 9.2_

  - [ ]* 6.2 Write unit tests for the pure logic functions
    - Create `src/pages/Report.test.ts` (no test framework dependency needed
      — use exhaustive enumeration as described in the design's Testing
      Strategy section).
    - Test `stepSequence`: verify all five branching rules, including that
      `'area'` is omitted when `draft.areas` is empty, `'naloxone_doses'` and
      `'naloxone_source'` appear only when `naloxone_used === 'yes'`,
      `'police_present'` appears only when `ems_called === 'yes'`,
      `'no_911_reason'` appears only when `ems_called === 'no'`, and both are
      absent when `ems_called === 'unknown'`.
    - Test `draftToReport`: confirm `reporter` defaults to `'prefer_not_to_say'`
      (not `'witness'`) on an empty draft; confirm `area_id` is `null` (not
      `undefined`) on an empty draft; confirm all seven new fields default to
      `'unknown'`.
    - Test `progress`: confirm it returns 0 at step 0, stays below 1 for all
      valid indices, and is non-decreasing.
    - **Property 1:** For all three `naloxone_used` values, assert the
      naloxone branch inclusion/exclusion rules hold.
      - **Validates: Requirements 7.2, 7.3**
    - **Property 2:** For all three `ems_called` values, assert the 911
      branch rules hold.
      - **Validates: Requirements 7.5, 7.6, 7.7**
    - **Property 3:** For empty and non-empty `draft.areas`, assert the area
      step inclusion rule holds.
      - **Validates: Requirements 6.4**
    - **Property 4:** For a representative set of partial drafts,
      `draftToReport` never returns `undefined` for any field.
      - **Validates: Requirements 9.2**
    - **Property 5:** `progress` returns a value in `[0, 1)` for all valid
      step indices and is non-decreasing.
      - **Validates: Requirements 4.2**
    - _Requirements: 4.2, 6.4, 7.2, 7.3, 7.5–7.7, 9.2_

  - [ ] 6.3 Build the ZIP step and page scaffold
    - Replace the placeholder content in `src/pages/Report.tsx` with the
      full component scaffold: `useState` for `draft` (`ReportDraft`) and
      `stepIndex` (number), a `useRef` for the loaded ZIP list (loaded once in
      `useEffect` on mount via `getZipCodes()` — no network call on each
      keystroke), and a top-level switch/if that renders the current step.
    - Implement the ZIP step: a `<form>` containing one
      `<input type="tel" inputMode="numeric" pattern="[0-9]{5}" maxLength={5}>`
      — the only text input in the entire flow. Validate against the in-memory
      list; show the ZIP label when matched; show the `reportZipError` i18n
      error inline (no advance) on a 5-digit non-match; disable Next until
      valid.
    - If `getZipCodes()` fails on mount, show a generic unavailable message
      with a Retry button that re-calls it.
    - All visible strings come from `useLanguage()` — no hard-coded English.
    - Do NOT use `localStorage`, `sessionStorage`, or cookies anywhere.
    - Do NOT request location, camera, microphone, or notification permission.
    - _Requirements: 4.5–4.7, 5.1–5.5, 11.3, 12.5_

  - [ ] 6.4 Implement the area, question, and optional steps
    - Implement the area step: render each area name as a `.button`; a
      `.button-primary` "Skip" button at the top of `.actions` advances
      without selecting; selecting an area writes `draft.area_id` and
      advances. If `getAreas()` fails, treat as empty list (skip the step,
      log to console).
    - Implement shared step layout: `<progress value={pct} max={1}>`,
      a "Back" button on all steps after the first (restores the previous
      answer by resetting `stepIndex` — the draft value is already stored),
      question heading, and `.actions` grid of `.button` elements.
    - Implement the core question steps in order per the design: `occurred`,
      `substance`, `setting`, `naloxone_used`, `naloxone_doses`,
      `naloxone_source`, `ems_called`, `police_present`, `no_911_reason`,
      `outcome`, `reporter`.
    - The reporter step offers exactly five choices (`witness`, `self`,
      `outreach`, `other`, `prefer_not_to_say`) with no "Not sure" option.
    - Every other core question includes a "Not sure" option mapping to
      `'unknown'`.
    - Every answer button has `min-height: var(--tap)` (56 px) via the
      existing `.button` class — no extra CSS.
    - Implement `optional_intro` step: "Skip and send" (`.button-primary`)
      calls `submitDraft()` immediately with all remaining optional fields as
      `'unknown'`; "Answer a few more questions" (`.button`) advances to
      `age_band`.
    - Implement the optional question steps: `age_band`, `recent_release`,
      `knows_good_samaritan` — each with its full choice list from the design.
    - Use only styles from `src/index.css` and inline `style` attributes —
      no new CSS frameworks or libraries.
    - All strings via `useLanguage()`.
    - _Requirements: 4.1–4.5, 6.1–6.4, 7.1–7.10a, 8.1–8.6, 11.3–11.4,
      12.1–12.5_

  - [ ] 6.5 Implement submission and the thank-you screen
    - Implement `submitDraft()`: call `draftToReport(draft)` to build the
      `NewReport` object, then call `submitReport()` exactly once — do NOT
      chain `.select()`. Show the `reportSending` loading state and disable
      the submit button while in-flight to prevent duplicate inserts. On
      success, advance `stepIndex` to the `'thankyou'` step. On failure, clear
      the loading state, render the `reportError` message in a
      `role="alert"` element, and show a "Try again" button that retries the
      same insert without asking the reporter to re-enter anything.
    - Implement the thank-you screen: confirmation heading and body, RAEP
      naloxone link (static `href` to Recovery Alliance El Paso), the Good
      Samaritan card (`gsCatTitle`, `gsCatBody`, `gsCatDisclaimer`,
      `gsCatLinkLabel` — with `href` to
      `https://statutes.capitol.texas.gov/Docs/HS/htm/HS.481.htm#481.115`),
      and a "Done" button that calls `setDraft({})` to clear all report
      answers from React state and then navigates to `/`.
    - All strings via `useLanguage()`.
    - _Requirements: 9.1–9.7, 10.1–10.8_

- [ ] 7. Final checkpoint — full build and test
  - Run `npm run test:db` and confirm exit code 0.
  - Run `npm run build` and confirm zero TypeScript and Vite errors.
  - Run `npm run lint` and confirm zero oxlint errors.
  - If any check fails, fix the issue before marking this task complete.
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP.
- Part A (tasks 1–4) must complete before Part B (tasks 5–7) begins.
- The migration is a **new file** only; `20261113000000_init.sql` is never
  touched.
- `submitReport()` must never have `.select()` chained — the `anon` role
  cannot read reports, so it would fail.
- No `localStorage`, `sessionStorage`, or cookies in `Report.tsx` — answers
  live in React `useState` only and disappear when the tab closes.
- The ZIP input is `type="tel" inputMode="numeric"` to trigger the numeric
  keyboard on mobile without exposing a free-text field.
- `reporter` unanswered defaults to `'prefer_not_to_say'` in `draftToReport`,
  never `'witness'`.
- No new npm dependencies may be introduced.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "3"] },
    { "id": 3, "tasks": ["4"] },
    { "id": 4, "tasks": ["5"] },
    { "id": 5, "tasks": ["6.1"] },
    { "id": 6, "tasks": ["6.2", "6.3"] },
    { "id": 7, "tasks": ["6.4"] },
    { "id": 8, "tasks": ["6.5"] },
    { "id": 9, "tasks": ["7"] }
  ]
}
```
