import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ProfilePage } from '@/features/console/profile/profile-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Profile', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <ProfilePage />
}
