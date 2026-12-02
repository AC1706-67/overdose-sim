// src/lib/patterns.ts
// Pure grouping and privacy functions for the staff patterns section.
// No React, no Supabase, no API imports — only types.

import type { Report } from './types'

// ---------------------------------------------------------------------------
// Shared types
// ---------------------------------------------------------------------------

export interface GroupResult {
  label: string   // display label for this bucket
  count: number   // number of reports in this group (always stored, even when hidden)
  hidden: boolean // true when count < 3; UI shows "Fewer than 3, hidden"
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Privacy rule: any bucket with fewer than 3 reports is hidden. */
function toGroup(label: string, count: number): GroupResult {
  return { label, count, hidden: count < 3 }
}

/**
 * Time-eligible reports: only those where occurred is 'within_hour' or 'today'.
 * Excludes 'past_week' because the hour of day is not meaningful for week-old events.
 */
function timeEligible(reports: Report[]): Report[] {
  return reports.filter(r => r.occurred === 'within_hour' || r.occurred === 'today')
}

// ---------------------------------------------------------------------------
// Time pattern functions (use time-eligible reports only)
// ---------------------------------------------------------------------------

/** Groups time-eligible reports by day of week (0=Sunday … 6=Saturday). */
export function byDayOfWeek(reports: Report[]): GroupResult[] {
  const eligible = timeEligible(reports)
  const labels = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const counts = new Array<number>(7).fill(0)
  for (const r of eligible) {
    const day = new Date(r.reported_hour).getDay()
    counts[day]++
  }
  return labels.map((label, i) => toGroup(label, counts[i]))
}

/** Groups time-eligible reports by time of day bucket. */
export function byTimeOfDay(reports: Report[]): GroupResult[] {
  const eligible = timeEligible(reports)
  // overnight: 0-5, morning: 6-11, afternoon: 12-17, evening: 18-23
  const buckets = [
    { label: 'Overnight (12am–6am)', min: 0, max: 5 },
    { label: 'Morning (6am–12pm)',   min: 6, max: 11 },
    { label: 'Afternoon (12pm–6pm)', min: 12, max: 17 },
    { label: 'Evening (6pm–12am)',   min: 18, max: 23 },
  ]
  const counts = new Array<number>(buckets.length).fill(0)
  for (const r of eligible) {
    const hour = new Date(r.reported_hour).getHours()
    const idx = buckets.findIndex(b => hour >= b.min && hour <= b.max)
    if (idx >= 0) counts[idx]++
  }
  return buckets.map((b, i) => toGroup(b.label, counts[i]))
}

/** Groups time-eligible reports by part of month. */
export function byPartOfMonth(reports: Report[]): GroupResult[] {
  const eligible = timeEligible(reports)
  const buckets = [
    { label: '1st–3rd',   test: (d: number) => d >= 1 && d <= 3 },
    { label: '4th–15th',  test: (d: number) => d >= 4 && d <= 15 },
    { label: '16th–end',  test: (d: number) => d >= 16 },
  ]
  const counts = new Array<number>(buckets.length).fill(0)
  for (const r of eligible) {
    const day = new Date(r.reported_hour).getDate()
    const idx = buckets.findIndex(b => b.test(day))
    if (idx >= 0) counts[idx]++
  }
  return buckets.map((b, i) => toGroup(b.label, counts[i]))
}

// ---------------------------------------------------------------------------
// Share pattern functions (all reports, no time filter)
// ---------------------------------------------------------------------------

/** Counts reports by whether 911 was called. */
export function byEmsCalled(reports: Report[]): GroupResult[] {
  const counts = { yes: 0, no: 0, unknown: 0 }
  for (const r of reports) counts[r.ems_called]++
  return [
    toGroup('Yes', counts.yes),
    toGroup('No', counts.no),
    toGroup('Not sure', counts.unknown),
  ]
}

/** Counts police presence — only among reports where 911 was called. */
export function byPolicePresentWhen911Called(reports: Report[]): GroupResult[] {
  const called = reports.filter(r => r.ems_called === 'yes')
  const counts = { yes: 0, no: 0, unknown: 0 }
  for (const r of called) counts[r.police_present]++
  return [
    toGroup('Yes', counts.yes),
    toGroup('No', counts.no),
    toGroup('Not sure', counts.unknown),
  ]
}

/** Counts reasons 911 was not called — only among reports where 911 was not called. */
export function byNo911Reason(reports: Report[]): GroupResult[] {
  const notCalled = reports.filter(r => r.ems_called === 'no')
  const keys: Array<{ key: string; label: string }> = [
    { key: 'fear_of_police', label: 'Fear of police' },
    { key: 'handled_it',     label: 'Handled it ourselves' },
    { key: 'no_phone',       label: 'No phone available' },
    { key: 'other',          label: 'Other reason' },
    { key: 'not_applicable', label: 'Not applicable' },
    { key: 'unknown',        label: 'Not sure' },
  ]
  const counts: Record<string, number> = {}
  for (const k of keys) counts[k.key] = 0
  for (const r of notCalled) {
    if (r.no_911_reason in counts) counts[r.no_911_reason]++
  }
  return keys.map(k => toGroup(k.label, counts[k.key]))
}

/** Counts naloxone source across all reports. */
export function byNaloxoneSource(reports: Report[]): GroupResult[] {
  const keys: Array<{ key: string; label: string }> = [
    { key: 'raep',          label: 'Recovery Alliance El Paso (RAEP)' },
    { key: 'pharmacy',      label: 'Pharmacy' },
    { key: 'vending_box',   label: 'Vending machine or box' },
    { key: 'friend_family', label: 'Friend or family' },
    { key: 'other',         label: 'Other' },
    { key: 'not_applicable',label: 'Not applicable' },
    { key: 'unknown',       label: 'Not sure' },
  ]
  const counts: Record<string, number> = {}
  for (const k of keys) counts[k.key] = 0
  for (const r of reports) {
    if (r.naloxone_source in counts) counts[r.naloxone_source]++
  }
  return keys.map(k => toGroup(k.label, counts[k.key]))
}

/** Counts naloxone doses across all reports. */
export function byNaloxoneDoses(reports: Report[]): GroupResult[] {
  const keys: Array<{ key: string; label: string }> = [
    { key: 'one',       label: 'One' },
    { key: 'two',       label: 'Two' },
    { key: 'three_plus',label: 'Three or more' },
    { key: 'unknown',   label: 'Not sure' },
  ]
  const counts: Record<string, number> = {}
  for (const k of keys) counts[k.key] = 0
  for (const r of reports) {
    if (r.naloxone_doses in counts) counts[r.naloxone_doses]++
  }
  return keys.map(k => toGroup(k.label, counts[k.key]))
}

// ---------------------------------------------------------------------------
// County-wide functions (never split by ZIP or area; output has no geo fields)
// ---------------------------------------------------------------------------

/** Age band of person who overdosed — county-wide only. GroupResult has no zip or area_id. */
export function byAgeBand(reports: Report[]): GroupResult[] {
  const keys: Array<{ key: string; label: string }> = [
    { key: 'under_18', label: 'Under 18' },
    { key: '18_24',    label: '18–24' },
    { key: '25_34',    label: '25–34' },
    { key: '35_54',    label: '35–54' },
    { key: '55_plus',  label: '55 or older' },
    { key: 'unknown',  label: 'Not sure' },
  ]
  const counts: Record<string, number> = {}
  for (const k of keys) counts[k.key] = 0
  for (const r of reports) {
    if (r.age_band in counts) counts[r.age_band]++
  }
  return keys.map(k => toGroup(k.label, counts[k.key]))
}

/** Recent release from jail, detox, or treatment — county-wide only. */
export function byRecentRelease(reports: Report[]): GroupResult[] {
  const keys: Array<{ key: string; label: string }> = [
    { key: 'jail_prison', label: 'Out of jail or prison' },
    { key: 'detox',       label: 'Out of detox' },
    { key: 'treatment',   label: 'Out of treatment' },
    { key: 'none',        label: 'None of these' },
    { key: 'unknown',     label: 'Not sure' },
  ]
  const counts: Record<string, number> = {}
  for (const k of keys) counts[k.key] = 0
  for (const r of reports) {
    if (r.recent_release in counts) counts[r.recent_release]++
  }
  return keys.map(k => toGroup(k.label, counts[k.key]))
}

/** Awareness of Good Samaritan law — split by whether 911 was called. */
export function byKnewGoodSamaritan(reports: Report[]): {
  calledYes: GroupResult[]
  calledNoOrUnknown: GroupResult[]
} {
  const called = reports.filter(r => r.ems_called === 'yes')
  const notCalled = reports.filter(r => r.ems_called === 'no' || r.ems_called === 'unknown')

  function gsCounts(subset: Report[]): GroupResult[] {
    const counts = { yes: 0, no: 0, unknown: 0 }
    for (const r of subset) counts[r.knows_good_samaritan]++
    return [
      toGroup('Yes', counts.yes),
      toGroup('No', counts.no),
      toGroup('Not sure', counts.unknown),
    ]
  }

  return {
    calledYes: gsCounts(called),
    calledNoOrUnknown: gsCounts(notCalled),
  }
}

// ---------------------------------------------------------------------------
// Aggregate wrappers — called by the UI to get all results in one call
// ---------------------------------------------------------------------------

export interface TimePatterns {
  dayOfWeek: GroupResult[]
  timeOfDay: GroupResult[]
  partOfMonth: GroupResult[]
}

export interface SharePatterns {
  emsCalled: GroupResult[]
  policePresentWhen911Called: GroupResult[]
  no911Reason: GroupResult[]
  naloxoneSource: GroupResult[]
  naloxoneDoses: GroupResult[]
}

export interface CountyPatterns {
  ageBand: GroupResult[]
  recentRelease: GroupResult[]
  knewGoodSamaritanCalled911: GroupResult[]
  knewGoodSamaritanDidNotCall: GroupResult[]
}

export function computeTimePatterns(reports: Report[]): TimePatterns {
  return {
    dayOfWeek: byDayOfWeek(reports),
    timeOfDay: byTimeOfDay(reports),
    partOfMonth: byPartOfMonth(reports),
  }
}

export function computeSharePatterns(reports: Report[]): SharePatterns {
  return {
    emsCalled: byEmsCalled(reports),
    policePresentWhen911Called: byPolicePresentWhen911Called(reports),
    no911Reason: byNo911Reason(reports),
    naloxoneSource: byNaloxoneSource(reports),
    naloxoneDoses: byNaloxoneDoses(reports),
  }
}

export function computeCountyPatterns(reports: Report[]): CountyPatterns {
  const gs = byKnewGoodSamaritan(reports)
  return {
    ageBand: byAgeBand(reports),
    recentRelease: byRecentRelease(reports),
    knewGoodSamaritanCalled911: gs.calledYes,
    knewGoodSamaritanDidNotCall: gs.calledNoOrUnknown,
  }
}
