import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ResetPasswordForm } from '@/features/auth/reset-password-form'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Reset password', robots: { index: false } }

export default async function Page(props: {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ email?: string; token?: string }>
}) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const query = await props.searchParams
  return (
    <ResetPasswordForm
      locale={locale}
      email={(query.email ?? '').trim()}
      token={(query.token ?? '').trim()}
    />
  )
}
