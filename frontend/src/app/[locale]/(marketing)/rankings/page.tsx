import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { RankingsPage } from '@/features/rankings/rankings-page'
import { isLocale, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { getPublicRankings } from '@/lib/public-data'
import { pageMetadata } from '@/lib/seo/page-metadata'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const messages = getMessages(safe)
  return pageMetadata({
    locale: safe,
    path: '/rankings',
    fallbackTitle: `${messages['nav.rankings']} — ${messages['rankings.title']}`,
    fallbackDescription: messages['rankings.subtitle'],
  })
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const rows = await getPublicRankings()
  return <RankingsPage rows={rows} />
}
