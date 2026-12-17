import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { MaintenancePage } from '@/features/console/maintenance/maintenance-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Maintenance', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <MaintenancePage />
}
