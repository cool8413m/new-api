import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { IntegrationPage } from '@/features/console/integration/integration-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Agent and partner integration', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <IntegrationPage />
}
