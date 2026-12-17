import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SystemInfoPage } from '@/features/console/system-info/system-info-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'System information', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <SystemInfoPage />
}
