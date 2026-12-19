import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ModelsCatalogPage } from '@/features/models/models-catalog-page'
import { isLocale, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { getPublicPricing } from '@/lib/public-data'
import { pageMetadata } from '@/lib/seo/page-metadata'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const messages = getMessages(safe)
  return pageMetadata({
    locale: safe,
    path: '/models',
    fallbackTitle: `${messages['nav.models']} · ${messages['models.title']} ${messages['models.accent']}`,
    fallbackDescription: messages['models.subtitle'],
  })
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const [models, seoConfig] = await Promise.all([
    getPublicPricing({ fallback: false }),
    readSeoConfig(),
  ])
  return <ModelsCatalogPage locale={locale} models={models} origin={siteOrigin(seoConfig)} />
}
