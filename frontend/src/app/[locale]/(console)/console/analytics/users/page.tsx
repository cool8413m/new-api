import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { AnalyticsUsers } from '@/features/console/analytics/analytics-users'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'User analytics', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <AnalyticsUsers />
}
