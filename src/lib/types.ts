// Types that mirror the database (supabase/migrations). Change them together.
// erasableSyntaxOnly is on, so these are union types, not enums.

export type YesNoUnknown = 'yes' | 'no' | 'unknown'
export type ReportOutcome = 'survived' | 'died' | 'unknown'
export type OccurredWindow = 'within_hour' | 'today' | 'past_week'
export type SubstanceType = 'opioid' | 'stimulant' | 'mixed' | 'other' | 'unknown'
export type ReportSetting = 'home' | 'outdoors' | 'vehicle' | 'shelter' | 'business' | 'other' | 'unknown'
export type ReporterType = 'witness' | 'self' | 'outreach' | 'other' | 'prefer_not_to_say'
export type NaloxoneDoses = 'one' | 'two' | 'three_plus' | 'unknown'
export type NaloxoneSource = 'raep' | 'pharmacy' | 'vending_box' | 'friend_family' | 'other' | 'not_applicable' | 'unknown'
export type No911Reason = 'fear_of_police' | 'handled_it' | 'no_phone' | 'other' | 'not_applicable' | 'unknown'
export type RecentRelease = 'jail_prison' | 'detox' | 'treatment' | 'none' | 'unknown'
export type AgeBand = 'under_18' | '18_24' | '25_34' | '35_54' | '55_plus' | 'unknown'
export type AlertStatus = 'open' | 'acknowledged' | 'resolved'

export interface ZipCode {
  zip: string
  label: string
}

export interface Area {
  id: number
  zip: string
  name: string
}

/** What the public may send. The database sets id and reported_hour. */
export interface NewReport {
  zip: string
  area_id?: number | null
  occurred?: OccurredWindow
  naloxone_used?: YesNoUnknown
  ems_called?: YesNoUnknown
  outcome?: ReportOutcome
  substance?: SubstanceType
  setting?: ReportSetting
  reporter?: ReporterType
  naloxone_doses?: NaloxoneDoses
  naloxone_source?: NaloxoneSource
  police_present?: YesNoUnknown
  no_911_reason?: No911Reason
  recent_release?: RecentRelease
  age_band?: AgeBand
  knows_good_samaritan?: YesNoUnknown
}

/** A stored report. Only staff can read these. */
export interface Report {
  id: string
  reported_hour: string
  zip: string
  area_id: number | null
  occurred: OccurredWindow
  naloxone_used: YesNoUnknown
  ems_called: YesNoUnknown
  outcome: ReportOutcome
  substance: SubstanceType
  setting: ReportSetting
  reporter: ReporterType
  naloxone_doses: NaloxoneDoses
  naloxone_source: NaloxoneSource
  police_present: YesNoUnknown
  no_911_reason: No911Reason
  recent_release: RecentRelease
  age_band: AgeBand
  knows_good_samaritan: YesNoUnknown
}

export interface Alert {
  id: number
  zip: string
  area_id: number | null
  report_count: number
  window_hours: number
  status: AlertStatus
  created_at: string
  updated_at: string
  acknowledged_by: string | null
  acknowledged_at: string | null
}

/** One row from public_trends(). Groups under 3 never appear. */
export interface TrendRow {
  zip: string
  week_start: string
  report_count: number
}
