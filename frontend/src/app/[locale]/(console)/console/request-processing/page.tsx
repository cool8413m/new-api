import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { RequestProcessingPage } from '@/features/console/request-processing/request-processing-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Request processing', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <RequestProcessingPage />
}
