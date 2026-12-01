import { useLanguage } from '../i18n'

// Placeholder. Built in Kiro: spec "trends-meter" (see docs/kiro-specs.md #3).
export function Trends() {
  const { t } = useLanguage()
  return (
    <section className="page">
      <h1>{t('trendsTitle')}</h1>
      <p>{t('comingSoon')}</p>
    </section>
  )
}
