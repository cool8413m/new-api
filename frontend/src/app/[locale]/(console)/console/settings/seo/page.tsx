import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SeoAdminPage } from '@/features/console/seo/seo-admin-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'SEO & GEO', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <SeoAdminPage locale={locale} />
}
