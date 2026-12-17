import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ForgotPasswordForm } from '@/features/auth/forgot-password-form'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = {
  title: 'Reset password',
  robots: { index: false, follow: false },
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <ForgotPasswordForm locale={locale} />
}
