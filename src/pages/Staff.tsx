import { useState, useEffect } from 'react'
import { useLanguage, type StringKey } from '../i18n'
import {
  signIn, signOut, getSession, onAuthChange, isStaff,
  getAlerts, getZipCodeMap, getAreaMap, subscribeToAlerts, setAlertStatus, getRecentReports,
} from '../lib/api'
import type { Alert, Report } from '../lib/types'
import { computeTimePatterns, computeSharePatterns, computeCountyPatterns } from '../lib/patterns'

// ---------------------------------------------------------------------------
// Auth state
// ---------------------------------------------------------------------------

type AuthState = 'loading' | 'signed_out' | 'signed_in_checking' | 'staff' | 'not_staff'

// ---------------------------------------------------------------------------
// MeterBar
// ---------------------------------------------------------------------------

interface MeterBarProps { count: number; max: number }

function MeterBar({ count, max }: MeterBarProps) {
  const pct = max > 0 ? Math.min(100, (count / max) * 100) : 0
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <div style={{ flex: 1, height: '20px', background: 'var(--line)', borderRadius: '4px', overflow: 'hidden' }}>
        <div style={{ width: `${pct}%`, height: '100%', background: 'var(--accent)' }} aria-hidden="true" />
      </div>
      <span style={{ minWidth: '2.5rem', textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{count}</span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// formatAge
// ---------------------------------------------------------------------------

function formatAge(createdAt: string, t: (k: StringKey) => string): string {
  const ms = Date.now() - new Date(createdAt).getTime()
  const minutes = Math.floor(ms / 60000)
  if (minutes < 2) return t('staffJustNow')
  if (minutes < 60) return `${minutes} ${t('staffMinutesAgo')}`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ${t('staffHoursAgo')}`
  const days = Math.floor(hours / 24)
  return `${days} ${t('staffDaysAgo')}`
}

// ---------------------------------------------------------------------------
// AlertCard
// ---------------------------------------------------------------------------

interface AlertCardProps {
  alert: Alert
  zipMap: Map<string, string>
  areaMap: Map<number, string>
  maxCount: number
  onAcknowledge: (id: number) => void
  onResolve: (id: number) => void
  t: (k: StringKey) => string
}

function AlertCard({ alert, zipMap, areaMap, maxCount, onAcknowledge, onResolve, t }: AlertCardProps) {
  const zipLabel = zipMap.get(alert.zip) ?? alert.zip
  const neighborhood = alert.area_id != null ? areaMap.get(alert.area_id) : null
  return (
    <div style={{ border: '1px solid var(--line)', borderRadius: 'var(--radius)', padding: '16px', marginBottom: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
        <div>
          <strong>{alert.zip}</strong>{zipLabel !== alert.zip ? ` — ${zipLabel}` : ''}
          {neighborhood && <span className="note" style={{ marginLeft: '8px' }}>{neighborhood}</span>}
        </div>
        <span className="note">{formatAge(alert.created_at, t)}</span>
      </div>
      <div style={{ marginBottom: '12px' }}>
        <div style={{ marginBottom: '4px' }}><span className="note">{t('staffAlertCount')}: </span><strong>{alert.report_count}</strong></div>
        <MeterBar count={alert.report_count} max={maxCount} />
      </div>
      <div className="actions" style={{ gridTemplateColumns: '1fr 1fr' }}>
        {alert.status === 'open' && (
          <button type="button" className="button" onClick={() => onAcknowledge(alert.id)}>
            {t('staffAlertAcknowledge')}
          </button>
        )}
        <button type="button" className="button button-primary" onClick={() => onResolve(alert.id)}>
          {t('staffAlertResolve')}
        </button>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// RecentReportsTable
// ---------------------------------------------------------------------------

interface RecentReportsTableProps {
  reports: Report[]
  areaMap: Map<number, string>
  t: (k: StringKey) => string
}

function RecentReportsTable({ reports, areaMap, t }: RecentReportsTableProps) {
  if (reports.length === 0) {
    return <p className="note">{t('staffReportNone')}</p>
  }
  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
        <thead>
          <tr>
            {[t('staffReportTime'), t('staffReportZip'), t('staffReportNeighborhood'),
              t('staffReportSubstance'), t('staffReportNaloxone'), t('staffReport911'), t('staffReportOutcome')]
              .map(h => (
                <th key={h} style={{ textAlign: 'left', padding: '8px 6px', borderBottom: '2px solid var(--line)', whiteSpace: 'nowrap' }}>{h}</th>
              ))}
          </tr>
        </thead>
        <tbody>
          {reports.map(r => {
            const hour = new Date(r.reported_hour).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            const neighborhood = r.area_id != null ? (areaMap.get(r.area_id) ?? t('staffReportNone')) : t('staffReportNone')
            return (
              <tr key={r.id} style={{ borderBottom: '1px solid var(--line)' }}>
                <td style={{ padding: '8px 6px', whiteSpace: 'nowrap' }}>{hour}</td>
                <td style={{ padding: '8px 6px' }}>{r.zip}</td>
                <td style={{ padding: '8px 6px' }}>{neighborhood}</td>
                <td style={{ padding: '8px 6px' }}>{r.substance}</td>
                <td style={{ padding: '8px 6px' }}>{r.naloxone_used}</td>
                <td style={{ padding: '8px 6px' }}>{r.ems_called}</td>
                <td style={{ padding: '8px 6px' }}>{r.outcome}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

// ---------------------------------------------------------------------------
// GroupList
// ---------------------------------------------------------------------------

interface GroupListProps {
  groups: { label: string; count: number; hidden: boolean }[]
  hiddenLabel: string
}

function GroupList({ groups, hiddenLabel }: GroupListProps) {
  const maxCount = Math.max(0, ...groups.filter(g => !g.hidden).map(g => g.count))
  return (
    <ul style={{ listStyle: 'none', padding: 0, margin: '8px 0 16px' }}>
      {groups.map(g => (
        <li key={g.label} style={{ marginBottom: '8px' }}>
          <div style={{ marginBottom: '2px', fontSize: '0.9rem' }}>{g.label}</div>
          {g.hidden
            ? <span className="note">{hiddenLabel}</span>
            : <MeterBar count={g.count} max={maxCount} />
          }
        </li>
      ))}
    </ul>
  )
}

// ---------------------------------------------------------------------------
// PatternsSection
// ---------------------------------------------------------------------------

interface PatternsSectionProps {
  reports: Report[]
  t: (k: StringKey) => string
}

function PatternsSection({ reports, t }: PatternsSectionProps) {
  const time = computeTimePatterns(reports)
  const share = computeSharePatterns(reports)
  const county = computeCountyPatterns(reports)
  const hidden = t('staffPatternsHidden')

  return (
    <div>
      <h2>{t('staffPatternsTitle')}</h2>
      <p className="note">{t('staffPatternsTimeNote')}</p>

      <h3>{t('staffPatternsDayOfWeek')}</h3>
      <GroupList groups={time.dayOfWeek} hiddenLabel={hidden} />

      <h3>{t('staffPatternsTimeOfDay')}</h3>
      <GroupList groups={time.timeOfDay} hiddenLabel={hidden} />

      <h3>{t('staffPatternsPartOfMonth')}</h3>
      <GroupList groups={time.partOfMonth} hiddenLabel={hidden} />

      <h3>{t('staffPatternsEms')}</h3>
      <GroupList groups={share.emsCalled} hiddenLabel={hidden} />

      <h3>{t('staffPatternsPolice')}</h3>
      <GroupList groups={share.policePresentWhen911Called} hiddenLabel={hidden} />

      <h3>{t('staffPatternsNo911')}</h3>
      <GroupList groups={share.no911Reason} hiddenLabel={hidden} />

      <h3>{t('staffPatternsNaloxoneSource')}</h3>
      <GroupList groups={share.naloxoneSource} hiddenLabel={hidden} />

      <h3>{t('staffPatternsNaloxoneDoses')}</h3>
      <GroupList groups={share.naloxoneDoses} hiddenLabel={hidden} />

      <h3>{t('staffPatternsAgeBand')}</h3>
      <GroupList groups={county.ageBand} hiddenLabel={hidden} />

      <h3>{t('staffPatternsRecentRelease')}</h3>
      <GroupList groups={county.recentRelease} hiddenLabel={hidden} />

      <h3>{t('staffPatternsGoodSamaritan')}</h3>
      <h4 style={{ margin: '8px 0 4px', fontSize: '1rem' }}>{t('staffPatternsGsCalled911')}</h4>
      <GroupList groups={county.knewGoodSamaritanCalled911} hiddenLabel={hidden} />
      <h4 style={{ margin: '8px 0 4px', fontSize: '1rem' }}>{t('staffPatternsGsDidNotCall')}</h4>
      <GroupList groups={county.knewGoodSamaritanDidNotCall} hiddenLabel={hidden} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// SignInForm — module-level component (never defined inside Staff)
// ---------------------------------------------------------------------------

interface SignInFormProps {
  onSuccess: () => void
}

function SignInForm({ onSuccess }: SignInFormProps) {
  const { t } = useLanguage()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    setError(false)
    try {
      await signIn(email, password)
      onSuccess()
    } catch {
      setError(true)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className="page">
      <h1>{t('staffSignInTitle')}</h1>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '400px' }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span>{t('staffEmail')}</span>
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            autoComplete="email"
            style={{ fontSize: '1rem', padding: '10px', border: '2px solid var(--line)', borderRadius: 'var(--radius)' }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <span>{t('staffPassword')}</span>
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            autoComplete="current-password"
            style={{ fontSize: '1rem', padding: '10px', border: '2px solid var(--line)', borderRadius: 'var(--radius)' }}
          />
        </label>
        {error && (
          <p role="alert" className="note" style={{ color: 'red' }}>
            {t('staffSignInError')}
          </p>
        )}
        <div className="actions">
          <button type="submit" className="button button-primary" disabled={submitting}>
            {submitting ? t('staffSigningIn') : t('staffSignInButton')}
          </button>
        </div>
      </form>
    </section>
  )
}

// ---------------------------------------------------------------------------
// Staff page
// ---------------------------------------------------------------------------

export function Staff() {
  const { t } = useLanguage()
  const [authState, setAuthState] = useState<AuthState>('loading')

  // Dashboard data
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [recentReports, setRecentReports] = useState<Report[]>([])
  const [patternReports, setPatternReports] = useState<Report[]>([])
  const [zipMap, setZipMap] = useState<Map<string, string>>(new Map())
  const [areaMap, setAreaMap] = useState<Map<number, string>>(new Map())
  const [loadError, setLoadError] = useState(false)
  const [dataLoaded, setDataLoaded] = useState(false)

  async function checkStaff() {
    try {
      const staff = await isStaff()
      setAuthState(staff ? 'staff' : 'not_staff')
    } catch {
      setAuthState('not_staff')
    }
  }

  useEffect(() => {
    // Check existing session on mount
    void getSession()
      .then(session => {
        if (session) {
          setAuthState('signed_in_checking')
          void checkStaff()
        } else {
          setAuthState('signed_out')
        }
      })
      .catch(() => {
        setAuthState('signed_out')
      })

    // Subscribe to auth changes
    const unsubscribe = onAuthChange(session => {
      if (session) {
        setAuthState('signed_in_checking')
        void checkStaff()
      } else {
        setAuthState('signed_out')
      }
    })

    return unsubscribe
  }, [])

  async function loadDashboard() {
    setLoadError(false)
    try {
      const [zm, am, alertData, recent, patterns] = await Promise.all([
        getZipCodeMap(),
        getAreaMap(),
        getAlerts(),
        getRecentReports(7),
        getRecentReports(90),
      ])
      setZipMap(zm)
      setAreaMap(am)
      setAlerts(alertData)
      setRecentReports(recent)
      setPatternReports(patterns)
      setDataLoaded(true)
    } catch {
      setLoadError(true)
    }
  }

  async function refreshAlerts() {
    try {
      const alertData = await getAlerts()
      setAlerts(alertData)
    } catch {
      // non-critical; silently ignore
    }
  }

  async function handleAcknowledge(id: number) {
    await setAlertStatus(id, 'acknowledged')
    await refreshAlerts()
  }

  async function handleResolve(id: number) {
    await setAlertStatus(id, 'resolved')
    await refreshAlerts()
  }

  useEffect(() => {
    if (authState !== 'staff') return
    void loadDashboard()
    const unsub = subscribeToAlerts(() => void refreshAlerts())
    return unsub
  }, [authState])

  async function handleSignOut() {
    try {
      await signOut()
    } catch {
      // signOut failure is non-critical; auth state will update via onAuthChange
    }
  }

  if (authState === 'loading' || authState === 'signed_in_checking') {
    return (
      <section className="page">
        <p>{t('staffLoading')}</p>
      </section>
    )
  }

  if (authState === 'signed_out') {
    return <SignInForm onSuccess={() => { /* onAuthChange handles state update */ }} />
  }

  if (authState === 'not_staff') {
    return (
      <section className="page">
        <p>{t('staffNotAuthorized')}</p>
        <div className="actions">
          <button type="button" className="button" onClick={() => void handleSignOut()}>
            {t('staffSignOut')}
          </button>
        </div>
      </section>
    )
  }

  // authState === 'staff'
  return (
    <section className="page">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
        <h1>{t('staffDashboardTitle')}</h1>
        <button type="button" className="button" onClick={() => void handleSignOut()}>
          {t('staffSignOut')}
        </button>
      </div>

      {loadError && (
        <div>
          <p role="alert" className="note" style={{ color: 'red' }}>{t('staffLoadError')}</p>
          <div className="actions">
            <button type="button" className="button button-primary" onClick={() => void loadDashboard()}>
              {t('staffRetry')}
            </button>
          </div>
        </div>
      )}

      {!dataLoaded && !loadError && <p className="note">{t('staffLoading')}</p>}

      {dataLoaded && (
        <>
          <h2>{t('staffAlertsTitle')}</h2>
          {alerts.length === 0
            ? <p className="note">{t('staffNoAlerts')}</p>
            : alerts.map(alert => (
                <AlertCard
                  key={alert.id}
                  alert={alert}
                  zipMap={zipMap}
                  areaMap={areaMap}
                  maxCount={Math.max(...alerts.map(a => a.report_count))}
                  onAcknowledge={() => void handleAcknowledge(alert.id)}
                  onResolve={() => void handleResolve(alert.id)}
                  t={t}
                />
              ))
          }

          <h2>{t('staffReportsTitle')}</h2>
          <RecentReportsTable reports={recentReports} areaMap={areaMap} t={t} />

          <PatternsSection reports={patternReports} t={t} />
        </>
      )}
    </section>
  )
}
