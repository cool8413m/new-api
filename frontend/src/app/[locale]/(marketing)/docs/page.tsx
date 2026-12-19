import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { DocsPage } from '@/features/docs/docs-page'
import {
  DEFAULT_DOC_SLUG,
  findDocPage,
} from '@/features/docs/docs-content'
import { isLocale, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { pageMetadata } from '@/lib/seo/page-metadata'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const messages = getMessages(safe)
  const page = findDocPage(safe, DEFAULT_DOC_SLUG)
  return pageMetadata({
    locale: safe,
    path: '/docs',
    fallbackTitle:
      page?.title ?? messages['docs.metaTitle'] ?? 'Docs — integrate this gateway',
    fallbackDescription:
      page?.description ??
      messages['docs.metaDescription'] ??
      'Authentication, endpoints, streaming, errors and provider setup for this deployment.',
  })
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <DocsPage locale={locale} />
}
