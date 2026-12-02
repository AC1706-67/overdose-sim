// Every database call lives here. Components never import the Supabase
// client directly.

import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import type { Alert, AlertStatus, Area, NewReport, Report, TrendRow, ZipCode } from './types'

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

export async function getZipCodes(): Promise<ZipCode[]> {
  const { data, error } = await supabase.from('zip_codes').select('zip, label').order('zip')
  if (error) throw error
  return data
}

export async function getAreas(zip: string): Promise<Area[]> {
  const { data, error } = await supabase.from('areas').select('id, zip, name').eq('zip', zip).order('name')
  if (error) throw error
  return data
}

/** The database turned a report away because this ZIP or the county hit its hourly limit. */
export class RateLimitedError extends Error {
  constructor() {
    super('rate_limited')
    this.name = 'RateLimitedError'
  }
}

/**
 * Send one anonymous report. The public cannot read reports, so never chain
 * .select() here; the insert would fail.
 * Throws RateLimitedError when the hourly limit is reached.
 */
export async function submitReport(report: NewReport): Promise<void> {
  const { error } = await supabase.from('reports').insert(report)
  if (error) {
    if (error.message === 'rate_limited') throw new RateLimitedError()
    throw error
  }
}

/** Weekly counts per ZIP. Groups under 3 are already removed by the database. */
export async function getPublicTrends(weeks = 12): Promise<TrendRow[]> {
  const { data, error } = await supabase.rpc('public_trends', { weeks })
  if (error) throw error
  return data as TrendRow[]
}

/** Returns a map of ZIP code → label for fast alert label lookup. */
export async function getZipCodeMap(): Promise<Map<string, string>> {
  const zips = await getZipCodes()
  return new Map(zips.map(z => [z.zip, z.label]))
}

/** Returns a map of area id → name for fast alert neighborhood lookup. */
export async function getAreaMap(): Promise<Map<number, string>> {
  const { data, error } = await supabase
    .from('areas')
    .select('id, name')
    .eq('active', true)
    .order('name')
  if (error) throw error
  return new Map((data as { id: number; name: string }[]).map(a => [a.id, a.name]))
}

// ---------------------------------------------------------------------------
// Staff sign-in
// ---------------------------------------------------------------------------

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function getSession(): Promise<Session | null> {
  const { data } = await supabase.auth.getSession()
  return data.session
}

/** Calls back whenever someone signs in or out. Returns an unsubscribe function. */
export function onAuthChange(callback: (session: Session | null) => void): () => void {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session))
  return () => data.subscription.unsubscribe()
}

export async function isStaff(): Promise<boolean> {
  const { data, error } = await supabase.rpc('is_staff')
  if (error) throw error
  return data === true
}

// ---------------------------------------------------------------------------
// Staff data
// ---------------------------------------------------------------------------

/** Open and acknowledged alerts, newest first. */
export async function getAlerts(): Promise<Alert[]> {
  const { data, error } = await supabase
    .from('alerts')
    .select('*')
    .neq('status', 'resolved')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

/** Calls back on any alert change. Returns an unsubscribe function. */
export function subscribeToAlerts(onChange: () => void): () => void {
  const channel = supabase
    .channel('alerts')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'alerts' }, onChange)
    .subscribe()
  return () => {
    void supabase.removeChannel(channel)
  }
}

export async function setAlertStatus(id: number, status: AlertStatus): Promise<void> {
  const { error } = await supabase.from('alerts').update({ status }).eq('id', id)
  if (error) throw error
}

export async function getRecentReports(days = 7): Promise<Report[]> {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await supabase
    .from('reports')
    .select('*')
    .gte('reported_hour', since)
    .order('reported_hour', { ascending: false })
  if (error) throw error
  return data
}
