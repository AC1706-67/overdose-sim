import { useEffect } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useLanguage } from '../i18n'
import { EmergencyBanner } from './EmergencyBanner'

export function Layout() {
  const { lang, setLang, t } = useLanguage()

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  return (
    <>
      <a className="skip-link" href="#main">
        {t('skipToContent')}
      </a>
      <EmergencyBanner />
      <header className="site-header">
        <NavLink to="/" className="brand">
          <span className="brand-name">{t('appName')}</span>
          <span className="brand-tagline">{t('appTagline')}</span>
        </NavLink>
        <button
          type="button"
          className="lang-toggle"
          aria-label={t('switchLanguageLabel')}
          onClick={() => setLang(lang === 'en' ? 'es' : 'en')}
        >
          {t('switchLanguage')}
        </button>
      </header>
      <nav className="site-nav" aria-label="Main">
        <NavLink to="/" end>
          {t('navHome')}
        </NavLink>
        <NavLink to="/report">{t('navReport')}</NavLink>
        <NavLink to="/trends">{t('navTrends')}</NavLink>
        <NavLink to="/staff">{t('navStaff')}</NavLink>
      </nav>
      <main id="main">
        <Outlet />
      </main>
    </>
  )
}
