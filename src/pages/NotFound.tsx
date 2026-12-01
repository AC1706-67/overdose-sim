import { Link } from 'react-router'
import { useLanguage } from '../i18n'

export function NotFound() {
  const { t } = useLanguage()
  return (
    <section className="page">
      <h1>{t('notFoundTitle')}</h1>
      <Link to="/" className="button">
        {t('notFoundHome')}
      </Link>
    </section>
  )
}
