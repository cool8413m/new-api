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
    path: '/user-agreement',
    fallbackTitle: 'User Agreement',
    fallbackDescription: 'The terms that govern use of this deployment.',
  })
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const document = await getLegalDocument('terms')
  return <LegalPage locale={locale} kind='terms' document={document} />
}
