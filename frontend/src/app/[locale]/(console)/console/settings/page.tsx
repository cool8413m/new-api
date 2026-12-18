import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SettingsPage } from '@/features/console/settings/settings-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Settings', robots: { index: false } }

export default async function Page(props: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ section?: string | string[] }>
}) {
  const { locale } = await props.params
  const { section } = await props.searchParams
  if (!isLocale(locale)) notFound()
  return <SettingsPage locale={locale} initialSection={typeof section === 'string' ? section : undefined} />
}
