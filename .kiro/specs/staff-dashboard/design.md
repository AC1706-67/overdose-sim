# Design Document

## Overview

The Staff Dashboard adds a protected section at `/staff` that gives outreach workers a live view of hotspot alerts, a 7-day report history, and a 90-day patterns analysis. The feature has three distinct layers:

1. **Authentication gate** — email/password sign-in via Supabase Auth, with a staff-membership check before the dashboard renders.
2. **Live data panels** — alerts (real-time via Supabase Realtime) and a recent reports table (fetched once on mount).
3. **Patterns analysis** — a pure, side-effect-free module (`src/lib/patterns.ts`) that aggregates a `Report[]` array into privacy-filtered group counts, exercised by property-based tests.

No new dependencies beyond `vitest` and `fast-check` are introduced. All UI uses the existing `src/index.css` design system; no charting library or CSS framework is added.

---

## Architecture

```mermaid
flowchart TD
    subgraph Browser
        SP[Staff.tsx\nRoute /staff]
        AF[Auth_Layer\nstate machine]
        ALP[Alert_Panel]
        RRT[RecentReportsTable]
        PS[PatternsSection]
        PM[src/lib/patterns.ts\npure module]
    end

    subgraph API Layer
        AT[src/lib/api.ts]
    end

    subgraph Supabase
        AUTH[Auth service]
        DB[(Postgres\nreports · alerts\nzip_codes · areas)]
        RT[Realtime\nalerts channel]
    end

    SP --> AF
    AF -- staff === true --> ALP & RRT & PS
    ALP --> AT
    RRT --> AT
    PS --> AT
    PS --> PM
    AT --> AUTH
    AT --> DB
    AT --> RT
    RT -- onChange --> ALP
```

### Auth state machine

`Staff.tsx` tracks a single `authState` discriminated union value. The legal transitions are:

```
'loading'
  │  getSession() result
  ├─ no session ──────────────────────► 'signed_out'
  └─ session ──► 'signed_in_checking'
                   │  isStaff() result
                   ├─ false ──────────► 'not_staff'
                   └─ true  ──────────► 'staff'

'signed_out'
  └─ signIn() success ──► 'signed_in_checking'

'staff' | 'not_staff'
  └─ signOut() ──────────► 'signed_out'
```

`onAuthChange()` can drive transitions from any state when the session changes in another tab.

### Data loading strategy

| Data | When loaded | Refresh trigger |
|------|-------------|-----------------|
| ZIP code map (`Map<string, string>`) | Once on mount (authState → 'staff') | Never |
| Area map (`Map<number, string>`) | Once on mount | Never |
| Alerts (`Alert[]`) | On mount, then on every Realtime event | `subscribeToAlerts()` callback |
| Recent reports — 7-day (`Report[]`) | Once on mount | Never |
| Recent reports — 90-day (`Report[]`) | Once on mount | Never |

The 7-day and 90-day report arrays are fetched with separate `getRecentReports()` calls. The alert subscription triggers only an alert re-fetch, not a report re-fetch, keeping the patterns view stable during a session.

---

## Components and Interfaces

### Staff.tsx component tree

All sub-components are defined at **module scope**, not inside the `Staff` function body. Defining them inside the function body would cause React to treat them as new component types on every render, destroying and re-mounting DOM nodes and losing input focus — the same bug that was fixed in `Report.tsx`.

```
Staff (default export)
├── SignInForm          (module-level function component)
├── AlertCard           (module-level function component)
├── MeterBar            (module-level function component)
├── RecentReportsTable  (module-level function component)
└── PatternsSection     (module-level function component)
```

#### `Staff` (page component)

```typescript
type AuthState =
  | 'loading'
  | 'signed_out'
  | 'signed_in_checking'
  | 'staff'
  | 'not_staff'

// State held in Staff:
// authState: AuthState
// alerts: Alert[]
// alertsError: string | null
// reports7: Report[]
// reports90: Report[]
// zipMap: Map<string, string>
// areaMap: Map<number, string>
// loadError: string | null
```

Lifecycle:
1. On mount: call `getSession()`. If a session exists, call `isStaff()` and set `authState` to `'staff'` or `'not_staff'`. If no session, set `'signed_out'`.
2. Subscribe to `onAuthChange()`. On session change, repeat the `isStaff()` check.
3. When `authState` becomes `'staff'`: load `getZipCodeMap()`, `getAreaMap()`, `getAlerts()`, `getRecentReports(7)`, and `getRecentReports(90)` concurrently via `Promise.all`. Then subscribe to `subscribeToAlerts()`.
4. Store the unsubscribe functions from both subscriptions and call them in the cleanup function.

#### `SignInForm`

Props: `{ onSuccess: () => void }`

Maintains local state for `email`, `password`, `submitting`, and `error`. Calls `signIn(email, password)` on submit; calls `onSuccess()` on success (the parent then calls `isStaff()`). Does not use `localStorage`.

#### `MeterBar`

```typescript
function MeterBar({ count, max }: { count: number; max: number })
```

Renders a plain HTML/CSS horizontal bar. The fill width is `(count / max) * 100`% clamped to `[0, 100]`. When `max === 0`, the width is `0`. The count value is displayed as text to the right of the bar, so color is never the sole communication channel.

```tsx
function MeterBar({ count, max }: { count: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (count / max) * 100) : 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div style={{
        flex: 1, height: '20px', background: 'var(--line)',
        borderRadius: '4px', overflow: 'hidden'
      }}>
        <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)' }} />
      </div>
      <span style={{ minWidth: '2.5rem', textAlign: 'right' }}>{count}</span>
    </div>
  )
}
```

#### `AlertCard`

Props:
```typescript
interface AlertCardProps {
  alert: Alert
  zipMap: Map<string, string>
  areaMap: Map<number, string>
  maxCount: number
  onAcknowledge: (id: number) => void
  onResolve: (id: number) => void
}
```

Displays: ZIP label (from `zipMap`), neighborhood name (from `areaMap` when `area_id` is non-null), `report_count` as a number and as a `MeterBar`, relative age string (from `formatAge(alert.created_at)`), status badge, and action buttons.

Action buttons:
- "Acknowledge" — shown when `status === 'open'`; calls `onAcknowledge(alert.id)`
- "Resolve" — shown when `status !== 'resolved'`; calls `onResolve(alert.id)`

Both buttons meet the 44 px minimum touch target height from the existing `.button` class.

#### `RecentReportsTable`

Props:
```typescript
interface RecentReportsTableProps {
  reports: Report[]
  areaMap: Map<number, string>
}
```

Displays columns: Time (formatted `reported_hour`), ZIP, Neighborhood, Substance, Naloxone used, 911 called, Outcome. Neighborhood is blank when `area_id` is null. The table is wrapped in a horizontally scrollable container with `overflow-x: auto` on mobile, ensuring no content is clipped on a 375 px viewport.

#### `PatternsSection`

Props:
```typescript
interface PatternsSectionProps {
  reports: Report[]
}
```

Calls all ten exported functions from `patterns.ts`, then renders each result set as a labeled group of `MeterBar` or "Fewer than 3, hidden" text rows. The maximum count for `MeterBar` within a group is the highest `count` value among non-hidden items in that group. For `byKnewGoodSamaritan`, the two sub-arrays (`calledYes`, `calledNoOrUnknown`) are displayed as separate sub-sections.

Does not use any external charting library.

### New functions added to `src/lib/api.ts`

```typescript
/** Returns a map from ZIP code to its display label. */
export async function getZipCodeMap(): Promise<Map<string, string>> {
  const zips = await getZipCodes()
  return new Map(zips.map(z => [z.zip, z.label]))
}

/**
 * Returns a map from area id to area name for all active areas.
 * Unlike getAreas(zip), this fetches all areas without a ZIP filter.
 */
export async function getAreaMap(): Promise<Map<number, string>> {
  const { data, error } = await supabase
    .from('areas')
    .select('id, name')
    .eq('active', true)
    .order('name')
  if (error) throw error
  return new Map((data as Array<{ id: number; name: string }>).map(a => [a.id, a.name]))
}
```

### Pure helper: `formatAge`

Defined at module scope in `Staff.tsx`:

```typescript
function formatAge(createdAt: string): string {
  const ms = Date.now() - new Date(createdAt).getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 60) return `${minutes} minutes ago`
  const hours = Math.floor(ms / 3_600_000)
  if (hours < 24) return `${hours} hours ago`
  const days = Math.floor(ms / 86_400_000)
  return `${days} days ago`
}
```

For Spanish, the i18n approach uses template keys (see i18n section).

---

## Data Models

### `src/lib/patterns.ts` — public API

This module has zero imports from React, Supabase, or the API layer. Its only import is the `Report` type from `src/lib/types.ts`.

#### `GroupResult` interface

```typescript
export interface GroupResult {
  label: string   // display label for the bucket (i18n key, resolved by caller)
  count: number   // total reports in this bucket (always stored; hidden=true means UI hides it)
  hidden: boolean // true when count < 3 (privacy rule)
}
```

The count is always stored even when `hidden` is true. This is intentional: property test (b) verifies that the sum of all group counts accounts for the full input, and that sum requires the actual count.

#### Time-eligible filter

```typescript
function isTimeEligible(r: Report): boolean {
  return r.occurred === 'within_hour' || r.occurred === 'today'
}
```

This predicate is used exclusively by the three time-pattern functions.

#### Privacy rule

```typescript
function toGroup(label: string, count: number): GroupResult {
  return { label, count, hidden: count < 3 }
}
```

#### Exported functions

**Time pattern functions** (filter to time-eligible reports first):

```typescript
export function byDayOfWeek(reports: Report[]): GroupResult[]
// 7 buckets in order: Sun, Mon, Tue, Wed, Thu, Fri, Sat
// Key: new Date(r.reported_hour).getDay() → 0=Sunday, 6=Saturday
// Returns exactly 7 GroupResult items (zero-count buckets are included as hidden)

export function byTimeOfDay(reports: Report[]): GroupResult[]
// 4 buckets in order: overnight (0–5), morning (6–11), afternoon (12–17), evening (18–23)
// Key: new Date(r.reported_hour).getHours()
// Returns exactly 4 GroupResult items

export function byPartOfMonth(reports: Report[]): GroupResult[]
// 3 buckets in order: first (1–3), mid (4–15), late (16–31)
// Key: new Date(r.reported_hour).getDate()
// Returns exactly 3 GroupResult items
```

**Share pattern functions** (no time filter; some apply field-level filters):

```typescript
export function byEmsCalled(reports: Report[]): GroupResult[]
// 3 buckets: yes, no, unknown
// All reports, no pre-filter

export function byPolicePresentWhen911Called(reports: Report[]): GroupResult[]
// Pre-filter: reports.filter(r => r.ems_called === 'yes')
// 3 buckets: yes, no, unknown

export function byNo911Reason(reports: Report[]): GroupResult[]
// Pre-filter: reports.filter(r => r.ems_called === 'no')
// 7 buckets: fear_of_police, handled_it, no_phone, other, not_applicable, unknown
// (matches the no_911_reason enum)

export function byNaloxoneSource(reports: Report[]): GroupResult[]
// All reports
// 7 buckets: raep, pharmacy, vending_box, friend_family, other, not_applicable, unknown

export function byNaloxoneDoses(reports: Report[]): GroupResult[]
// All reports
// 4 buckets: one, two, three_plus, unknown
```

**County-wide functions** (no ZIP/area in output, no field-level filter):

```typescript
export function byAgeBand(reports: Report[]): GroupResult[]
// All reports, county-wide
// 6 buckets: under_18, 18_24, 25_34, 35_54, 55_plus, unknown
// GroupResult objects have ONLY label/count/hidden — no zip or area_id field

export function byRecentRelease(reports: Report[]): GroupResult[]
// All reports, county-wide
// 5 buckets: jail_prison, detox, treatment, none, unknown
// GroupResult objects have ONLY label/count/hidden — no zip or area_id field

export function byKnewGoodSamaritan(reports: Report[]): {
  calledYes: GroupResult[]
  calledNoOrUnknown: GroupResult[]
}
// calledYes: reports.filter(r => r.ems_called === 'yes') → 3 buckets: yes, no, unknown
// calledNoOrUnknown: reports.filter(r => r.ems_called === 'no' || r.ems_called === 'unknown') → same 3 buckets
// GroupResult objects have ONLY label/count/hidden — no zip or area_id field
```

#### Internal implementation pattern

Each function follows the same structure:

```typescript
export function byDayOfWeek(reports: Report[]): GroupResult[] {
  const eligible = reports.filter(isTimeEligible)
  const counts = new Array<number>(7).fill(0)
  for (const r of eligible) {
    counts[new Date(r.reported_hour).getDay()]++
  }
  const labels = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  return labels.map((label, i) => toGroup(label, counts[i]))
}
```

The `label` values stored in `GroupResult` are English bucket keys. The `PatternsSection` component looks up the corresponding i18n key when rendering. This keeps `patterns.ts` free of any React or i18n dependency.

#### `computeTimePatterns`, `computeSharePatterns`, `computeCountyPatterns` wrappers

Requirements 5, 6, and 7 name three aggregate functions. These are thin wrappers that group the individual functions and return a named object, satisfying the requirements API surface while keeping the individual functions independently testable:

```typescript
export function computeTimePatterns(reports: Report[]) {
  return {
    byDayOfWeek: byDayOfWeek(reports),
    byTimeOfDay: byTimeOfDay(reports),
    byPartOfMonth: byPartOfMonth(reports),
  }
}

export function computeSharePatterns(reports: Report[]) {
  return {
    byEmsCalled: byEmsCalled(reports),
    byPolicePresentWhen911Called: byPolicePresentWhen911Called(reports),
    byNo911Reason: byNo911Reason(reports),
    byNaloxoneSource: byNaloxoneSource(reports),
    byNaloxoneDoses: byNaloxoneDoses(reports),
  }
}

export function computeCountyPatterns(reports: Report[]) {
  return {
    byAgeBand: byAgeBand(reports),
    byRecentRelease: byRecentRelease(reports),
    byKnewGoodSamaritan: byKnewGoodSamaritan(reports),
  }
}
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: No visible group has count below the privacy threshold

*For any* `Report[]` input to `byDayOfWeek`, `byTimeOfDay`, `byPartOfMonth`, `byEmsCalled`, `byPolicePresentWhen911Called`, `byNo911Reason`, `byNaloxoneSource`, `byNaloxoneDoses`, `byAgeBand`, `byRecentRelease`, or either sub-array of `byKnewGoodSamaritan`, every `GroupResult` where `hidden === false` SHALL have `count >= 3`.

**Validates: Requirements 5.6, 6.3, 7.4, 11.3a**

### Property 2: Group counts sum to the filtered input length

*For any* `Report[]` input, the sum of all `GroupResult.count` values returned by a grouping function SHALL equal the number of reports that passed that function's pre-filter:
- Time-pattern functions: sum equals `reports.filter(isTimeEligible).length`
- `byEmsCalled`, `byNaloxoneSource`, `byNaloxoneDoses`, `byAgeBand`, `byRecentRelease`: sum equals `reports.length`
- `byPolicePresentWhen911Called`: sum equals `reports.filter(r => r.ems_called === 'yes').length`
- `byNo911Reason`: sum equals `reports.filter(r => r.ems_called === 'no').length`
- `byKnewGoodSamaritan.calledYes`: sum equals `reports.filter(r => r.ems_called === 'yes').length`
- `byKnewGoodSamaritan.calledNoOrUnknown`: sum equals `reports.filter(r => r.ems_called === 'no' || r.ems_called === 'unknown').length`

**Validates: Requirements 5.3, 5.4, 5.5, 6.2, 7.3, 11.3b**

### Property 3: County-wide functions produce no geographic fields

*For any* `Report[]` input, no `GroupResult` returned by `byAgeBand`, `byRecentRelease`, or either sub-array of `byKnewGoodSamaritan` SHALL have a `zip` or `area_id` property.

**Validates: Requirements 7.2, 7.5, 11.3c**

### Property 4: Time-pattern functions ignore past_week reports

*For any* `Report[]` input, calling `byDayOfWeek`, `byTimeOfDay`, or `byPartOfMonth` with the full array SHALL produce a result identical to calling with `reports.filter(r => r.occurred !== 'past_week')` — that is, the functions are indifferent to the presence of `past_week` reports.

**Validates: Requirements 5.2, 11.3d**

---

## Error Handling

### Auth errors

- `signIn()` failure: display the error message string from the thrown error below the form; do not clear the email field.
- `isStaff()` failure: treat as `not_staff` (safe default — deny access on uncertainty) and show a generic error note.
- `signOut()` failure: log to console and return to `signed_out` state regardless.
- `getSession()` failure: treat as no session; set `signed_out`.

### Data load errors

- If any of `getZipCodeMap()`, `getAreaMap()`, `getAlerts()`, `getRecentReports(7)`, or `getRecentReports(90)` throws after sign-in, set a `loadError` string and display a retry button. Do not render partial panels over incomplete data.
- `setAlertStatus()` failure: display an inline error near the affected alert card; re-fetch alerts so the UI stays consistent with the database.

### Subscription errors

- If `subscribeToAlerts()` fires an error event, re-fetch alerts via `getAlerts()` as a fallback. The subscription is not restarted; Supabase Realtime handles reconnection internally.

---

## Testing Strategy

### Unit tests (example-based)

Targeted at the pure helper functions in `patterns.ts` and `Staff.tsx`:

- `formatAge` with specific millisecond inputs: 30 seconds → "0 minutes ago", 90 minutes → "1 hours ago", 25 hours → "1 days ago".
- Each grouping function with a hand-constructed minimal `Report[]`: verify bucket labels and counts for 2–3 known inputs.
- `byPolicePresentWhen911Called` with a report array containing `ems_called = 'no'` reports only: verify all buckets return count 0.

### Property-based tests (`src/lib/patterns.test.ts`)

**Setup** (Requirement 11):
- Dependencies: `vitest` (dev), `fast-check` (dev).
- `vite.config.ts`: add `test: { environment: 'node' }` under the `defineConfig` call.
- `package.json`: add `"test": "vitest run"` script.
- Run: `npm run test` → `vitest run` → exits non-zero on failure.

**Report arbitrary generator:**

```typescript
const reportArb = fc.record<Report>({
  id: fc.uuid(),
  reported_hour: fc.date({ min: new Date('2024-01-01'), max: new Date('2026-12-31') })
    .map(d => d.toISOString()),
  zip: fc.stringMatching(/^[0-9]{5}$/),
  area_id: fc.option(fc.integer({ min: 1, max: 100 }), { nil: null }),
  occurred: fc.constantFrom('within_hour', 'today', 'past_week') as fc.Arbitrary<OccurredWindow>,
  naloxone_used: fc.constantFrom('yes', 'no', 'unknown') as fc.Arbitrary<YesNoUnknown>,
  ems_called: fc.constantFrom('yes', 'no', 'unknown') as fc.Arbitrary<YesNoUnknown>,
  outcome: fc.constantFrom('survived', 'died', 'unknown') as fc.Arbitrary<ReportOutcome>,
  substance: fc.constantFrom('opioid', 'stimulant', 'mixed', 'other', 'unknown') as fc.Arbitrary<SubstanceType>,
  setting: fc.constantFrom('home', 'outdoors', 'vehicle', 'shelter', 'business', 'other', 'unknown') as fc.Arbitrary<ReportSetting>,
  reporter: fc.constantFrom('witness', 'self', 'outreach', 'other', 'prefer_not_to_say') as fc.Arbitrary<ReporterType>,
  naloxone_doses: fc.constantFrom('one', 'two', 'three_plus', 'unknown') as fc.Arbitrary<NaloxoneDoses>,
  naloxone_source: fc.constantFrom('raep', 'pharmacy', 'vending_box', 'friend_family', 'other', 'not_applicable', 'unknown') as fc.Arbitrary<NaloxoneSource>,
  police_present: fc.constantFrom('yes', 'no', 'unknown') as fc.Arbitrary<YesNoUnknown>,
  no_911_reason: fc.constantFrom('fear_of_police', 'handled_it', 'no_phone', 'other', 'not_applicable', 'unknown') as fc.Arbitrary<No911Reason>,
  recent_release: fc.constantFrom('jail_prison', 'detox', 'treatment', 'none', 'unknown') as fc.Arbitrary<RecentRelease>,
  age_band: fc.constantFrom('under_18', '18_24', '25_34', '35_54', '55_plus', 'unknown') as fc.Arbitrary<AgeBand>,
  knows_good_samaritan: fc.constantFrom('yes', 'no', 'unknown') as fc.Arbitrary<YesNoUnknown>,
})

const reportsArb = fc.array(reportArb, { minLength: 0, maxLength: 200 })
```

**Property test implementations (100 iterations minimum):**

Property 1 — no visible group below threshold:
```typescript
// Feature: staff-dashboard, Property 1: No visible group has count below privacy threshold
it('property 1: no visible group has count < 3', () => {
  fc.assert(fc.property(reportsArb, (reports) => {
    const allGroups = [
      ...byDayOfWeek(reports),
      ...byTimeOfDay(reports),
      ...byPartOfMonth(reports),
      ...byEmsCalled(reports),
      ...byPolicePresentWhen911Called(reports),
      ...byNo911Reason(reports),
      ...byNaloxoneSource(reports),
      ...byNaloxoneDoses(reports),
      ...byAgeBand(reports),
      ...byRecentRelease(reports),
      ...byKnewGoodSamaritan(reports).calledYes,
      ...byKnewGoodSamaritan(reports).calledNoOrUnknown,
    ]
    return allGroups.every(g => g.hidden || g.count >= 3)
  }), { numRuns: 100 })
})
```

Property 2 — count conservation:
```typescript
// Feature: staff-dashboard, Property 2: Group counts sum to filtered input length
it('property 2: group counts sum to filtered input length', () => {
  fc.assert(fc.property(reportsArb, (reports) => {
    const eligible = reports.filter(r => r.occurred === 'within_hour' || r.occurred === 'today')
    const sumOf = (gs: GroupResult[]) => gs.reduce((s, g) => s + g.count, 0)
    return (
      sumOf(byDayOfWeek(reports)) === eligible.length &&
      sumOf(byTimeOfDay(reports)) === eligible.length &&
      sumOf(byPartOfMonth(reports)) === eligible.length &&
      sumOf(byEmsCalled(reports)) === reports.length &&
      sumOf(byNaloxoneSource(reports)) === reports.length &&
      sumOf(byNaloxoneDoses(reports)) === reports.length &&
      sumOf(byAgeBand(reports)) === reports.length &&
      sumOf(byRecentRelease(reports)) === reports.length &&
      sumOf(byPolicePresentWhen911Called(reports)) === reports.filter(r => r.ems_called === 'yes').length &&
      sumOf(byNo911Reason(reports)) === reports.filter(r => r.ems_called === 'no').length
    )
  }), { numRuns: 100 })
})
```

Property 3 — no geographic fields in county-wide output:
```typescript
// Feature: staff-dashboard, Property 3: County-wide functions produce no geographic fields
it('property 3: county patterns have no zip or area_id', () => {
  fc.assert(fc.property(reportsArb, (reports) => {
    const { calledYes, calledNoOrUnknown } = byKnewGoodSamaritan(reports)
    const groups = [
      ...byAgeBand(reports),
      ...byRecentRelease(reports),
      ...calledYes,
      ...calledNoOrUnknown,
    ]
    return groups.every(g => !('zip' in g) && !('area_id' in g))
  }), { numRuns: 100 })
})
```

Property 4 — past_week reports do not affect time patterns:
```typescript
// Feature: staff-dashboard, Property 4: Time-pattern functions ignore past_week reports
it('property 4: removing past_week before call produces identical time patterns', () => {
  fc.assert(fc.property(reportsArb, (reports) => {
    const filtered = reports.filter(r => r.occurred !== 'past_week')
    const eqGroups = (a: GroupResult[], b: GroupResult[]) =>
      a.length === b.length &&
      a.every((g, i) => g.label === b[i].label && g.count === b[i].count && g.hidden === b[i].hidden)
    return (
      eqGroups(byDayOfWeek(reports), byDayOfWeek(filtered)) &&
      eqGroups(byTimeOfDay(reports), byTimeOfDay(filtered)) &&
      eqGroups(byPartOfMonth(reports), byPartOfMonth(filtered))
    )
  }), { numRuns: 100 })
})
```

### Integration tests

Manual smoke testing with the live Supabase project:

- Sign in with a valid staff account → dashboard renders with all three panels.
- Sign in with a valid but non-staff account → "You don't have access" screen.
- Insert a report via the public report flow → alert fires within seconds if threshold is reached; alert panel updates live.
- Acknowledge an alert via the dashboard → status changes immediately.

---

## i18n Keys

All new keys to add to `src/i18n.tsx` (English and Spanish entries required for each):

### Authentication

| Key | English | Spanish |
|-----|---------|---------|
| `staffSignInTitle` | Sign in | Iniciar sesión |
| `staffEmailLabel` | Email | Correo electrónico |
| `staffPasswordLabel` | Password | Contraseña |
| `staffSignInButton` | Sign in | Iniciar sesión |
| `staffSignOutButton` | Sign out | Cerrar sesión |
| `staffSignInError` | Incorrect email or password. | Correo o contraseña incorrectos. |
| `staffNotAuthorized` | You don't have access to this page. | No tienes acceso a esta página. |
| `staffLoading` | Loading… | Cargando… |

### Dashboard layout

| Key | English | Spanish |
|-----|---------|---------|
| `staffDashboardTitle` | Staff Dashboard | Panel de Personal |
| `staffAlertsHeading` | Active Alerts | Alertas Activas |
| `staffReportsHeading` | Recent Reports (7 days) | Reportes Recientes (7 días) |
| `staffPatternsHeading` | Patterns (90 days) | Patrones (90 días) |
| `staffLoadError` | Could not load dashboard data. | No se pudo cargar el panel. |
| `staffRetry` | Retry | Reintentar |

### Alert panel

| Key | English | Spanish |
|-----|---------|---------|
| `staffNoAlerts` | No active alerts | Sin alertas activas |
| `staffAlertZip` | ZIP | ZIP |
| `staffAlertNeighborhood` | Neighborhood | Vecindario |
| `staffAlertCount` | Reports | Reportes |
| `staffAlertAcknowledge` | Acknowledge | Reconocer |
| `staffAlertResolve` | Resolve | Resolver |
| `staffAlertStatusOpen` | Open | Abierta |
| `staffAlertStatusAcknowledged` | Acknowledged | Reconocida |
| `staffAlertAgeMinutes` | minutes ago | hace X minutos |
| `staffAlertAgeHours` | hours ago | hace X horas |
| `staffAlertAgeDays` | days ago | hace X días |
| `staffAlertUpdateError` | Could not update alert. | No se pudo actualizar la alerta. |

> Note: `formatAge` returns a plain English string. For i18n, the function should accept the `t` callback and use template keys — the implementation can use string interpolation with the numeric value.

### Recent reports table

| Key | English | Spanish |
|-----|---------|---------|
| `staffReportsColTime` | Time | Hora |
| `staffReportsColZip` | ZIP | ZIP |
| `staffReportsColNeighborhood` | Neighborhood | Vecindario |
| `staffReportsColSubstance` | Substance | Sustancia |
| `staffReportsColNaloxone` | Naloxone | Naloxona |
| `staffReportsCol911` | 911 Called | 911 Llamado |
| `staffReportsColOutcome` | Outcome | Resultado |
| `staffReportsEmpty` | No reports in the last 7 days. | Sin reportes en los últimos 7 días. |

### Patterns section headings

| Key | English | Spanish |
|-----|---------|---------|
| `staffPatTimeHeading` | When overdoses happen | Cuándo ocurren las sobredosis |
| `staffPatDayHeading` | Day of week | Día de la semana |
| `staffPatTimeOfDayHeading` | Time of day | Hora del día |
| `staffPatPartOfMonthHeading` | Part of month | Parte del mes |
| `staffPatShareHeading` | Response indicators | Indicadores de respuesta |
| `staffPatEmsHeading` | 911 called | 911 llamado |
| `staffPatPoliceHeading` | Police present (when 911 called) | Policía presente (cuando se llamó al 911) |
| `staffPatNo911Heading` | Why 911 was not called | Por qué no se llamó al 911 |
| `staffPatNaloxoneSourceHeading` | Where naloxone came from | Origen de la naloxona |
| `staffPatNaloxoneDosesHeading` | Naloxone doses given | Dosis de naloxona administradas |
| `staffPatCountyHeading` | County-wide context | Contexto a nivel del condado |
| `staffPatAgeBandHeading` | Age group | Grupo de edad |
| `staffPatRecentReleaseHeading` | Recent release | Reciente salida |
| `staffPatGsYesHeading` | Good Samaritan awareness — 911 called | Conocimiento Buen Samaritano — 911 llamado |
| `staffPatGsNoHeading` | Good Samaritan awareness — 911 not called | Conocimiento Buen Samaritano — 911 no llamado |

### Patterns bucket labels

| Key | English | Spanish |
|-----|---------|---------|
| `staffPatHidden` | Fewer than 3, hidden | Menos de 3, oculto |
| `staffPatDaySun` | Sunday | Domingo |
| `staffPatDayMon` | Monday | Lunes |
| `staffPatDayTue` | Tuesday | Martes |
| `staffPatDayWed` | Wednesday | Miércoles |
| `staffPatDayThu` | Thursday | Jueves |
| `staffPatDayFri` | Friday | Viernes |
| `staffPatDaySat` | Saturday | Sábado |
| `staffPatTodOvernight` | Overnight (midnight–5 am) | Madrugada (medianoche–5 am) |
| `staffPatTodMorning` | Morning (6–11 am) | Mañana (6–11 am) |
| `staffPatTodAfternoon` | Afternoon (noon–5 pm) | Tarde (mediodía–5 pm) |
| `staffPatTodEvening` | Evening (6–11 pm) | Noche (6–11 pm) |
| `staffPatPomFirst` | 1st–3rd | 1–3 |
| `staffPatPomMid` | 4th–15th | 4–15 |
| `staffPatPomLate` | 16th–end | 16–fin |
| `staffPatNo911FearPolice` | Fear of police | Miedo a la policía |
| `staffPatNo911HandledIt` | We handled it | Lo manejamos nosotros |
| `staffPatNo911NoPhone` | No phone | Sin teléfono |
| `staffPatNo911Other` | Other reason | Otra razón |
| `staffPatNo911Na` | Not applicable | No aplica |
| `staffPatNo911Unknown` | Not sure | No estoy seguro/a |
| `staffPatAgeBandUnder18` | Under 18 | Menos de 18 |
| `staffPatAgeBand1824` | 18–24 | 18–24 |
| `staffPatAgeBand2534` | 25–34 | 25–34 |
| `staffPatAgeBand3554` | 35–54 | 35–54 |
| `staffPatAgeBand55Plus` | 55 or older | 55 o más |
| `staffPatAgeBandUnknown` | Not sure | No estoy seguro/a |
| `staffPatReleaseJailPrison` | Jail or prison | Cárcel o prisión |
| `staffPatReleaseDetox` | Detox | Desintoxicación |
| `staffPatReleaseTreatment` | Treatment | Tratamiento |
| `staffPatReleaseNone` | None | Ninguna |
| `staffPatReleaseUnknown` | Not sure | No estoy seguro/a |

The enum value labels for `naloxone_source`, `naloxone_doses`, `ems_called`, `police_present`, `outcome`, `substance`, `setting`, and `reporter` already exist in `src/i18n.tsx` and can be reused by the patterns section.
