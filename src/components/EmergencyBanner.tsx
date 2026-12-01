import { useLanguage } from '../i18n'

/** Shown on every page. Reporting never replaces calling 911. */
export function EmergencyBanner() {
  const { t } = useLanguage()
  return (
    <div className="emergency" role="note">
      <span>{t('emergency')}</span>
      <a className="emergency-call" href="tel:911">
        {t('emergencyCall')}
      </a>
    </div>
  )
}
