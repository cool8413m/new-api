import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { LegalPage } from '@/features/legal/legal-page'
import { isLocale, type Locale } from '@/i18n/config'
import { getLegalDocument } from '@/lib/public-data'
import { pageMetadata } from '@/lib/seo/page-metadata'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  return pageMetadata({
    locale: safe,
    path: '/privacy-policy',
    fallbackTitle: 'Privacy Policy',
    fallbackDescription: 'How this deployment collects, uses and retains information.',
  })
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const document = await getLegalDocument('privacy')
  return <LegalPage locale={locale} kind='privacy' document={document} />
}
