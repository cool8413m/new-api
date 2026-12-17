import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { RedemptionPage } from '@/features/console/redemption/redemption-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Redemption codes', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <RedemptionPage />
}
