import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ErrorRulesPage } from '@/features/console/error-rules/error-rules-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Error mapping and routing', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <ErrorRulesPage locale={locale} />
}
