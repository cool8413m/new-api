import 'server-only'

import en from './messages/en.json'
import fr from './messages/fr.json'
import ja from './messages/ja.json'
import ru from './messages/ru.json'
import vi from './messages/vi.json'
import zhCN from './messages/zh-CN.json'
import zhTW from './messages/zh-TW.json'
import { type Locale, defaultLocale } from './config'

export type Messages = Record<string, string>

const dictionaries: Record<Locale, Messages> = {
  en,
  'zh-CN': zhCN,
  'zh-TW': { ...zhCN, ...zhTW },
  fr,
  ja,
  ru,
  vi,
}

export function getMessages(locale: Locale): Messages {
  return { ...en, ...dictionaries[locale] }
}

export function getDefaultMessages(): Messages {
  return { ...en }
}

export function messageFor(locale: Locale, key: string): string {
  return dictionaries[locale][key] ?? en[key as keyof typeof en] ?? key
}

export const defaultMessages = en as Messages

export function resolveLocale(value: string | undefined): Locale {
  return (value ?? defaultLocale) as Locale
}
