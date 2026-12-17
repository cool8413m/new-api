import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PricingPage } from '@/features/pricing/pricing-page'
import { isLocale, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { getPublicPricing } from '@/lib/public-data'
import { pageMetadata } from '@/lib/seo/page-metadata'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const messages = getMessages(safe)
  return pageMetadata({
    locale: safe,
    path: '/pricing',
    fallbackTitle: `${messages['nav.pricing']} — ${messages['pricing.title']}`,
    fallbackDescription: messages['pricing.subtitle'],
  })
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const models = await getPublicPricing()
  return <PricingPage locale={locale} models={models} />
}
