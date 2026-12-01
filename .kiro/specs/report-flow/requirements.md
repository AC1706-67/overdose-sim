# Requirements Document

## Introduction

The report-flow feature has two parts that must ship together. Part A extends the database schema with seven new columns on `public.reports`, each carrying the additional context outreach teams need: naloxone details, 911 barriers, recency of incarceration or treatment, age band, and awareness of the Texas Good Samaritan law. Part B builds the `/report` page into a fully functional, step-by-step anonymous reporting flow — one question per screen, works one-handed on a phone, all answers are pick lists, and the whole report goes in one insert. After submitting, the reporter sees a thank-you screen with naloxone resources and a plain-language Good Samaritan law card.

## Glossary

- **Migration**: A `.sql` file in `supabase/migrations/` that changes the database schema. Filenames follow `YYYYMMDDHHMMSS_description.sql`. Applied in filename order; never edited after they are applied.
- **Report_Flow**: The multi-step anonymous reporting UI at `/report`.
- **Report_Page**: The React component `src/pages/Report.tsx`.
- **API**: The module `src/lib/api.ts`. All database calls go here; components never import the Supabase client directly.
- **Types**: The module `src/lib/types.ts`. Mirrors database enums and tables; changed whenever the schema changes.
- **i18n**: The module `src/i18n.tsx`. Every string the public sees is defined here in both English and Spanish.
- **anon**: The Supabase `anon` role. Used by unauthenticated visitors filing reports.
- **NewReport**: The TypeScript interface in `Types` representing the columns the `anon` role may insert.
- **submitReport**: The API function that inserts one report row. The public cannot read reports, so `.select()` is never chained onto this call.
- **getZipCodes**: The API function that returns active ZIP codes.
- **getAreas**: The API function that returns active neighborhood areas for a given ZIP.
- **NaloxoneDoses**: New enum type added in the migration: `one | two | three_plus | unknown`.
- **NaloxoneSource**: New enum type added in the migration: `raep | pharmacy | vending_box | friend_family | other | not_applicable | unknown`.
- **No911Reason**: New enum type added in the migration: `fear_of_police | handled_it | no_phone | other | not_applicable | unknown`.
- **RecentRelease**: New enum type added in the migration: `jail_prison | detox | treatment | none | unknown`.
- **AgeBand**: New enum type added in the migration: `under_18 | 18_24 | 25_34 | 35_54 | 55_plus | unknown`.
- **PreferNotToSay**: The value `prefer_not_to_say` added to the existing `reporter_type` enum in the migration. Used when the reporter selects "Prefer not to say" or leaves the reporter question unanswered.
- **Good_Samaritan_Card**: The plain-language explanation of the Texas Good Samaritan law (Jessica Sosa Act) shown on the thank-you screen.
- **RAEP**: Recovery Alliance El Paso, the local naloxone distribution partner.

---

## Requirements

### Requirement 1: Database Migration — New Report Columns

**User Story:** As an outreach team member, I want reports to capture naloxone details, 911 barriers, age band, recent release, and Good Samaritan awareness, so that I can direct resources to where they are needed most.

#### Acceptance Criteria

1. THE Migration SHALL add a `naloxone_doses` column of type `NaloxoneDoses` to `public.reports` with a default value of `unknown`.
2. THE Migration SHALL add a `naloxone_source` column of type `NaloxoneSource` to `public.reports` with a default value of `unknown`.
3. THE Migration SHALL add a `police_present` column of type `yes_no_unknown` to `public.reports` with a default value of `unknown`.
4. THE Migration SHALL add a `no_911_reason` column of type `No911Reason` to `public.reports` with a default value of `unknown`.
5. THE Migration SHALL add a `recent_release` column of type `RecentRelease` to `public.reports` with a default value of `unknown`.
6. THE Migration SHALL add a `age_band` column of type `AgeBand` to `public.reports` with a default value of `unknown`.
7. THE Migration SHALL add a `knows_good_samaritan` column of type `yes_no_unknown` to `public.reports` with a default value of `unknown`.
8. THE Migration SHALL add no free-text columns (no `text`, `varchar`, `json`, or `jsonb` columns other than `zip`).
9. THE Migration SHALL grant `INSERT` permission on each new column explicitly to both `anon` and `authenticated` roles.
10. THE Migration SHALL be a new file named `20261130000000_report_columns.sql` and SHALL NOT modify `20261113000000_init.sql`.
10a. THE Migration SHALL extend the existing `reporter_type` enum by executing `ALTER TYPE public.reporter_type ADD VALUE 'prefer_not_to_say'` and SHALL NOT redefine or drop that enum.
11. WHEN `npm run test:db` is executed, THE Migration SHALL pass all existing privacy tests without modification.

### Requirement 2: Type and API Synchronization

**User Story:** As a developer, I want `src/lib/types.ts` to mirror the updated database schema, so that TypeScript catches mismatches at compile time.

#### Acceptance Criteria

1. THE Types module SHALL define `NaloxoneDoses` as a union type `'one' | 'two' | 'three_plus' | 'unknown'`.
2. THE Types module SHALL define `NaloxoneSource` as a union type `'raep' | 'pharmacy' | 'vending_box' | 'friend_family' | 'other' | 'not_applicable' | 'unknown'`.
3. THE Types module SHALL define `No911Reason` as a union type `'fear_of_police' | 'handled_it' | 'no_phone' | 'other' | 'not_applicable' | 'unknown'`.
4. THE Types module SHALL define `RecentRelease` as a union type `'jail_prison' | 'detox' | 'treatment' | 'none' | 'unknown'`.
5. THE Types module SHALL define `AgeBand` as a union type `'under_18' | '18_24' | '25_34' | '35_54' | '55_plus' | 'unknown'`.
6. THE Types module SHALL update `ReporterType` to `'witness' | 'self' | 'outreach' | 'other' | 'prefer_not_to_say'`, adding `'prefer_not_to_say'` and removing the implicit reliance on `'witness'` as an unknown fallback.
7. THE Types module SHALL add all seven new fields as optional properties on the `NewReport` interface, each typed with the corresponding union type.
8. THE Types module SHALL add all seven new fields as required properties on the `Report` interface (the staff read type), each typed with the corresponding union type.
9. THE Types module SHALL use union types for every new type and SHALL NOT use TypeScript `enum` declarations.
10. WHEN `npm run build` is executed, THE Types module SHALL produce zero TypeScript errors.

### Requirement 3: Database Tests for New Columns

**User Story:** As a developer, I want automated tests to verify the migration preserves all privacy rules, so that regressions are caught before deployment.

#### Acceptance Criteria

1. THE Test_Suite SHALL verify that each of the seven new columns accepts an insert without supplying a value, confirming the default is active.
2. THE Test_Suite SHALL verify that the `anon` role cannot read reports after the migration (the existing read-block test must still pass).
3. THE Test_Suite SHALL verify that `public_trends()` returns only the columns `zip`, `week_start`, and `report_count` after the migration.
4. THE Test_Suite SHALL verify that `public_trends()` does not expose `age_band` or `recent_release` values in its output.
5. WHEN `npm run test:db` is executed, THE Test_Suite SHALL exit with code 0.

### Requirement 4: Step-by-Step Report Flow Structure

**User Story:** As a community member reporting an overdose on a phone, I want a step-by-step form with one question per screen, so that I can complete the report quickly under stress.

#### Acceptance Criteria

1. THE Report_Page SHALL display exactly one question at a time, each on its own screen.
2. THE Report_Page SHALL show a progress indicator on every step screen that communicates how far along the reporter is.
3. THE Report_Page SHALL show a Back button on every step screen after the first, allowing the reporter to return to the previous step.
4. WHEN the Back button is activated, THE Report_Page SHALL restore the answer the reporter previously gave for that step.
5. THE Report_Page SHALL present all answers as buttons or toggles with no free-text inputs of any kind.
6. THE Report_Page SHALL set all answer state in React component memory and SHALL NOT write any data to `localStorage`, `sessionStorage`, or cookies.
7. THE Report_Page SHALL request no location, camera, microphone, or notification permission from the browser.

### Requirement 5: ZIP Code Entry (Step 1)

**User Story:** As a reporter, I want to enter a ZIP code so that my report is associated with the right area.

#### Acceptance Criteria

1. THE Report_Page SHALL present a numeric input accepting exactly five digits as the only text-entry field in the entire flow.
2. WHEN the reporter enters a five-digit value, THE Report_Page SHALL call `getZipCodes()` and check the entered value against the returned list.
3. WHEN the entered ZIP matches an active ZIP code, THE Report_Page SHALL display the ZIP label beneath the input before the reporter advances.
4. IF the entered ZIP does not match any active ZIP code, THEN THE Report_Page SHALL display an inline error message in the reporter's current language and SHALL NOT advance to the next step.
5. THE Report_Page SHALL load the ZIP code list once on mount and SHALL NOT make a network request on every keystroke.

### Requirement 6: Neighborhood Selection (Step 2)

**User Story:** As a reporter, I want to optionally pick a neighborhood, so that outreach teams can pinpoint the area without me having to type anything.

#### Acceptance Criteria

1. WHEN the reporter advances past ZIP entry, THE Report_Page SHALL call `getAreas(zip)` and display each returned area as a button.
2. THE Report_Page SHALL display a clearly labeled "Skip" button that advances to the next step without selecting a neighborhood.
3. WHEN the reporter selects a neighborhood button, THE Report_Page SHALL record the area's `id` and advance to the next step.
4. IF `getAreas(zip)` returns an empty list, THEN THE Report_Page SHALL skip Step 2 automatically and advance to Step 3.

### Requirement 7: Core Questions (Steps 3–13)

**User Story:** As a reporter, I want to answer the core questions about the overdose with simple taps, so that I can file a complete report without typing.

#### Acceptance Criteria

1. THE Report_Page SHALL present the following questions in order, each on its own screen: when it happened (`occurred`), substance, setting, naloxone used.
2. WHEN the reporter answers "yes" to naloxone used, THE Report_Page SHALL show a follow-up screen for number of doses (`naloxone_doses`), then another for naloxone source (`naloxone_source`).
3. WHEN the reporter answers "no" or "not sure" to naloxone used, THE Report_Page SHALL skip the naloxone detail screens and proceed to the 911 question.
4. THE Report_Page SHALL present the 911 called question (`ems_called`) after the naloxone screens.
5. WHEN the reporter answers "yes" to 911 called, THE Report_Page SHALL show a follow-up screen for whether police showed up (`police_present`).
6. WHEN the reporter answers "no" to 911 called, THE Report_Page SHALL show a follow-up screen for the reason 911 was not called (`no_911_reason`).
7. WHEN the reporter answers "not sure" to 911 called, THE Report_Page SHALL skip both follow-up screens.
8. THE Report_Page SHALL present outcome and reporter type questions after the 911 follow-up screens.
9. THE Report_Page SHALL include a "Not sure" option on every core question that maps to the `unknown` value for that field, with the exception of the reporter question.
10. THE Report_Page SHALL present all answer choices as buttons with a minimum tap target height of 56 CSS pixels.
10a. THE Report_Page SHALL present exactly five choices on the reporter question: "I witnessed it" (`witness`), "It happened to me" (`self`), "I am an outreach worker" (`outreach`), "Other" (`other`), and "Prefer not to say" (`prefer_not_to_say`). There SHALL be no "Not sure" option on this question.

### Requirement 8: Optional Questions (Step 4 — Optional Section)

**User Story:** As a reporter, I want to answer optional questions only if I have time, so that the report submits even when I am in a hurry.

#### Acceptance Criteria

1. THE Report_Page SHALL present the optional section as a distinct screen with a prominent "Skip and send" button that submits the report immediately with all optional fields set to `unknown`.
2. THE Report_Page SHALL present the optional questions in this order: age band of the person who overdosed, recently out of jail, detox, or treatment in the last two weeks (`recent_release`), awareness of the Texas Good Samaritan law (`knows_good_samaritan`).
3. THE Report_Page SHALL frame the age band question as a best-guess estimate and SHALL offer these choices: under 18, 18–24, 25–34, 35–54, 55 or older, and Not sure.
4. THE Report_Page SHALL frame the recent release question as "In the last 2 weeks, was the person recently out of jail, detox, or treatment?" with choices for each `RecentRelease` value and Not sure.
5. THE Report_Page SHALL frame the Good Samaritan question as "Before today, did you know Texas law gives some protection to people who call 911 for an overdose?" with Yes, No, and Not sure options.
6. THE Report_Page SHALL include a "Not sure" or equivalent option on every optional question, mapping to `unknown`.

### Requirement 9: Report Submission

**User Story:** As a reporter, I want to submit one report with all my answers, so that my information reaches outreach teams immediately.

#### Acceptance Criteria

1. WHEN the reporter completes or skips the optional section, THE Report_Page SHALL call `submitReport()` exactly once with a `NewReport` object containing all answers collected across every step.
2. THE Report_Page SHALL pass all unanswered fields as `unknown` or `null` (for `area_id`) in the `NewReport` object, except for the `reporter` field, which SHALL default to `'prefer_not_to_say'` when unanswered.
3. THE Report_Page SHALL NOT chain `.select()` onto the `submitReport()` call.
4. THE Report_Page SHALL NOT make any other database call during submission except `submitReport()`.
5. WHEN `submitReport()` resolves successfully, THE Report_Page SHALL navigate to the thank-you screen.
6. IF `submitReport()` rejects, THEN THE Report_Page SHALL display a friendly error message in the reporter's current language with a "Try again" button that retries the same insert.
7. WHILE the submission is in progress, THE Report_Page SHALL display a loading state and SHALL disable the submit button to prevent duplicate inserts.

### Requirement 10: Thank-You Screen

**User Story:** As a reporter who just submitted, I want to see useful information about naloxone and the Good Samaritan law, so that I leave the app better informed.

#### Acceptance Criteria

1. WHEN the reporter reaches the thank-you screen, THE Report_Page SHALL display a confirmation message thanking them for the report.
2. THE Report_Page SHALL display the name and a link to Recovery Alliance El Paso (RAEP) as a source of free naloxone.
3. THE Report_Page SHALL display a Good_Samaritan_Card that explains in plain language that the Jessica Sosa Act may protect the first person who calls 911 and the person who overdosed from some drug possession charges, but that it has limits and exceptions and is not a guarantee.
4. THE Report_Page SHALL display a disclaimer on the Good_Samaritan_Card stating this is not legal advice.
5. THE Report_Page SHALL include a link to the official Texas statutes page for the Good Samaritan law.
6. THE Report_Page SHALL display a "Done" button that navigates the reporter to the home page.
7. WHEN the "Done" button is activated, THE Report_Page SHALL clear all report answers from React state so no data remains in memory.
8. THE Report_Page SHALL display the thank-you screen content at a reading level of approximately Grade 6 or below.

### Requirement 11: Internationalisation

**User Story:** As a reporter who prefers Spanish, I want every screen to be fully in Spanish when the app language is set to Spanish, so that I can use the app comfortably.

#### Acceptance Criteria

1. THE i18n module SHALL define English and Spanish strings for every new label, question, answer choice, error message, and informational text added by Report_Flow.
2. THE i18n module SHALL keep English and Spanish string maps structurally identical: every key present in English SHALL have a corresponding key in Spanish.
3. THE Report_Page SHALL use only strings sourced from the i18n module and SHALL NOT contain hard-coded English text.
4. WHEN the app language is Spanish, THE Report_Page SHALL display all strings in Spanish with no untranslated English visible.
5. THE i18n strings SHALL use person-first language: "person who overdosed" rather than stigmatizing terms.
6. THE i18n strings SHALL target a reading level of approximately Grade 6 or below in both languages.

### Requirement 12: Accessibility and Mobile Usability

**User Story:** As a reporter using a phone with one hand under stress, I want large tap targets and clear focus indicators, so that I can complete the report without errors.

#### Acceptance Criteria

1. THE Report_Page SHALL give every interactive element a minimum tap target height of 56 CSS pixels.
2. THE Report_Page SHALL display a visible focus ring on all interactive elements matching the existing `:focus-visible` style in `src/index.css`.
3. THE Report_Page SHALL be operable using only a keyboard for accessibility compliance.
4. THE Report_Page SHALL use only styles defined in `src/index.css` and inline style attributes and SHALL NOT introduce new CSS frameworks or libraries.
5. THE Report_Page SHALL load no third-party scripts, fonts, analytics, or session-replay tools.

### Requirement 13: Build and Lint Compliance

**User Story:** As a developer merging this feature, I want the build and linter to pass cleanly, so that no regressions are introduced.

#### Acceptance Criteria

1. WHEN `npm run build` is executed, THE Report_Page and all modified modules SHALL produce zero TypeScript compile errors and zero Vite build errors.
2. WHEN `npm run lint` is executed, THE Report_Page and all modified modules SHALL produce zero oxlint errors.
3. THE Report_Page SHALL use union types for all new type definitions and SHALL NOT use TypeScript `enum` declarations.
4. THE Report_Page SHALL import the Supabase client indirectly through `src/lib/api.ts` only and SHALL NOT import from `src/lib/supabase.ts` directly.
