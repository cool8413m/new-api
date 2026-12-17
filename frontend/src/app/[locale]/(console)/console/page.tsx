import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ConsoleOverviewPage } from '@/features/console/overview/overview-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = {
  title: 'Console',
  robots: { index: false, follow: false },
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <ConsoleOverviewPage locale={locale} />
}
