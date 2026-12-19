import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { DocsPage } from '@/features/docs/docs-page'
import {
  DEFAULT_DOC_SLUG,
  docPath,
  findDocPage,
  normalizeDocSlug,
} from '@/features/docs/docs-content'
import { isLocale, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { pageMetadata } from '@/lib/seo/page-metadata'

type DocsRouteProps = {
  params: Promise<{ locale: string; slug: string[] }>
}

export async function generateMetadata(
  props: DocsRouteProps
): Promise<Metadata> {
  const { locale, slug } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const page = findDocPage(safe, normalizeDocSlug(slug))
  if (!page) return {}
  const messages = getMessages(safe)
  return pageMetadata({
    locale: safe,
    path: page.slug === DEFAULT_DOC_SLUG ? '/docs' : docPath(page.slug),
    fallbackTitle: page.title,
    fallbackDescription:
      page.description ?? messages['docs.metaDescription'] ?? '',
    type: 'article',
  })
}

export default async function Page(props: DocsRouteProps) {
  const { locale, slug } = await props.params
  if (!isLocale(locale)) notFound()
  if (!findDocPage(locale, normalizeDocSlug(slug))) notFound()
  return <DocsPage locale={locale} slug={slug} />
}
