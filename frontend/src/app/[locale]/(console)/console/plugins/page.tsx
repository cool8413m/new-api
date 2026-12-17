import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { PluginsPage } from '@/features/console/plugins/plugins-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Plugins', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <PluginsPage />
}
