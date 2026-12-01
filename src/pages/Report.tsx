import { useLanguage } from '../i18n'

// Placeholder. Built in Kiro: spec "report-flow" (see docs/kiro-specs.md #1).
export function Report() {
  const { t } = useLanguage()
  return (
    <section className="page">
      <h1>{t('reportTitle')}</h1>
      <p>{t('comingSoon')}</p>
    </section>
  )
}
