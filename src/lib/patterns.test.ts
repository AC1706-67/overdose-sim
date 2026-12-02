import { describe, it } from 'vitest'
import * as fc from 'fast-check'
import {
  byDayOfWeek,
  byTimeOfDay,
  byPartOfMonth,
  byEmsCalled,
  byPolicePresentWhen911Called,
  byNo911Reason,
  byNaloxoneSource,
  byNaloxoneDoses,
  byAgeBand,
  byRecentRelease,
  byKnewGoodSamaritan,
} from './patterns'
import type { Report } from './types'

// ---------------------------------------------------------------------------
// Arbitrary Report generator
// ---------------------------------------------------------------------------

const reportArb: fc.Arbitrary<Report> = fc.record({
  id: fc.uuid(),
  reported_hour: fc.integer({
    min: new Date('2024-01-01T00:00:00Z').getTime(),
    max: new Date('2026-12-31T23:59:59Z').getTime(),
  }).map(ms => new Date(ms).toISOString()),
  zip: fc.stringMatching(/^[0-9]{5}$/),
  area_id: fc.option(fc.integer({ min: 1, max: 999 }), { nil: null }),
  occurred: fc.constantFrom('within_hour' as const, 'today' as const, 'past_week' as const),
  naloxone_used: fc.constantFrom('yes' as const, 'no' as const, 'unknown' as const),
  ems_called: fc.constantFrom('yes' as const, 'no' as const, 'unknown' as const),
  outcome: fc.constantFrom('survived' as const, 'died' as const, 'unknown' as const),
  substance: fc.constantFrom('opioid' as const, 'stimulant' as const, 'mixed' as const, 'other' as const, 'unknown' as const),
  setting: fc.constantFrom('home' as const, 'outdoors' as const, 'vehicle' as const, 'shelter' as const, 'business' as const, 'other' as const, 'unknown' as const),
  reporter: fc.constantFrom('witness' as const, 'self' as const, 'outreach' as const, 'other' as const, 'prefer_not_to_say' as const),
  naloxone_doses: fc.constantFrom('one' as const, 'two' as const, 'three_plus' as const, 'unknown' as const),
  naloxone_source: fc.constantFrom('raep' as const, 'pharmacy' as const, 'vending_box' as const, 'friend_family' as const, 'other' as const, 'not_applicable' as const, 'unknown' as const),
  police_present: fc.constantFrom('yes' as const, 'no' as const, 'unknown' as const),
  no_911_reason: fc.constantFrom('fear_of_police' as const, 'handled_it' as const, 'no_phone' as const, 'other' as const, 'not_applicable' as const, 'unknown' as const),
  recent_release: fc.constantFrom('jail_prison' as const, 'detox' as const, 'treatment' as const, 'none' as const, 'unknown' as const),
  age_band: fc.constantFrom('under_18' as const, '18_24' as const, '25_34' as const, '35_54' as const, '55_plus' as const, 'unknown' as const),
  knows_good_samaritan: fc.constantFrom('yes' as const, 'no' as const, 'unknown' as const),
})

const reportsArb = fc.array(reportArb, { minLength: 0, maxLength: 200 })

// ---------------------------------------------------------------------------
// Property 1: No visible group has count below the privacy threshold
// ---------------------------------------------------------------------------

describe('Property 1: no visible group below threshold', () => {
  const singleOutputFns = [
    byDayOfWeek,
    byTimeOfDay,
    byPartOfMonth,
    byEmsCalled,
    byPolicePresentWhen911Called,
    byNo911Reason,
    byNaloxoneSource,
    byNaloxoneDoses,
    byAgeBand,
    byRecentRelease,
  ] as const

  for (const fn of singleOutputFns) {
    it(`${fn.name}: every visible group has count >= 3`, () => {
      fc.assert(
        fc.property(reportsArb, reports => {
          return fn(reports).every(g => g.hidden || g.count >= 3)
        }),
        { numRuns: 100 },
      )
    })
  }

  it('byKnewGoodSamaritan: every visible group has count >= 3', () => {
    fc.assert(
      fc.property(reportsArb, reports => {
        const { calledYes, calledNoOrUnknown } = byKnewGoodSamaritan(reports)
        return [...calledYes, ...calledNoOrUnknown].every(g => g.hidden || g.count >= 3)
      }),
      { numRuns: 100 },
    )
  })
})

// ---------------------------------------------------------------------------
// Property 2: Group counts sum to filtered input length
// ---------------------------------------------------------------------------

describe('Property 2: group counts sum to filtered input length', () => {
  const sum = (groups: { count: number }[]) => groups.reduce((s, g) => s + g.count, 0)

  it('byDayOfWeek sums to time-eligible count', () => {
    fc.assert(
      fc.property(reportsArb, reports => {
        const eligible = reports.filter(r => r.occurred === 'within_hour' || r.occurred === 'today')
        return sum(byDayOfWeek(reports)) === eligible.length
      }),
      { numRuns: 100 },
    )
  })

  it('byTimeOfDay sums to time-eligible count', () => {
    fc.assert(
      fc.property(reportsArb, reports => {
        const eligible = reports.filter(r => r.occurred === 'within_hour' || r.occurred === 'today')
        return sum(byTimeOfDay(reports)) === eligible.length
      }),
      { numRuns: 100 },
    )
  })

  it('byPartOfMonth sums to time-eligible count', () => {
    fc.assert(
      fc.property(reportsArb, reports => {
        const eligible = reports.filter(r => r.occurred === 'within_hour' || r.occurred === 'today')
        return sum(byPartOfMonth(reports)) === eligible.length
      }),
      { numRuns: 100 },
    )
  })

  it('byEmsCalled sums to full report count', () => {
    fc.assert(
      fc.property(reportsArb, reports => sum(byEmsCalled(reports)) === reports.length),
      { numRuns: 100 },
    )
  })

  it('byPolicePresentWhen911Called sums to 911-called count', () => {
    fc.assert(
      fc.property(reportsArb, reports => {
        const called = reports.filter(r => r.ems_called === 'yes')
        return sum(byPolicePresentWhen911Called(reports)) === called.length
      }),
      { numRuns: 100 },
    )
  })

  it('byNo911Reason sums to 911-not-called count', () => {
    fc.assert(
      fc.property(reportsArb, reports => {
        const notCalled = reports.filter(r => r.ems_called === 'no')
        return sum(byNo911Reason(reports)) === notCalled.length
      }),
      { numRuns: 100 },
    )
  })

  it('byNaloxoneSource sums to full report count', () => {
    fc.assert(
      fc.property(reportsArb, reports => sum(byNaloxoneSource(reports)) === reports.length),
      { numRuns: 100 },
    )
  })

  it('byNaloxoneDoses sums to full report count', () => {
    fc.assert(
      fc.property(reportsArb, reports => sum(byNaloxoneDoses(reports)) === reports.length),
      { numRuns: 100 },
    )
  })

  it('byAgeBand sums to full report count', () => {
    fc.assert(
      fc.property(reportsArb, reports => sum(byAgeBand(reports)) === reports.length),
      { numRuns: 100 },
    )
  })

  it('byRecentRelease sums to full report count', () => {
    fc.assert(
      fc.property(reportsArb, reports => sum(byRecentRelease(reports)) === reports.length),
      { numRuns: 100 },
    )
  })
})

// ---------------------------------------------------------------------------
// Property 3: County-wide functions produce no geographic fields
// ---------------------------------------------------------------------------

describe('Property 3: no geographic fields in county-wide output', () => {
  it('byAgeBand groups have no zip or area_id', () => {
    fc.assert(
      fc.property(reportsArb, reports => {
        return byAgeBand(reports).every(g => !('zip' in g) && !('area_id' in g))
      }),
      { numRuns: 100 },
    )
  })

  it('byRecentRelease groups have no zip or area_id', () => {
    fc.assert(
      fc.property(reportsArb, reports => {
        return byRecentRelease(reports).every(g => !('zip' in g) && !('area_id' in g))
      }),
      { numRuns: 100 },
    )
  })

  it('byKnewGoodSamaritan groups have no zip or area_id', () => {
    fc.assert(
      fc.property(reportsArb, reports => {
        const { calledYes, calledNoOrUnknown } = byKnewGoodSamaritan(reports)
        return [...calledYes, ...calledNoOrUnknown].every(
          g => !('zip' in g) && !('area_id' in g),
        )
      }),
      { numRuns: 100 },
    )
  })
})

// ---------------------------------------------------------------------------
// Property 4: Time-pattern functions ignore past_week reports
// ---------------------------------------------------------------------------

describe('Property 4: past_week reports do not affect time patterns', () => {
  const timeFns = [byDayOfWeek, byTimeOfDay, byPartOfMonth] as const

  for (const fn of timeFns) {
    it(`${fn.name}: result is identical with and without past_week reports`, () => {
      fc.assert(
        fc.property(reportsArb, reports => {
          const withoutPastWeek = reports.filter(r => r.occurred !== 'past_week')
          const full = fn(reports)
          const filtered = fn(withoutPastWeek)
          return full.every(
            (g, i) =>
              g.label === filtered[i].label &&
              g.count === filtered[i].count &&
              g.hidden === filtered[i].hidden,
          )
        }),
        { numRuns: 100 },
      )
    })
  }
})
