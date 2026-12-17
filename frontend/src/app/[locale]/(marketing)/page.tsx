import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ImpactHome } from '@/features/home/impact/impact-home'
import { isLocale, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { pageMetadata } from '@/lib/seo/page-metadata'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const messages = getMessages(safe)
  return pageMetadata({
    locale: safe,
    path: '',
    fallbackTitle: messages['meta.title'],
    fallbackDescription: messages['meta.description'],
  })
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <ImpactHome locale={locale} />
}
