import { Link } from 'react-router'
import { useLanguage } from '../i18n'

export function Home() {
  const { t } = useLanguage()
  return (
    <section className="page">
      <h1>{t('homeTitle')}</h1>
      <p className="lead">{t('homeIntro')}</p>

      <div className="actions">
        <Link to="/report" className="button button-primary">
          {t('homeReportButton')}
        </Link>
        <Link to="/trends" className="button">
          {t('homeTrendsButton')}
        </Link>
      </div>

      <h2>{t('homeNeverTitle')}</h2>
      <ul className="never-list">
        <li>{t('homeNever1')}</li>
        <li>{t('homeNever2')}</li>
        <li>{t('homeNever3')}</li>
        <li>{t('homeNever4')}</li>
      </ul>

      <p className="note">{t('homeNotEmergency')}</p>
    </section>
  )
}
