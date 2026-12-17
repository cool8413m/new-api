import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { AuthForm } from '@/features/auth/auth-form'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = {
  title: 'Create account',
  robots: { index: false, follow: false },
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <AuthForm mode='sign-up' locale={locale} />
}
