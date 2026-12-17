import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { AnalyticsFlow } from '@/features/console/analytics/analytics-flow'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Flow', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <AnalyticsFlow />
}
