import { useLanguage } from '../i18n'

// Placeholder. Built in Kiro: spec "staff-dashboard" (see docs/kiro-specs.md #2).
export function Staff() {
  const { t } = useLanguage()
  return (
    <section className="page">
      <h1>{t('staffTitle')}</h1>
      <p>{t('comingSoon')}</p>
    </section>
  )
}
