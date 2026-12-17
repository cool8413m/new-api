import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { FileStoragePage } from '@/features/console/file-storage/file-storage-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'File storage', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <FileStoragePage locale={locale} />
}
