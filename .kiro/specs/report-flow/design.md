# Design Document

## Overview

The report-flow feature extends the existing database schema with seven new
enum columns on `public.reports`, then builds the anonymous multi-step form
at `/report` that collects answers for all columns in one insert.

The feature ships as two deliverables that must land together:

- **Part A — Migration**: `supabase/migrations/20261130000000_report_columns.sql`
  creates five new enum types, adds seven columns to `public.reports` with safe
  defaults, grants `INSERT` on each column to both `anon` and `authenticated`,
  and extends the tests in `scripts/test-db.mjs`.

- **Part B — UI**: `src/pages/Report.tsx` becomes a fully functional, one-
  question-per-screen form. All state lives in React memory. A single
  `submitReport()` call sends the finished `NewReport` object at the end.

No new npm dependencies are added. No third-party scripts, fonts, or CDNs are
loaded.

---

## Architecture

```
┌───────────────────────────────────────────────────────────┐
│  src/pages/Report.tsx                                     │
│                                                           │
│  ┌────────────────┐  step index + draft  ┌─────────────┐ │
│  │  stepSequence  │ ◄──────────────────► │  ReportDraft│ │
│  │  (pure fn)     │                      │  (useState) │ │
│  └────────────────┘                      └─────────────┘ │
│          │                                     │          │
│  renders one of:                        on submit:        │
│  ZipStep / AreaStep / QuestionStep /    submitReport()    │
│  OptionalIntroStep / ThankYouStep       (api.ts)          │
│          │                                     │          │
│  reads from:                            reads from:       │
│  src/lib/api.ts (getZipCodes, getAreas) src/lib/api.ts   │
│  src/i18n.tsx (all visible strings)                       │
└───────────────────────────────────────────────────────────┘
         ▲                        ▲
         │                        │
  Supabase (anon role)     Supabase (anon role)
  zip_codes / areas        reports (insert only)
```

The page component holds two pieces of state:

1. **`draft: ReportDraft`** — accumulates answers as the reporter moves
   through the flow. Starts empty; every answer is written into it immediately.
2. **`stepIndex: number`** — an index into the **step sequence**, a plain
   array of step descriptors computed from the current draft. The sequence
   is recomputed on every render (it is cheap — no I/O, just array operations).

A `stepSequence(draft)` pure function owns all branching logic.
Components never decide what comes next; they just call `advance(answer)`.

---

## Components and Interfaces

### Step sequence model

A **step** is one of these named literals (a union type, not an enum):

```typescript
type StepName =
  | 'zip'
  | 'area'
  | 'occurred'
  | 'substance'
  | 'setting'
  | 'naloxone_used'
  | 'naloxone_doses'
  | 'naloxone_source'
  | 'ems_called'
  | 'police_present'
  | 'no_911_reason'
  | 'outcome'
  | 'reporter'
  | 'optional_intro'
  | 'age_band'
  | 'recent_release'
  | 'knows_good_samaritan'
  | 'thankyou'
```

`stepSequence(draft: ReportDraft): StepName[]` returns the ordered list of
steps the reporter will see, given what they have answered so far. The sequence
is deterministic: same draft in, same list out. The branching rules:

| Condition | Steps added / removed |
|---|---|
| `draft.zip` has no matching areas (or `areas` is empty) | `'area'` is omitted |
| `draft.naloxone_used === 'yes'` | `'naloxone_doses'` and `'naloxone_source'` are included |
| `draft.naloxone_used` is `'no'` or `'unknown'` | `'naloxone_doses'` and `'naloxone_source'` are omitted |
| `draft.ems_called === 'yes'` | `'police_present'` is included, `'no_911_reason'` omitted |
| `draft.ems_called === 'no'` | `'no_911_reason'` is included, `'police_present'` omitted |
| `draft.ems_called === 'unknown'` | both `'police_present'` and `'no_911_reason'` omitted |

The sequence always ends with `'thankyou'`. The `'optional_intro'` step always
precedes `'age_band'`, `'recent_release'`, and `'knows_good_samaritan'`.

#### Progress indicator

Because the step list is dynamic, the progress fraction is computed directly
from the sequence:

```typescript
// stepIndex is the index into the sequence array (not counting 'thankyou').
// 'thankyou' is excluded from the denominator so the bar fills to 100% on
// the last real question.
function progress(sequence: StepName[], stepIndex: number): number {
  const total = sequence.indexOf('thankyou') // number of real steps
  return stepIndex / total // 0 → 1
}
```

The UI renders this as a `<progress>` element plus a text label such as
"Step 3 of 11" (derived from the same values). Both are updated on every
advance.

### `ReportDraft` interface

```typescript
interface ReportDraft {
  zip?: string
  area_id?: number | null
  areas?: Area[]          // loaded from getAreas(); drives 'area' step inclusion
  occurred?: OccurredWindow
  substance?: SubstanceType
  setting?: ReportSetting
  naloxone_used?: YesNoUnknown
  naloxone_doses?: NaloxoneDoses
  naloxone_source?: NaloxoneSource
  ems_called?: YesNoUnknown
  police_present?: YesNoUnknown
  no_911_reason?: No911Reason
  outcome?: ReportOutcome
  reporter?: ReporterType
  age_band?: AgeBand
  recent_release?: RecentRelease
  knows_good_samaritan?: YesNoUnknown
}
```

`ReportDraft` lives in React `useState`. Nothing is written to `localStorage`,
`sessionStorage`, or cookies at any point. `draft.areas` is kept in the draft
(not a separate state variable) so the step sequence function can inspect it
when deciding whether to include the `'area'` step.

#### Converting draft to `NewReport`

Before calling `submitReport()`, the draft is mapped to a `NewReport` object.
Every optional field that was not answered is set to `'unknown'`; `area_id` is
set to `null` if not answered. `reporter` has no `'unknown'` value in the
database enum, so when `draft.reporter` is undefined or unanswered, it maps to
`'prefer_not_to_say'`. This mapping is done in a pure
`draftToReport(draft: ReportDraft): NewReport` function inside `Report.tsx`.

### Step components

Each step is rendered by a small section inside the main `Report` component,
controlled by `stepIndex`. There is no separate file per step — the conditional
rendering lives in one switch-or-if block. This keeps the whole flow in one
file (consistent with the existing page pattern) while keeping each section
short.

**Shared layout per step:**

```
<progress value={pct} max={1} aria-label="...">
  Step {n} of {total}
</progress>
{stepIndex > 0 && <button className="button" onClick={goBack}>← Back</button>}
<h1>{question text}</h1>
<div className="actions">
  {choices.map(choice => (
    <button key={choice.value} className="button" onClick={() => advance(choice.value)}>
      {choice.label}
    </button>
  ))}
</div>
```

The `.actions` grid gives each button full width with the 12 px gap. Each
`.button` already carries `min-height: var(--tap)` (56 px), satisfying the
tap-target requirement without extra CSS.

### ZIP step (step `'zip'`)

A `<form>` with one `<input type="tel" inputMode="numeric" pattern="[0-9]{5}"
maxLength={5}>` (no `.select()` chained, no free text). The ZIP list is loaded
once via `getZipCodes()` in a `useEffect` on mount, stored in a `useRef` so it
does not trigger re-renders. On every keystroke the value is checked against
the in-memory list (no network call). When the entered value is exactly five
digits and matches an active ZIP, the ZIP label is displayed below the input.
The "Next" button is disabled until there is a valid match; a 5-digit non-match
shows an inline error in the current language.

The ZIP input is the only text input in the entire flow.

### Area step (step `'area'`)

Rendered only when `draft.areas` is non-empty. Each area is a `.button`. A
prominently sized `.button-primary` "Skip" button at the top of the
`.actions` grid allows the reporter to skip without selecting. Selecting an
area writes `draft.area_id` and calls `advance()`.

If `getAreas()` returns an empty list, `advance()` is called automatically
(the step sequence will not include `'area'` in the first place, so this case
is handled at the sequence level, not in component logic).

### Question steps (`'occurred'` through `'reporter'`)

Each question is a plain list of `.button` elements. The question text and
choice labels are sourced from `i18n`. Each button's `onClick` calls
`advance(value)` where `value` is the typed union value for that field.

The "Not sure" option is included on every question that maps to `'unknown'`.
The reporter question is an exception: it has no "Not sure" option. Instead it
offers exactly five choices — `witness`, `self`, `outreach`, `other`, and
`prefer_not_to_say` — and no value maps to `'unknown'`.

### Optional intro step (`'optional_intro'`)

A screen with a brief explanation that the following questions are optional.
Two buttons:

- **"Skip and send"** (`.button-primary`) — calls `submitDraft()` immediately,
  setting all remaining optional fields to `'unknown'`.
- **"Answer a few more questions"** (`.button`) — calls `advance()` to proceed
  to `'age_band'`.

### Thank-you step (`'thankyou'`)

Reached after `submitReport()` resolves. Displays:

1. Confirmation message.
2. RAEP naloxone link (static i18n string with an `<a>` tag).
3. Good Samaritan card (see below).
4. "Done" button that resets the draft to `{}` and navigates to `/`.

The "Done" button explicitly sets `setDraft({})` before navigating so no
answer data remains in React state.

### Good Samaritan card

The card content is four i18n strings rendered in sequence:

| Key | Content |
|---|---|
| `gsCatTitle` | Heading: "Texas Good Samaritan Law" |
| `gsCatBody` | 2–3 plain-language sentences about the Jessica Sosa Act |
| `gsCatDisclaimer` | "This is not legal advice." |
| `gsCatLink` | Label for the statutes link (the `href` is a constant in the component) |

The official Texas statutes link target is:
`https://statutes.capitol.texas.gov/Docs/HS/htm/HS.481.htm#481.115`
(Section 481.1151, Texas Health and Safety Code — the Good Samaritan
provision).

The card body says that the Jessica Sosa Act may protect the **first caller**
and the **person who overdosed** from certain drug possession charges, but
only under specific conditions, and it does not cover all offenses. It is not
a guarantee. The disclaimer is on a separate line in `.note` style.

---

## Data Models

### New enum types (Part A migration)

```sql
create type public.naloxone_doses  as enum ('one', 'two', 'three_plus', 'unknown');
create type public.naloxone_source as enum (
  'raep', 'pharmacy', 'vending_box', 'friend_family',
  'other', 'not_applicable', 'unknown'
);
create type public.no_911_reason   as enum (
  'fear_of_police', 'handled_it', 'no_phone',
  'other', 'not_applicable', 'unknown'
);
create type public.recent_release  as enum (
  'jail_prison', 'detox', 'treatment', 'none', 'unknown'
);
create type public.age_band        as enum (
  'under_18', '18_24', '25_34', '35_54', '55_plus', 'unknown'
);
-- yes_no_unknown already exists; police_present and knows_good_samaritan
-- reuse it.
-- reporter_type already exists; add the new value via ALTER.
alter type public.reporter_type add value 'prefer_not_to_say';
```

### ALTER TABLE additions

```sql
alter table public.reports
  add column naloxone_doses      public.naloxone_doses  not null default 'unknown',
  add column naloxone_source     public.naloxone_source not null default 'unknown',
  add column police_present      public.yes_no_unknown  not null default 'unknown',
  add column no_911_reason       public.no_911_reason   not null default 'unknown',
  add column recent_release      public.recent_release  not null default 'unknown',
  add column age_band            public.age_band        not null default 'unknown',
  add column knows_good_samaritan public.yes_no_unknown not null default 'unknown';
```

### GRANT additions

```sql
grant insert (naloxone_doses, naloxone_source, police_present,
              no_911_reason, recent_release, age_band, knows_good_samaritan)
  on public.reports to anon, authenticated;
```

The existing column-level grant in `init.sql` is not changed. The new grant
is additive.

### TypeScript additions (`src/lib/types.ts`)

```typescript
export type NaloxoneDoses  = 'one' | 'two' | 'three_plus' | 'unknown';
export type NaloxoneSource =
  | 'raep' | 'pharmacy' | 'vending_box' | 'friend_family'
  | 'other' | 'not_applicable' | 'unknown';
export type No911Reason    =
  | 'fear_of_police' | 'handled_it' | 'no_phone'
  | 'other' | 'not_applicable' | 'unknown';
export type RecentRelease  = 'jail_prison' | 'detox' | 'treatment' | 'none' | 'unknown';
export type AgeBand        = 'under_18' | '18_24' | '25_34' | '35_54' | '55_plus' | 'unknown';
export type ReporterType   = 'witness' | 'self' | 'outreach' | 'other' | 'prefer_not_to_say';
```

`NewReport` gains seven optional fields:

```typescript
naloxone_doses?:       NaloxoneDoses
naloxone_source?:      NaloxoneSource
police_present?:       YesNoUnknown
no_911_reason?:        No911Reason
recent_release?:       RecentRelease
age_band?:             AgeBand
knows_good_samaritan?: YesNoUnknown
```

`Report` gains the same seven fields as required (non-optional).

### New i18n keys

All keys go into both the `en` and `es` objects in `src/i18n.tsx`. The
table below lists the English value as the reference; Spanish translations
must be provided at the same reading level.

**Progress / navigation**

| Key | English |
|---|---|
| `reportBack` | `'Back'` |
| `reportStep` | `'Step {n} of {total}'` — rendered as a template, not literally; the component substitutes values |
| `reportStepProgress` | `'Step {n} of {total}'` (aria-label for the progress bar) |
| `reportSkipSend` | `'Skip and send'` |
| `reportOptionalMore` | `'Answer a few more questions'` |

**ZIP step**

| Key | English |
|---|---|
| `reportZipQuestion` | `'What ZIP code did this happen in?'` |
| `reportZipPlaceholder` | `'5-digit ZIP'` |
| `reportZipNext` | `'Next'` |
| `reportZipError` | `'That ZIP code is not in our service area.'` |

**Area step**

| Key | English |
|---|---|
| `reportAreaQuestion` | `'Which neighborhood?'` |
| `reportAreaSkip` | `'Skip — not sure'` |

**Occurred step**

| Key | English |
|---|---|
| `reportOccurredQuestion` | `'When did this happen?'` |
| `reportOccurredWithinHour` | `'Within the last hour'` |
| `reportOccurredToday` | `'Earlier today'` |
| `reportOccurredPastWeek` | `'In the past week'` |

**Substance step**

| Key | English |
|---|---|
| `reportSubstanceQuestion` | `'What substance was involved?'` |
| `reportSubstanceOpioid` | `'Opioid (heroin, fentanyl, pills)'` |
| `reportSubstanceStimulant` | `'Stimulant (meth, cocaine)'` |
| `reportSubstanceMixed` | `'More than one'` |
| `reportSubstanceOther` | `'Other'` |
| `reportSubstanceUnknown` | `'Not sure'` |

**Setting step**

| Key | English |
|---|---|
| `reportSettingQuestion` | `'Where did it happen?'` |
| `reportSettingHome` | `'Home'` |
| `reportSettingOutdoors` | `'Outdoors'` |
| `reportSettingVehicle` | `'In a vehicle'` |
| `reportSettingShelter` | `'Shelter or encampment'` |
| `reportSettingBusiness` | `'Business or public building'` |
| `reportSettingOther` | `'Other'` |
| `reportSettingUnknown` | `'Not sure'` |

**Naloxone used step**

| Key | English |
|---|---|
| `reportNaloxoneUsedQuestion` | `'Was naloxone (Narcan) given?'` |
| `reportYes` | `'Yes'` |
| `reportNo` | `'No'` |
| `reportNotSure` | `'Not sure'` |

(`reportYes`, `reportNo`, `reportNotSure` are shared across multiple steps.)

**Naloxone doses step**

| Key | English |
|---|---|
| `reportNaloxoneDosesQuestion` | `'How many doses were given?'` |
| `reportNaloxoneDosesOne` | `'One'` |
| `reportNaloxoneDosesTwo` | `'Two'` |
| `reportNaloxoneDosesThreePlus` | `'Three or more'` |
| `reportNaloxoneDosesUnknown` | `'Not sure'` |

**Naloxone source step**

| Key | English |
|---|---|
| `reportNaloxoneSourceQuestion` | `'Where did the naloxone come from?'` |
| `reportNaloxoneSourceRaep` | `'Recovery Alliance El Paso (RAEP)'` |
| `reportNaloxoneSourcePharmacy` | `'Pharmacy'` |
| `reportNaloxoneSourceVendingBox` | `'Vending machine or box'` |
| `reportNaloxoneSourceFriendFamily` | `'Friend or family'` |
| `reportNaloxoneSourceOther` | `'Other'` |
| `reportNaloxoneSourceNa` | `'Not applicable'` |
| `reportNaloxoneSourceUnknown` | `'Not sure'` |

**EMS called step**

| Key | English |
|---|---|
| `reportEmsQuestion` | `'Was 911 called?'` |

**Police present step**

| Key | English |
|---|---|
| `reportPolicePresentQuestion` | `'Did police show up?'` |

**No-911 reason step**

| Key | English |
|---|---|
| `reportNo911Question` | `'Why was 911 not called?'` |
| `reportNo911FearPolice` | `'Fear of police'` |
| `reportNo911HandledIt` | `'We handled it ourselves'` |
| `reportNo911NoPhone` | `'No phone available'` |
| `reportNo911Other` | `'Other reason'` |
| `reportNo911Na` | `'Not applicable'` |
| `reportNo911Unknown` | `'Not sure'` |

**Outcome step**

| Key | English |
|---|---|
| `reportOutcomeQuestion` | `'What happened to the person who overdosed?'` |
| `reportOutcomeSurvived` | `'They survived'` |
| `reportOutcomeDied` | `'They died'` |
| `reportOutcomeUnknown` | `'Not sure'` |

**Reporter step**

| Key | English |
|---|---|
| `reportReporterQuestion` | `'How are you connected to this?'` |
| `reportReporterWitness` | `'I witnessed it'` |
| `reportReporterSelf` | `'It happened to me'` |
| `reportReporterOutreach` | `'I am an outreach worker'` |
| `reportReporterOther` | `'Other'` |
| `reportReporterPreferNotToSay` | `'Prefer not to say'` |

**Optional intro**

| Key | English |
|---|---|
| `reportOptionalTitle` | `'A few more questions'` |
| `reportOptionalBody` | `'These are optional. Tap "Skip and send" to send your report now.'` |

**Age band step**

| Key | English |
|---|---|
| `reportAgeBandQuestion` | `'About how old was the person who overdosed?'` |
| `reportAgeBandNote` | `'Best guess is fine.'` |
| `reportAgeBandUnder18` | `'Under 18'` |
| `reportAgeBandYouth` | `'18 – 24'` |
| `reportAgeBandYoungAdult` | `'25 – 34'` |
| `reportAgeBandAdult` | `'35 – 54'` |
| `reportAgeBand55Plus` | `'55 or older'` |
| `reportAgeBandUnknown` | `'Not sure'` |

**Recent release step**

| Key | English |
|---|---|
| `reportRecentReleaseQuestion` | `'In the last 2 weeks, was the person recently out of jail, detox, or treatment?'` |
| `reportRecentReleaseJailPrison` | `'Out of jail or prison'` |
| `reportRecentReleaseDetox` | `'Out of detox'` |
| `reportRecentReleaseTreatment` | `'Out of treatment'` |
| `reportRecentReleaseNone` | `'None of these'` |
| `reportRecentReleaseUnknown` | `'Not sure'` |

**Good Samaritan step**

| Key | English |
|---|---|
| `reportGsQuestion` | `'Before today, did you know Texas law gives some protection to people who call 911 for an overdose?'` |

**Submission**

| Key | English |
|---|---|
| `reportSending` | `'Sending…'` |
| `reportError` | `'Something went wrong. Please try again.'` |
| `reportRetry` | `'Try again'` |

**Thank-you screen**

| Key | English |
|---|---|
| `reportThanksTitle` | `'Thank you for reporting.'` |
| `reportThanksBody` | `'Your report helps outreach teams bring naloxone and support to where it is needed most.'` |
| `reportThanksNaloxoneTitle` | `'Get free naloxone'` |
| `reportThanksNaloxoneBody` | `'Recovery Alliance El Paso (RAEP) offers free naloxone kits.'` |
| `reportThanksNaloxoneLink` | `'Visit RAEP'` |
| `gsCatTitle` | `'Texas Good Samaritan Law'` |
| `gsCatBody` | `'The Jessica Sosa Act may protect the first person who calls 911 — and the person who overdosed — from some drug possession charges. It applies only under specific conditions and does not cover all offenses. It is not a guarantee.'` |
| `gsCatDisclaimer` | `'This is not legal advice.'` |
| `gsCatLinkLabel` | `'Read the Texas law'` |
| `reportDone` | `'Done'` |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all
valid executions of a system — essentially, a formal statement about what the
system should do. Properties serve as the bridge between human-readable
specifications and machine-verifiable correctness guarantees.*

This feature is primarily UI rendering, database configuration, and a small
amount of pure logic. Property-based testing applies to the pure logic layer:
the step sequence function and the draft-to-report mapping. The database and
UI layers are covered by integration/smoke tests.

### Property 1: Naloxone branch inclusion

*For any* `ReportDraft` where `naloxone_used === 'yes'`, the step sequence
returned by `stepSequence(draft)` SHALL include both `'naloxone_doses'` and
`'naloxone_source'` in that order, immediately following `'naloxone_used'`.

**Validates: Requirements 7.2**

### Property 2: Naloxone branch exclusion

*For any* `ReportDraft` where `naloxone_used` is `'no'` or `'unknown'`, the
step sequence SHALL contain neither `'naloxone_doses'` nor `'naloxone_source'`.

**Validates: Requirements 7.3**

### Property 3: 911 yes branch

*For any* `ReportDraft` where `ems_called === 'yes'`, the step sequence SHALL
include `'police_present'` and SHALL NOT include `'no_911_reason'`.

**Validates: Requirements 7.5**

### Property 4: 911 no branch

*For any* `ReportDraft` where `ems_called === 'no'`, the step sequence SHALL
include `'no_911_reason'` and SHALL NOT include `'police_present'`.

**Validates: Requirements 7.6**

### Property 5: 911 unknown branch skips both

*For any* `ReportDraft` where `ems_called === 'unknown'`, the step sequence
SHALL contain neither `'police_present'` nor `'no_911_reason'`.

**Validates: Requirements 7.7**

### Property 6: Area step omitted on empty area list

*For any* `ReportDraft` where `draft.areas` is an empty array, the step
sequence SHALL NOT include `'step'` for `'area'`.

**Validates: Requirements 6.4**

### Property 7: Back navigation restores answer

*For any* valid step sequence and any answer recorded at step `n`, navigating
forward past step `n` and then pressing Back SHALL result in the draft
containing the same answer for step `n` that was recorded before advancing.

**Validates: Requirements 4.4**

### Property 8: Draft-to-report never produces undefined fields

*For any* `ReportDraft` (including one with no optional fields set), calling
`draftToReport(draft)` SHALL return a `NewReport` object in which every field
that has a database default is either explicitly set to a typed value or
omitted entirely (never `undefined`), `area_id` is `null` (never `undefined`)
when not set, and the `reporter` field defaults to `'prefer_not_to_say'`
(never `'witness'`) when not set in the draft.

**Validates: Requirements 9.2**

### Property 9: Progress fraction is bounded and monotone

*For any* step sequence of length `n` and step index `i` in `[0, n-1]`,
`progress(sequence, i)` SHALL return a value in `[0, 1)` and SHALL increase
(or stay the same) as `i` increases.

**Validates: Requirements 4.2**

---

## Error Handling

### ZIP validation

ZIP validation is synchronous against the in-memory list. If `getZipCodes()`
fails on mount, the component shows a generic error state ("Service is
temporarily unavailable. Please try again.") with a Retry button that
re-calls `getZipCodes()`.

### Area loading

`getAreas(zip)` is called after the reporter enters a valid ZIP and advances.
If it fails, the component treats it the same as an empty list (skips the area
step) and logs the error to the console. The reporter is not blocked.

### Submission failure

If `submitReport()` rejects, the component:

1. Clears the loading state.
2. Renders an error message (`reportError` i18n key) in a visible `role="alert"` element.
3. Shows a "Try again" button that re-calls `submitReport()` with the same
   draft without asking the reporter to re-enter anything.

The loading state disables the submit button while in flight to prevent
duplicate inserts.

### Unexpected step state

If `stepIndex` ever goes out of bounds (should not happen in practice),
the component falls back to rendering the ZIP step (step 0) so the reporter
is not stuck on a blank screen.

---

## Testing Strategy

### Unit tests (new file: `src/pages/Report.test.ts`)

These test the pure logic functions extracted from `Report.tsx`:

- `stepSequence(draft)` — all branching rules (covered by properties 1–6).
- `draftToReport(draft)` — field mapping, especially the `reporter` unknown
  case and `area_id` null handling (covered by property 8).
- `progress(sequence, index)` — boundary values and monotonicity (property 9).

### Property-based tests

The project uses no PBT library yet. Because the feature's pure functions are
small (< 50 lines each), the properties are verified with exhaustive
enumeration over the small input space rather than a randomised library. Each
test case covers:

- All three values of `naloxone_used` (properties 1–2).
- All three values of `ems_called` (properties 3–5).
- Empty vs. non-empty `draft.areas` (property 6).
- A representative sample of partial drafts (property 8).
- Step indices 0 through sequence length − 1 (property 9).

This keeps the test file dependency-free while still covering the universal
quantification expressed in the properties.

### Database tests (additions to `scripts/test-db.mjs`)

Grouped under a new `'New report columns'` heading:

1. **Default for each column**: seven `check` calls, each inserting a report
   without the column and asserting the returned value is `'unknown'`.
2. **anon read-block still holds**: re-runs the existing read-block assertion
   after the new columns are present.
3. **public_trends() column shape**: asserts `fields.map(f => f.name)` is
   exactly `'zip,week_start,report_count'` — verifies new columns are not
   exposed.
4. **age_band and recent_release not in trends**: explicitly checks that no
   field named `age_band` or `recent_release` appears in the trends result.
5. **Insert with all new columns explicit**: one test inserting a report with
   all seven new fields set to non-default values, confirming the anon role
   has insert permission on each.

### Integration / end-to-end

Manual smoke test before each deploy: open `/report` on a mobile-sized viewport
in both English and Spanish, complete the flow with a known ZIP, and verify the
report appears in the Staff dashboard.

---

*Design document for feature: report-flow. Requirements-first workflow.*
