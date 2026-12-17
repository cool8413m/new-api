import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { AboutPage } from '@/features/about/about-page'
import { isLocale, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { getAboutContent, getPublicStatus } from '@/lib/public-data'
import { pageMetadata } from '@/lib/seo/page-metadata'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const messages = getMessages(safe)
  return pageMetadata({
    locale: safe,
    path: '/about',
    fallbackTitle: messages['nav.about'],
    fallbackDescription: messages['about.subtitle'],
  })
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const [status, content] = await Promise.all([getPublicStatus(), getAboutContent()])
  return <AboutPage locale={locale} status={status} content={content} />
}
