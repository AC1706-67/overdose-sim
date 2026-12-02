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

  // Report flow — progress / navigation
  reportBack: 'Back',
  reportSkipSend: 'Skip and send',
  reportOptionalMore: 'Answer a few more questions',
  reportStep: 'Step',
  reportStepOf: 'of',
  reportServiceUnavailable: 'Service is temporarily unavailable. Please try again.',

  // Report flow — ZIP step
  reportZipQuestion: 'What ZIP code did this happen in?',
  reportZipPlaceholder: '5-digit ZIP',
  reportZipNext: 'Next',
  reportZipError: 'That ZIP code is not in our service area.',

  // Report flow — area step
  reportAreaQuestion: 'Which neighborhood?',
  reportAreaSkip: 'Skip — not sure',

  // Report flow — occurred step
  reportOccurredQuestion: 'When did this happen?',
  reportOccurredWithinHour: 'Within the last hour',
  reportOccurredToday: 'Earlier today',
  reportOccurredPastWeek: 'In the past week',

  // Report flow — substance step
  reportSubstanceQuestion: 'What substance was involved?',
  reportSubstanceOpioid: 'Opioid (heroin, fentanyl, pills)',
  reportSubstanceStimulant: 'Stimulant (meth, cocaine)',
  reportSubstanceMixed: 'More than one',
  reportSubstanceOther: 'Other',
  reportSubstanceUnknown: 'Not sure',

  // Report flow — setting step
  reportSettingQuestion: 'Where did it happen?',
  reportSettingHome: 'Home',
  reportSettingOutdoors: 'Outdoors',
  reportSettingVehicle: 'In a vehicle',
  reportSettingShelter: 'Shelter or encampment',
  reportSettingBusiness: 'Business or public building',
  reportSettingOther: 'Other',
  reportSettingUnknown: 'Not sure',

  // Report flow — shared yes/no/not-sure
  reportYes: 'Yes',
  reportNo: 'No',
  reportNotSure: 'Not sure',

  // Report flow — naloxone used step
  reportNaloxoneUsedQuestion: 'Was naloxone (Narcan) given?',

  // Report flow — naloxone doses step
  reportNaloxoneDosesQuestion: 'How many doses were given?',
  reportNaloxoneDosesOne: 'One',
  reportNaloxoneDosesTwo: 'Two',
  reportNaloxoneDosesThreePlus: 'Three or more',
  reportNaloxoneDosesUnknown: 'Not sure',

  // Report flow — naloxone source step
  reportNaloxoneSourceQuestion: 'Where did the naloxone come from?',
  reportNaloxoneSourceRaep: 'Recovery Alliance El Paso (RAEP)',
  reportNaloxoneSourcePharmacy: 'Pharmacy',
  reportNaloxoneSourceVendingBox: 'Vending machine or box',
  reportNaloxoneSourceFriendFamily: 'Friend or family',
  reportNaloxoneSourceOther: 'Other',
  reportNaloxoneSourceNa: 'Not applicable',
  reportNaloxoneSourceUnknown: 'Not sure',

  // Report flow — EMS called step
  reportEmsQuestion: 'Was 911 called?',

  // Report flow — police present step
  reportPolicePresentQuestion: 'Did police show up?',

  // Report flow — no-911 reason step
  reportNo911Question: 'Why was 911 not called?',
  reportNo911FearPolice: 'Fear of police',
  reportNo911HandledIt: 'We handled it ourselves',
  reportNo911NoPhone: 'No phone available',
  reportNo911Other: 'Other reason',
  reportNo911Na: 'Not applicable',
  reportNo911Unknown: 'Not sure',

  // Report flow — outcome step
  reportOutcomeQuestion: 'What happened to the person who overdosed?',
  reportOutcomeSurvived: 'They survived',
  reportOutcomeDied: 'They died',
  reportOutcomeUnknown: 'Not sure',

  // Report flow — reporter step (5 choices, no "Not sure")
  reportReporterQuestion: 'How are you connected to this?',
  reportReporterWitness: 'I witnessed it',
  reportReporterSelf: 'It happened to me',
  reportReporterOutreach: 'I am an outreach worker',
  reportReporterOther: 'Other',
  reportReporterPreferNotToSay: 'Prefer not to say',

  // Report flow — optional intro
  reportOptionalTitle: 'A few more questions',
  reportOptionalBody: 'These are optional. Tap "Skip and send" to send your report now.',

  // Report flow — age band step
  reportAgeBandQuestion: 'About how old was the person who overdosed?',
  reportAgeBandNote: 'Best guess is fine.',
  reportAgeBandUnder18: 'Under 18',
  reportAgeBandYouth: '18 – 24',
  reportAgeBandYoungAdult: '25 – 34',
  reportAgeBandAdult: '35 – 54',
  reportAgeBand55Plus: '55 or older',
  reportAgeBandUnknown: 'Not sure',

  // Report flow — recent release step
  reportRecentReleaseQuestion: 'In the last 2 weeks, was the person recently out of jail, detox, or treatment?',
  reportRecentReleaseJailPrison: 'Out of jail or prison',
  reportRecentReleaseDetox: 'Out of detox',
  reportRecentReleaseTreatment: 'Out of treatment',
  reportRecentReleaseNone: 'None of these',
  reportRecentReleaseUnknown: 'Not sure',

  // Report flow — Good Samaritan awareness step
  reportGsQuestion: 'Before today, did you know Texas law gives some protection to people who call 911 for an overdose?',

  // Report flow — submission states
  reportSending: 'Sending\u2026',
  reportError: 'Something went wrong. Please try again.',
  reportRateLimited: 'Too many reports from this area right now. Please try again later. If someone needs help, call 911.',
  reportZipLabel: 'ZIP code',
  reportRetry: 'Try again',

  // Report flow — thank-you screen
  reportThanksTitle: 'Thank you for reporting.',
  reportThanksBody: 'Your report helps outreach teams bring naloxone and support to where it is needed most.',
  reportThanksNaloxoneTitle: 'Get free naloxone',
  reportThanksNaloxoneBody: 'Recovery Alliance El Paso (RAEP) offers free naloxone kits.',
  reportThanksNaloxoneLink: 'Visit RAEP',
  gsCatTitle: 'Texas Good Samaritan Law',
  gsCatBody: 'The Jessica Sosa Act may protect the first person who calls 911 — and the person who overdosed — from some drug possession charges. It applies only under specific conditions and does not cover all offenses. It is not a guarantee.',
  gsCatDisclaimer: 'This is not legal advice.',
  gsCatLinkLabel: 'Read the Texas law',
  reportDone: 'Done',

  // Staff dashboard — authentication
  staffSignInTitle: 'Staff Sign In',
  staffEmail: 'Email',
  staffPassword: 'Password',
  staffSignInButton: 'Sign in',
  staffSignInError: 'Sign-in failed. Check your email and password.',
  staffSignOut: 'Sign out',
  staffNotAuthorized: "You don't have access to this page.",
  staffSigningIn: 'Signing in\u2026',

  // Staff dashboard — layout headings
  staffDashboardTitle: 'Staff Dashboard',
  staffAlertsTitle: 'Live Alerts',
  staffReportsTitle: 'Recent Reports (7 days)',
  staffPatternsTitle: 'Patterns (90 days)',

  // Staff dashboard — alerts panel
  staffNoAlerts: 'No active alerts',
  staffAlertZip: 'ZIP',
  staffAlertNeighborhood: 'Neighborhood',
  staffAlertCount: 'Reports',
  staffAlertOpened: 'Opened',
  staffAlertAcknowledge: 'Acknowledge',
  staffAlertResolve: 'Resolve',
  staffAlertStatusOpen: 'Open',
  staffAlertStatusAcknowledged: 'Acknowledged',
  staffHoursAgo: 'hours ago',
  staffMinutesAgo: 'minutes ago',
  staffDaysAgo: 'days ago',
  staffJustNow: 'Just now',

  // Staff dashboard — recent reports table headers
  staffReportTime: 'Time',
  staffReportZip: 'ZIP',
  staffReportNeighborhood: 'Neighborhood',
  staffReportSubstance: 'Substance',
  staffReportNaloxone: 'Naloxone',
  staffReport911: '911',
  staffReportOutcome: 'Outcome',
  staffReportNone: '\u2014',

  // Staff dashboard — patterns section headings
  staffPatternsDayOfWeek: 'By day of week',
  staffPatternsTimeOfDay: 'By time of day',
  staffPatternsPartOfMonth: 'By part of month',
  staffPatternsEms: '911 called',
  staffPatternsPolice: 'Police present (when 911 called)',
  staffPatternsNo911: 'Why 911 was not called',
  staffPatternsNaloxoneSource: 'Where naloxone came from',
  staffPatternsNaloxoneDoses: 'Naloxone doses given',
  staffPatternsAgeBand: 'Age of person who overdosed (county-wide)',
  staffPatternsRecentRelease: 'Recent release from jail, detox, or treatment (county-wide)',
  staffPatternsGoodSamaritan: 'Knew about Good Samaritan law (county-wide)',
  staffPatternsGsCalled911: 'Among those who called 911',
  staffPatternsGsDidNotCall: 'Among those who did not call 911',
  staffPatternsHidden: 'Fewer than 3, hidden',
  staffPatternsTimeNote: 'Based on reports filed within the hour or same day only.',

  // Staff dashboard — day-of-week labels
  staffDaySun: 'Sunday',
  staffDayMon: 'Monday',
  staffDayTue: 'Tuesday',
  staffDayWed: 'Wednesday',
  staffDayThu: 'Thursday',
  staffDayFri: 'Friday',
  staffDaySat: 'Saturday',

  // Staff dashboard — time-of-day labels
  staffTimeOvernight: 'Overnight (12am\u20136am)',
  staffTimeMorning: 'Morning (6am\u201312pm)',
  staffTimeAfternoon: 'Afternoon (12pm\u20136pm)',
  staffTimeEvening: 'Evening (6pm\u201312am)',

  // Staff dashboard — part-of-month labels
  staffPartEarly: '1st\u20133rd',
  staffPartMid: '4th\u201315th',
  staffPartLate: '16th\u2013end',

  // Staff dashboard — loading states
  staffLoading: 'Loading\u2026',
  staffLoadError: 'Failed to load. Please try again.',
  staffRetry: 'Retry',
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

  // Report flow — progress / navigation
  reportBack: 'Atrás',
  reportSkipSend: 'Saltar y enviar',
  reportOptionalMore: 'Responder unas preguntas más',
  reportStep: 'Paso',
  reportStepOf: 'de',
  reportServiceUnavailable: 'El servicio no está disponible ahora. Por favor, intente de nuevo.',

  // Report flow — ZIP step
  reportZipQuestion: '¿En qué código postal pasó esto?',
  reportZipPlaceholder: 'ZIP de 5 dígitos',
  reportZipNext: 'Siguiente',
  reportZipError: 'Ese código postal no está en nuestra área de servicio.',

  // Report flow — area step
  reportAreaQuestion: '¿En qué vecindario?',
  reportAreaSkip: 'Saltar — no estoy seguro/a',

  // Report flow — occurred step
  reportOccurredQuestion: '¿Cuándo pasó esto?',
  reportOccurredWithinHour: 'En la última hora',
  reportOccurredToday: 'Más temprano hoy',
  reportOccurredPastWeek: 'En la última semana',

  // Report flow — substance step
  reportSubstanceQuestion: '¿Qué sustancia estuvo involucrada?',
  reportSubstanceOpioid: 'Opioide (heroína, fentanilo, pastillas)',
  reportSubstanceStimulant: 'Estimulante (metanfetamina, cocaína)',
  reportSubstanceMixed: 'Más de una',
  reportSubstanceOther: 'Otra',
  reportSubstanceUnknown: 'No estoy seguro/a',

  // Report flow — setting step
  reportSettingQuestion: '¿Dónde pasó?',
  reportSettingHome: 'En casa',
  reportSettingOutdoors: 'Al aire libre',
  reportSettingVehicle: 'En un vehículo',
  reportSettingShelter: 'Refugio o campamento',
  reportSettingBusiness: 'Negocio o edificio público',
  reportSettingOther: 'Otro lugar',
  reportSettingUnknown: 'No estoy seguro/a',

  // Report flow — shared yes/no/not-sure
  reportYes: 'Sí',
  reportNo: 'No',
  reportNotSure: 'No estoy seguro/a',

  // Report flow — naloxone used step
  reportNaloxoneUsedQuestion: '¿Se dio naloxona (Narcan)?',

  // Report flow — naloxone doses step
  reportNaloxoneDosesQuestion: '¿Cuántas dosis se dieron?',
  reportNaloxoneDosesOne: 'Una',
  reportNaloxoneDosesTwo: 'Dos',
  reportNaloxoneDosesThreePlus: 'Tres o más',
  reportNaloxoneDosesUnknown: 'No estoy seguro/a',

  // Report flow — naloxone source step
  reportNaloxoneSourceQuestion: '¿De dónde vino la naloxona?',
  reportNaloxoneSourceRaep: 'Recovery Alliance El Paso (RAEP)',
  reportNaloxoneSourcePharmacy: 'Farmacia',
  reportNaloxoneSourceVendingBox: 'Máquina expendedora o caja',
  reportNaloxoneSourceFriendFamily: 'Amigo/a o familiar',
  reportNaloxoneSourceOther: 'Otra fuente',
  reportNaloxoneSourceNa: 'No aplica',
  reportNaloxoneSourceUnknown: 'No estoy seguro/a',

  // Report flow — EMS called step
  reportEmsQuestion: '¿Se llamó al 911?',

  // Report flow — police present step
  reportPolicePresentQuestion: '¿Llegó la policía?',

  // Report flow — no-911 reason step
  reportNo911Question: '¿Por qué no se llamó al 911?',
  reportNo911FearPolice: 'Miedo a la policía',
  reportNo911HandledIt: 'Lo manejamos nosotros mismos',
  reportNo911NoPhone: 'No había teléfono disponible',
  reportNo911Other: 'Otra razón',
  reportNo911Na: 'No aplica',
  reportNo911Unknown: 'No estoy seguro/a',

  // Report flow — outcome step
  reportOutcomeQuestion: '¿Qué le pasó a la persona que tuvo la sobredosis?',
  reportOutcomeSurvived: 'Sobrevivió',
  reportOutcomeDied: 'Falleció',
  reportOutcomeUnknown: 'No estoy seguro/a',

  // Report flow — reporter step (5 choices, no "Not sure")
  reportReporterQuestion: '¿Cómo estás relacionado/a con esto?',
  reportReporterWitness: 'Fui testigo',
  reportReporterSelf: 'Me pasó a mí',
  reportReporterOutreach: 'Soy trabajador/a de alcance comunitario',
  reportReporterOther: 'Otro',
  reportReporterPreferNotToSay: 'Prefiero no decir',

  // Report flow — optional intro
  reportOptionalTitle: 'Unas preguntas más',
  reportOptionalBody: 'Estas son opcionales. Toca "Saltar y enviar" para enviar tu reporte ahora.',

  // Report flow — age band step
  reportAgeBandQuestion: '¿Qué edad tenía aproximadamente la persona que tuvo la sobredosis?',
  reportAgeBandNote: 'Una estimación está bien.',
  reportAgeBandUnder18: 'Menos de 18',
  reportAgeBandYouth: '18 – 24',
  reportAgeBandYoungAdult: '25 – 34',
  reportAgeBandAdult: '35 – 54',
  reportAgeBand55Plus: '55 o más',
  reportAgeBandUnknown: 'No estoy seguro/a',

  // Report flow — recent release step
  reportRecentReleaseQuestion: 'En las últimas 2 semanas, ¿la persona salió recientemente de la cárcel, desintoxicación o tratamiento?',
  reportRecentReleaseJailPrison: 'Salió de la cárcel o prisión',
  reportRecentReleaseDetox: 'Salió de desintoxicación',
  reportRecentReleaseTreatment: 'Salió de tratamiento',
  reportRecentReleaseNone: 'Ninguna de estas',
  reportRecentReleaseUnknown: 'No estoy seguro/a',

  // Report flow — Good Samaritan awareness step
  reportGsQuestion: 'Antes de hoy, ¿sabías que la ley de Texas protege en parte a las personas que llaman al 911 por una sobredosis?',

  // Report flow — submission states
  reportSending: 'Enviando\u2026',
  reportError: 'Algo salió mal. Por favor, inténtalo de nuevo.',
  reportRateLimited: 'Hay demasiados reportes de esta zona en este momento. Por favor, inténtalo más tarde. Si alguien necesita ayuda, llama al 911.',
  reportZipLabel: 'Código postal',
  reportRetry: 'Intentar de nuevo',

  // Report flow — thank-you screen
  reportThanksTitle: 'Gracias por reportar.',
  reportThanksBody: 'Tu reporte ayuda a los equipos de alcance a llevar naloxona y apoyo a donde más se necesita.',
  reportThanksNaloxoneTitle: 'Consigue naloxona gratis',
  reportThanksNaloxoneBody: 'Recovery Alliance El Paso (RAEP) ofrece kits de naloxona gratis.',
  reportThanksNaloxoneLink: 'Visitar RAEP',
  gsCatTitle: 'Ley del Buen Samaritano de Texas',
  gsCatBody: 'La Ley Jessica Sosa puede proteger a la primera persona que llama al 911 — y a la persona que tuvo la sobredosis — de algunos cargos por posesión de drogas. Solo aplica bajo condiciones específicas y no cubre todos los delitos. No es una garantía.',
  gsCatDisclaimer: 'Esto no es asesoramiento legal.',
  gsCatLinkLabel: 'Leer la ley de Texas',
  reportDone: 'Listo',

  // Staff dashboard — authentication
  staffSignInTitle: 'Acceso del personal',
  staffEmail: 'Correo electrónico',
  staffPassword: 'Contraseña',
  staffSignInButton: 'Iniciar sesión',
  staffSignInError: 'Error al iniciar sesión. Verifique su correo y contraseña.',
  staffSignOut: 'Cerrar sesión',
  staffNotAuthorized: 'No tienes acceso a esta página.',
  staffSigningIn: 'Iniciando sesión\u2026',

  // Staff dashboard — layout headings
  staffDashboardTitle: 'Panel del personal',
  staffAlertsTitle: 'Alertas en vivo',
  staffReportsTitle: 'Reportes recientes (7 días)',
  staffPatternsTitle: 'Patrones (90 días)',

  // Staff dashboard — alerts panel
  staffNoAlerts: 'No hay alertas activas',
  staffAlertZip: 'ZIP',
  staffAlertNeighborhood: 'Vecindario',
  staffAlertCount: 'Reportes',
  staffAlertOpened: 'Abierta',
  staffAlertAcknowledge: 'Reconocer',
  staffAlertResolve: 'Resolver',
  staffAlertStatusOpen: 'Abierta',
  staffAlertStatusAcknowledged: 'Reconocida',
  staffHoursAgo: 'horas atrás',
  staffMinutesAgo: 'minutos atrás',
  staffDaysAgo: 'días atrás',
  staffJustNow: 'Ahora mismo',

  // Staff dashboard — recent reports table headers
  staffReportTime: 'Hora',
  staffReportZip: 'ZIP',
  staffReportNeighborhood: 'Vecindario',
  staffReportSubstance: 'Sustancia',
  staffReportNaloxone: 'Naloxona',
  staffReport911: '911',
  staffReportOutcome: 'Resultado',
  staffReportNone: '\u2014',

  // Staff dashboard — patterns section headings
  staffPatternsDayOfWeek: 'Por día de la semana',
  staffPatternsTimeOfDay: 'Por hora del día',
  staffPatternsPartOfMonth: 'Por parte del mes',
  staffPatternsEms: '911 llamado',
  staffPatternsPolice: 'Presencia policial (cuando se llamó al 911)',
  staffPatternsNo911: 'Por qué no se llamó al 911',
  staffPatternsNaloxoneSource: 'De dónde vino la naloxona',
  staffPatternsNaloxoneDoses: 'Dosis de naloxona administradas',
  staffPatternsAgeBand: 'Edad de la persona que tuvo la sobredosis (todo el condado)',
  staffPatternsRecentRelease: 'Salida reciente de cárcel, desintoxicación o tratamiento (todo el condado)',
  staffPatternsGoodSamaritan: 'Conocía la ley del Buen Samaritano (todo el condado)',
  staffPatternsGsCalled911: 'Entre quienes llamaron al 911',
  staffPatternsGsDidNotCall: 'Entre quienes no llamaron al 911',
  staffPatternsHidden: 'Menos de 3, oculto',
  staffPatternsTimeNote: 'Basado solo en reportes del mismo día o última hora.',

  // Staff dashboard — day-of-week labels
  staffDaySun: 'Domingo',
  staffDayMon: 'Lunes',
  staffDayTue: 'Martes',
  staffDayWed: 'Miércoles',
  staffDayThu: 'Jueves',
  staffDayFri: 'Viernes',
  staffDaySat: 'Sábado',

  // Staff dashboard — time-of-day labels
  staffTimeOvernight: 'Madrugada (12am\u20136am)',
  staffTimeMorning: 'Mañana (6am\u201312pm)',
  staffTimeAfternoon: 'Tarde (12pm\u20136pm)',
  staffTimeEvening: 'Noche (6pm\u201312am)',

  // Staff dashboard — part-of-month labels
  staffPartEarly: '1\u20133',
  staffPartMid: '4\u201315',
  staffPartLate: '16\u2013fin',

  // Staff dashboard — loading states
  staffLoading: 'Cargando\u2026',
  staffLoadError: 'No se pudo cargar. Por favor, intente de nuevo.',
  staffRetry: 'Reintentar',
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
