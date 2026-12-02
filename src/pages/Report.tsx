import { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useLanguage } from '../i18n'
import { getZipCodes, getAreas, submitReport, RateLimitedError } from '../lib/api'
import type { ZipCode, Area } from '../lib/types'
import type {
  AgeBand,
  NaloxoneDoses,
  NaloxoneSource,
  No911Reason,
  OccurredWindow,
  RecentRelease,
  ReportOutcome,
  ReporterType,
  ReportSetting,
  SubstanceType,
  YesNoUnknown,
  NewReport,
} from '../lib/types'

// ---------------------------------------------------------------------------
// StepWrapper — module-level so React never sees it as a new type on re-render
// ---------------------------------------------------------------------------

interface StepWrapperProps {
  pct: number
  showBack: boolean
  onBack: () => void
  backLabel: string
  stepLabel: string
  children: React.ReactNode
}

function StepWrapper({ pct, showBack, onBack, backLabel, stepLabel, children }: StepWrapperProps) {
  return (
    <section className="page">
      <progress
        value={pct}
        max={1}
        aria-label={stepLabel}
        style={{ width: '100%', marginBottom: '8px' }}
      />
      <p className="note" aria-hidden="true">
        {stepLabel}
      </p>
      {showBack && (
        <button type="button" className="button" onClick={onBack}>
          {backLabel}
        </button>
      )}
      {children}
    </section>
  )
}



// ---------------------------------------------------------------------------
// Step sequence model
// ---------------------------------------------------------------------------

export type StepName =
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

// ---------------------------------------------------------------------------
// ReportDraft — lives in React useState; never written to storage
// ---------------------------------------------------------------------------

export interface ReportDraft {
  zip?: string
  area_id?: number | null
  /** Loaded from getAreas(); drives 'area' step inclusion */
  areas?: Area[]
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

// ---------------------------------------------------------------------------
// Pure logic functions
// ---------------------------------------------------------------------------

/**
 * Returns the ordered list of steps the reporter will see, given the current
 * draft. Deterministic: same draft in, same list out.
 */
export function stepSequence(draft: ReportDraft): StepName[] {
  const steps: StepName[] = ['zip']

  // Include 'area' only when the loaded area list is non-empty
  if (draft.areas && draft.areas.length > 0) {
    steps.push('area')
  }

  // Core questions
  steps.push('occurred', 'substance', 'setting', 'naloxone_used')

  // Naloxone detail branch
  if (draft.naloxone_used === 'yes') {
    steps.push('naloxone_doses', 'naloxone_source')
  }

  steps.push('ems_called')

  // 911 follow-up branch
  if (draft.ems_called === 'yes') {
    steps.push('police_present')
  } else if (draft.ems_called === 'no') {
    steps.push('no_911_reason')
  }
  // 'unknown' or undefined: skip both follow-up steps

  steps.push('outcome', 'reporter')

  // Optional section — always included; reporter can skip via optional_intro
  steps.push('optional_intro', 'age_band', 'recent_release', 'knows_good_samaritan')

  steps.push('thankyou')

  return steps
}

/**
 * Maps a ReportDraft to a NewReport ready for submitReport().
 * - Fields whose types include 'unknown' default to 'unknown' when unanswered.
 * - Fields whose types do not include 'unknown' (occurred) are omitted when
 *   unanswered — the database will apply its column default.
 * - area_id is null (never undefined) when not set.
 * - reporter defaults to 'prefer_not_to_say', never 'witness'.
 */
export function draftToReport(draft: ReportDraft): NewReport {
  const report: NewReport = {
    zip: draft.zip ?? '',
    area_id: draft.area_id ?? null,
    // occurred has no 'unknown' value; omit when unanswered so the DB default applies
    ...(draft.occurred !== undefined ? { occurred: draft.occurred } : {}),
    substance: draft.substance ?? 'unknown',
    setting: draft.setting ?? 'unknown',
    naloxone_used: draft.naloxone_used ?? 'unknown',
    naloxone_doses: draft.naloxone_doses ?? 'unknown',
    naloxone_source: draft.naloxone_source ?? 'unknown',
    ems_called: draft.ems_called ?? 'unknown',
    police_present: draft.police_present ?? 'unknown',
    no_911_reason: draft.no_911_reason ?? 'unknown',
    outcome: draft.outcome ?? 'unknown',
    reporter: draft.reporter ?? 'prefer_not_to_say',
    age_band: draft.age_band ?? 'unknown',
    recent_release: draft.recent_release ?? 'unknown',
    knows_good_samaritan: draft.knows_good_samaritan ?? 'unknown',
  }
  return report
}

/**
 * Returns the progress fraction for a given step index within a sequence.
 * 'thankyou' is excluded from the denominator so the bar fills to 100% on
 * the last real question. Returns a value in [0, 1).
 */
export function progress(sequence: StepName[], stepIndex: number): number {
  const total = sequence.indexOf('thankyou') // number of real steps before thankyou
  if (total <= 0) return 0
  return stepIndex / total
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export function Report() {
  const { t } = useLanguage()

  // Core state — lives only in React memory, never written to storage
  const [draft, setDraft] = useState<ReportDraft>({})
  const [stepIndex, setStepIndex] = useState(0)

  // ZIP code list loaded once on mount; useRef so updates don't trigger re-renders
  const zipCodesRef = useRef<ZipCode[]>([])
  const [zipLoadError, setZipLoadError] = useState(false)

  // Submission state
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState(false)
  const [rateLimited, setRateLimited] = useState(false)
  const navigate = useNavigate()

  // ZIP step local state
  const [zipInput, setZipInput] = useState('')
  const [zipError, setZipError] = useState(false)

  // Computed from draft on every render
  const sequence = stepSequence(draft)
  const currentStep = sequence[stepIndex] ?? 'zip'
  const pct = progress(sequence, stepIndex)
  const stepNumber = stepIndex + 1
  const totalSteps = sequence.indexOf('thankyou')

  // Load ZIP codes once on mount
  useEffect(() => {
    void loadZipCodes()
  }, [])

  // Move keyboard focus to the new step's heading whenever the step changes.
  // Skipped on first load so the page does not steal focus.
  const previousStepIndex = useRef(stepIndex)
  useEffect(() => {
    if (previousStepIndex.current === stepIndex) return
    previousStepIndex.current = stepIndex
    const heading = document.querySelector<HTMLElement>('main h1')
    if (heading) {
      heading.setAttribute('tabindex', '-1')
      heading.focus()
    }
  }, [stepIndex])

  async function loadZipCodes() {
    try {
      const codes = await getZipCodes()
      zipCodesRef.current = codes
      setZipLoadError(false)
    } catch {
      setZipLoadError(true)
    }
  }

  // Advance to the next step, merging updates into the draft
  function advance(updates: Partial<ReportDraft>) {
    setDraft(prev => ({ ...prev, ...updates }))
    setStepIndex(i => i + 1)
  }

  // Go back one step
  function goBack() {
    setStepIndex(i => Math.max(0, i - 1))
  }

  async function submitDraft(extraUpdates: Partial<ReportDraft> = {}) {
    const finalDraft = { ...draft, ...extraUpdates }
    const report = draftToReport(finalDraft)
    setSubmitting(true)
    setSubmitError(false)
    setRateLimited(false)
    try {
      await submitReport(report)   // NEVER chain .select() here
      setDraft(finalDraft)
      // Navigate to thankyou by jumping to the last step in the sequence
      const seq = stepSequence(finalDraft)
      setStepIndex(seq.indexOf('thankyou'))
    } catch (err) {
      if (err instanceof RateLimitedError) setRateLimited(true)
      else setSubmitError(true)
    } finally {
      setSubmitting(false)
    }
  }

  // Handle ZIP "Next" — load areas then advance
  async function handleZipNext() {
    const zip = zipInput
    let areas: Area[] = []
    try {
      areas = await getAreas(zip)
    } catch (err) {
      // If getAreas fails, treat as empty list (no area step)
      console.error('getAreas failed:', err)
      areas = []
    }
    advance({ zip, areas, area_id: null })
  }

  // Find the ZipCode object matching the current 5-digit input
  const matchedZip =
    zipInput.length === 5 ? zipCodesRef.current.find(z => z.zip === zipInput) : undefined

  // Update zip error as user types
  function handleZipChange(value: string) {
    const digits = value.replace(/\D/g, '')
    setZipInput(digits)
    if (digits.length === 5) {
      const match = zipCodesRef.current.find(z => z.zip === digits)
      setZipError(!match)
    } else {
      setZipError(false)
    }
  }

  // Computed wrapper props — passed to the module-level StepWrapper on every render
  const stepLabel = `${t('reportStep')} ${stepNumber} ${t('reportStepOf')} ${totalSteps}`
  const wrapperProps = {
    pct,
    showBack: stepIndex > 0 && currentStep !== 'thankyou',
    onBack: goBack,
    backLabel: t('reportBack'),
    stepLabel,
  }

  // ---------------------------------------------------------------------------
  // ZIP load error screen
  // ---------------------------------------------------------------------------

  if (zipLoadError) {
    return (
      <section className="page">
        <h1>{t('reportTitle')}</h1>
        <p>{t('reportServiceUnavailable')}</p>
        <div className="actions">
          <button type="button" className="button button-primary" onClick={() => void loadZipCodes()}>
            {t('reportRetry')}
          </button>
        </div>
      </section>
    )
  }

  // ---------------------------------------------------------------------------
  // Step rendering
  // ---------------------------------------------------------------------------

  // Guard: if stepIndex is out of bounds, reset to ZIP step
  if (stepIndex < 0 || stepIndex >= sequence.length) {
    setStepIndex(0)
    return null
  }

  switch (currentStep) {
    case 'zip':
      return (
        <StepWrapper {...wrapperProps}>
          <form
            onSubmit={e => {
              e.preventDefault()
              void handleZipNext()
            }}
          >
            <h1>{t('reportZipQuestion')}</h1>
            <label htmlFor="zip-input" className="field-label">
              {t('reportZipLabel')}
            </label>
            <input
              id="zip-input"
              type="tel"
              inputMode="numeric"
              pattern="[0-9]{5}"
              maxLength={5}
              value={zipInput}
              onChange={e => handleZipChange(e.target.value)}
              placeholder={t('reportZipPlaceholder')}
              className="field field-zip"
            />
            {matchedZip && <p className="note">{matchedZip.label}</p>}
            {zipError && (
              <p role="alert" className="note error">
                {t('reportZipError')}
              </p>
            )}
            <div className="actions">
              <button
                type="submit"
                className="button button-primary"
                disabled={!matchedZip}
              >
                {t('reportZipNext')}
              </button>
            </div>
          </form>
        </StepWrapper>
      )

    case 'area':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportAreaQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button button-primary" onClick={() => advance({ area_id: null })}>
              {t('reportAreaSkip')}
            </button>
            {draft.areas?.map(area => (
              <button
                key={area.id}
                type="button"
                className="button"
                onClick={() => advance({ area_id: area.id })}
              >
                {area.name}
              </button>
            ))}
          </div>
        </StepWrapper>
      )

    case 'occurred':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportOccurredQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ occurred: 'within_hour' })}>
              {t('reportOccurredWithinHour')}
            </button>
            <button type="button" className="button" onClick={() => advance({ occurred: 'today' })}>
              {t('reportOccurredToday')}
            </button>
            <button type="button" className="button" onClick={() => advance({ occurred: 'past_week' })}>
              {t('reportOccurredPastWeek')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'substance':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportSubstanceQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ substance: 'opioid' })}>
              {t('reportSubstanceOpioid')}
            </button>
            <button type="button" className="button" onClick={() => advance({ substance: 'stimulant' })}>
              {t('reportSubstanceStimulant')}
            </button>
            <button type="button" className="button" onClick={() => advance({ substance: 'mixed' })}>
              {t('reportSubstanceMixed')}
            </button>
            <button type="button" className="button" onClick={() => advance({ substance: 'other' })}>
              {t('reportSubstanceOther')}
            </button>
            <button type="button" className="button" onClick={() => advance({ substance: 'unknown' })}>
              {t('reportSubstanceUnknown')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'setting':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportSettingQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ setting: 'home' })}>
              {t('reportSettingHome')}
            </button>
            <button type="button" className="button" onClick={() => advance({ setting: 'outdoors' })}>
              {t('reportSettingOutdoors')}
            </button>
            <button type="button" className="button" onClick={() => advance({ setting: 'vehicle' })}>
              {t('reportSettingVehicle')}
            </button>
            <button type="button" className="button" onClick={() => advance({ setting: 'shelter' })}>
              {t('reportSettingShelter')}
            </button>
            <button type="button" className="button" onClick={() => advance({ setting: 'business' })}>
              {t('reportSettingBusiness')}
            </button>
            <button type="button" className="button" onClick={() => advance({ setting: 'other' })}>
              {t('reportSettingOther')}
            </button>
            <button type="button" className="button" onClick={() => advance({ setting: 'unknown' })}>
              {t('reportSettingUnknown')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'naloxone_used':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportNaloxoneUsedQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ naloxone_used: 'yes' })}>
              {t('reportYes')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_used: 'no' })}>
              {t('reportNo')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_used: 'unknown' })}>
              {t('reportNotSure')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'naloxone_doses':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportNaloxoneDosesQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ naloxone_doses: 'one' })}>
              {t('reportNaloxoneDosesOne')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_doses: 'two' })}>
              {t('reportNaloxoneDosesTwo')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_doses: 'three_plus' })}>
              {t('reportNaloxoneDosesThreePlus')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_doses: 'unknown' })}>
              {t('reportNaloxoneDosesUnknown')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'naloxone_source':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportNaloxoneSourceQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ naloxone_source: 'raep' })}>
              {t('reportNaloxoneSourceRaep')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_source: 'pharmacy' })}>
              {t('reportNaloxoneSourcePharmacy')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_source: 'vending_box' })}>
              {t('reportNaloxoneSourceVendingBox')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_source: 'friend_family' })}>
              {t('reportNaloxoneSourceFriendFamily')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_source: 'other' })}>
              {t('reportNaloxoneSourceOther')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_source: 'not_applicable' })}>
              {t('reportNaloxoneSourceNa')}
            </button>
            <button type="button" className="button" onClick={() => advance({ naloxone_source: 'unknown' })}>
              {t('reportNaloxoneSourceUnknown')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'ems_called':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportEmsQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ ems_called: 'yes' })}>
              {t('reportYes')}
            </button>
            <button type="button" className="button" onClick={() => advance({ ems_called: 'no' })}>
              {t('reportNo')}
            </button>
            <button type="button" className="button" onClick={() => advance({ ems_called: 'unknown' })}>
              {t('reportNotSure')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'police_present':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportPolicePresentQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ police_present: 'yes' })}>
              {t('reportYes')}
            </button>
            <button type="button" className="button" onClick={() => advance({ police_present: 'no' })}>
              {t('reportNo')}
            </button>
            <button type="button" className="button" onClick={() => advance({ police_present: 'unknown' })}>
              {t('reportNotSure')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'no_911_reason':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportNo911Question')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ no_911_reason: 'fear_of_police' })}>
              {t('reportNo911FearPolice')}
            </button>
            <button type="button" className="button" onClick={() => advance({ no_911_reason: 'handled_it' })}>
              {t('reportNo911HandledIt')}
            </button>
            <button type="button" className="button" onClick={() => advance({ no_911_reason: 'no_phone' })}>
              {t('reportNo911NoPhone')}
            </button>
            <button type="button" className="button" onClick={() => advance({ no_911_reason: 'other' })}>
              {t('reportNo911Other')}
            </button>
            <button type="button" className="button" onClick={() => advance({ no_911_reason: 'not_applicable' })}>
              {t('reportNo911Na')}
            </button>
            <button type="button" className="button" onClick={() => advance({ no_911_reason: 'unknown' })}>
              {t('reportNo911Unknown')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'outcome':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportOutcomeQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ outcome: 'survived' })}>
              {t('reportOutcomeSurvived')}
            </button>
            <button type="button" className="button" onClick={() => advance({ outcome: 'died' })}>
              {t('reportOutcomeDied')}
            </button>
            <button type="button" className="button" onClick={() => advance({ outcome: 'unknown' })}>
              {t('reportOutcomeUnknown')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'reporter':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportReporterQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ reporter: 'witness' })}>
              {t('reportReporterWitness')}
            </button>
            <button type="button" className="button" onClick={() => advance({ reporter: 'self' })}>
              {t('reportReporterSelf')}
            </button>
            <button type="button" className="button" onClick={() => advance({ reporter: 'outreach' })}>
              {t('reportReporterOutreach')}
            </button>
            <button type="button" className="button" onClick={() => advance({ reporter: 'other' })}>
              {t('reportReporterOther')}
            </button>
            <button type="button" className="button" onClick={() => advance({ reporter: 'prefer_not_to_say' })}>
              {t('reportReporterPreferNotToSay')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'optional_intro':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportOptionalTitle')}</h1>
          <p className="lead">{t('reportOptionalBody')}</p>
          <div className="actions">
            <button type="button" className="button button-primary" disabled={submitting} onClick={() => void submitDraft()}>
              {t('reportSkipSend')}
            </button>
            <button type="button" className="button" onClick={() => advance({})}>
              {t('reportOptionalMore')}
            </button>
          </div>
          <p className="note" aria-live="polite">{submitting ? t('reportSending') : ''}</p>
          {(submitError || rateLimited) && (
            <p role="alert" className="note error">{rateLimited ? t('reportRateLimited') : t('reportError')}</p>
          )}
        </StepWrapper>
      )

    case 'age_band':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportAgeBandQuestion')}</h1>
          <p className="note">{t('reportAgeBandNote')}</p>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ age_band: 'under_18' })}>
              {t('reportAgeBandUnder18')}
            </button>
            <button type="button" className="button" onClick={() => advance({ age_band: '18_24' })}>
              {t('reportAgeBandYouth')}
            </button>
            <button type="button" className="button" onClick={() => advance({ age_band: '25_34' })}>
              {t('reportAgeBandYoungAdult')}
            </button>
            <button type="button" className="button" onClick={() => advance({ age_band: '35_54' })}>
              {t('reportAgeBandAdult')}
            </button>
            <button type="button" className="button" onClick={() => advance({ age_band: '55_plus' })}>
              {t('reportAgeBand55Plus')}
            </button>
            <button type="button" className="button" onClick={() => advance({ age_band: 'unknown' })}>
              {t('reportAgeBandUnknown')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'recent_release':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportRecentReleaseQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" onClick={() => advance({ recent_release: 'jail_prison' })}>
              {t('reportRecentReleaseJailPrison')}
            </button>
            <button type="button" className="button" onClick={() => advance({ recent_release: 'detox' })}>
              {t('reportRecentReleaseDetox')}
            </button>
            <button type="button" className="button" onClick={() => advance({ recent_release: 'treatment' })}>
              {t('reportRecentReleaseTreatment')}
            </button>
            <button type="button" className="button" onClick={() => advance({ recent_release: 'none' })}>
              {t('reportRecentReleaseNone')}
            </button>
            <button type="button" className="button" onClick={() => advance({ recent_release: 'unknown' })}>
              {t('reportRecentReleaseUnknown')}
            </button>
          </div>
        </StepWrapper>
      )

    case 'knows_good_samaritan':
      return (
        <StepWrapper {...wrapperProps}>
          <h1>{t('reportGsQuestion')}</h1>
          <div className="actions">
            <button type="button" className="button" disabled={submitting}
              onClick={() => void submitDraft({ knows_good_samaritan: 'yes' })}>
              {t('reportYes')}
            </button>
            <button type="button" className="button" disabled={submitting}
              onClick={() => void submitDraft({ knows_good_samaritan: 'no' })}>
              {t('reportNo')}
            </button>
            <button type="button" className="button" disabled={submitting}
              onClick={() => void submitDraft({ knows_good_samaritan: 'unknown' })}>
              {t('reportNotSure')}
            </button>
          </div>
          <p className="note" aria-live="polite">{submitting ? t('reportSending') : ''}</p>
          {(submitError || rateLimited) && (
            <>
              <p role="alert" className="note error">{rateLimited ? t('reportRateLimited') : t('reportError')}</p>
              <div className="actions">
                <button type="button" className="button button-primary"
                  onClick={() => void submitDraft()}>
                  {t('reportRetry')}
                </button>
              </div>
            </>
          )}
        </StepWrapper>
      )

    case 'thankyou':
      return (
        <section className="page">
          <h1>{t('reportThanksTitle')}</h1>
          <p className="lead">{t('reportThanksBody')}</p>

          <h2>{t('reportThanksNaloxoneTitle')}</h2>
          <p>{t('reportThanksNaloxoneBody')}</p>
          <p>
            <a
              className="link-block"
              href="https://recoveryallianceelpaso.org"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('reportThanksNaloxoneLink')}
            </a>
          </p>

          <h2>{t('gsCatTitle')}</h2>
          <p>{t('gsCatBody')}</p>
          <p className="note">{t('gsCatDisclaimer')}</p>
          <p>
            <a
              className="link-block"
              href="https://statutes.capitol.texas.gov/Docs/HS/htm/HS.481.htm#481.1151"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('gsCatLinkLabel')}
            </a>
          </p>

          <div className="actions">
            <button
              type="button"
              className="button button-primary"
              onClick={() => {
                setDraft({})
                setStepIndex(0)
                setZipInput('')
                void navigate('/')
              }}
            >
              {t('reportDone')}
            </button>
          </div>
        </section>
      )

    default:
      return null
  }
}
