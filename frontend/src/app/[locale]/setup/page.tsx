import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SetupForm } from '@/features/setup/setup-form'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Setup', robots: { index: false, follow: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <SetupForm locale={locale} />
}
