// Every string the public sees, in English and Spanish.
// The chosen language lives in memory only. Nothing is saved on the phone.

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'en' | 'es'

const en = {
  appName: 'Overdose SIM',
  appTagline: 'Street Impact Meter',
  skipToContent: 'Skip to content',
  switchLanguage: 'Español',
  switchLanguageLabel: 'Cambiar a español',

  emergency: 'Overdose happening now? Call 911 first.',
  emergencyCall: 'Call 911',

  navHome: 'Home',
  navReport: 'Report',
  navTrends: 'Trends',
  navStaff: 'Staff',

  homeTitle: 'Report an overdose. Stay anonymous.',
  homeIntro:
    'Tell us an overdose happened in your area. It takes about 30 seconds. Outreach teams use the reports to bring naloxone and help where it is needed most.',
  homeReportButton: 'Report an overdose',
  homeTrendsButton: 'See weekly trends',
  homeNeverTitle: 'What we never collect',
  homeNever1: 'Your name, phone number, or email',
  homeNever2: 'Your exact location or GPS',
  homeNever3: 'Anything you type. Every answer is a tap.',
  homeNever4: 'The exact time. We round it to the hour.',
  homeNotEmergency: 'This is not an emergency service. If someone is not breathing, call 911.',

  reportTitle: 'Report an overdose',
  trendsTitle: 'Weekly trends',
  staffTitle: 'Staff',
  comingSoon: 'This page is being built.',

  notFoundTitle: 'Page not found',
  notFoundHome: 'Go to the home page',
}

export type StringKey = keyof typeof en

const es: Record<StringKey, string> = {
  appName: 'Overdose SIM',
  appTagline: 'Medidor de Impacto en la Calle',
  skipToContent: 'Ir al contenido',
  switchLanguage: 'English',
  switchLanguageLabel: 'Switch to English',

  emergency: '¿Está pasando una sobredosis? Llame al 911 primero.',
  emergencyCall: 'Llamar al 911',

  navHome: 'Inicio',
  navReport: 'Reportar',
  navTrends: 'Tendencias',
  navStaff: 'Personal',

  homeTitle: 'Reporte una sobredosis. Sin dar su nombre.',
  homeIntro:
    'Díganos que hubo una sobredosis en su área. Toma unos 30 segundos. Los equipos de alcance usan los reportes para llevar naloxona y ayuda a donde más se necesita.',
  homeReportButton: 'Reportar una sobredosis',
  homeTrendsButton: 'Ver tendencias semanales',
  homeNeverTitle: 'Lo que nunca recopilamos',
  homeNever1: 'Su nombre, teléfono o correo electrónico',
  homeNever2: 'Su ubicación exacta o GPS',
  homeNever3: 'Nada que usted escriba. Cada respuesta es un toque.',
  homeNever4: 'La hora exacta. La redondeamos a la hora.',
  homeNotEmergency: 'Esto no es un servicio de emergencia. Si alguien no respira, llame al 911.',

  reportTitle: 'Reportar una sobredosis',
  trendsTitle: 'Tendencias semanales',
  staffTitle: 'Personal',
  comingSoon: 'Esta página está en construcción.',

  notFoundTitle: 'Página no encontrada',
  notFoundHome: 'Ir a la página de inicio',
}

const strings: Record<Lang, Record<StringKey, string>> = { en, es }

interface LanguageContextValue {
  lang: Lang
  setLang: (lang: Lang) => void
  t: (key: StringKey) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

function browserLang(): Lang {
  if (typeof navigator !== 'undefined' && navigator.language.toLowerCase().startsWith('es')) return 'es'
  return 'en'
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(browserLang)
  const value = useMemo<LanguageContextValue>(
    () => ({ lang, setLang, t: (key) => strings[lang][key] }),
    [lang],
  )
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used inside <LanguageProvider>')
  return ctx
}
