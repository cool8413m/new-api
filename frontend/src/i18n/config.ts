export const locales = ['en', 'zh-CN', 'zh-TW', 'fr', 'ja', 'ru', 'vi'] as const

export type Locale = (typeof locales)[number]

export const defaultLocale: Locale = 'en'

export const localeNames: Record<Locale, string> = {
  en: 'English',
  'zh-CN': '简体中文',
  'zh-TW': '繁體中文',
  fr: 'Français',
  ja: '日本語',
  ru: 'Русский',
  vi: 'Tiếng Việt',
}

export const localeShortNames: Record<Locale, string> = {
  en: 'EN',
  'zh-CN': '简',
  'zh-TW': '繁',
  fr: 'FR',
  ja: 'JA',
  ru: 'RU',
  vi: 'VI',
}

export function isLocale(value: string | undefined | null): value is Locale {
  return Boolean(value && (locales as readonly string[]).includes(value))
}

export function toBcp47(locale: Locale): string {
  if (locale === 'zh-CN') return 'zh-CN'
  if (locale === 'zh-TW') return 'zh-TW'
  return locale
}

export function localePath(locale: Locale, path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  if (normalized === '/') return `/${locale}`
  return `/${locale}${normalized}`
}

export function stripLocale(pathname: string): string {
  const segments = pathname.split('/')
  if (isLocale(segments[1])) {
    const rest = segments.slice(2).join('/')
    return rest ? `/${rest}` : '/'
  }
  return pathname
}
