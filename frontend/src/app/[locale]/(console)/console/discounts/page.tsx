import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { DiscountsPage } from '@/features/console/discounts/discounts-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Customer discounts', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <DiscountsPage locale={locale} />
}
