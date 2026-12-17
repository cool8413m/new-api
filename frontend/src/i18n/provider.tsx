'use client'

import { createContext, useContext, useMemo } from 'react'
import type { ReactNode } from 'react'

import type { Locale } from './config'
import type { Messages } from './messages'

type I18nContextValue = {
  locale: Locale
  messages: Messages
  t: (key: string, values?: Record<string, string | number>) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

function interpolate(template: string, values?: Record<string, string | number>) {
  if (!values) return template
  return template.replace(/\{(\w+)\}/g, (match, token) => {
    const value = values[token]
    return value === undefined ? match : String(value)
  })
}

export function I18nProvider(props: {
  locale: Locale
  messages: Messages
  children: ReactNode
}) {
  const value = useMemo<I18nContextValue>(() => {
    const t = (key: string, values?: Record<string, string | number>) =>
      interpolate(props.messages[key] ?? key, values)

    return { locale: props.locale, messages: props.messages, t }
  }, [props.locale, props.messages])

  return <I18nContext.Provider value={value}>{props.children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext)
  if (!context) {
    throw new Error('useI18n must be used inside I18nProvider')
  }
  return context
}

export function useT() {
  return useI18n().t
}
