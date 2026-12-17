import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { OAuthCallback } from '@/features/auth/oauth-callback'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Sign in', robots: { index: false, follow: false } }

export default async function Page(props: {
  params: Promise<{ locale: string; provider: string }>
  searchParams: Promise<{ code?: string; state?: string; error?: string; error_description?: string }>
}) {
  const { locale, provider } = await props.params
  if (!isLocale(locale)) notFound()
  const query = await props.searchParams
  return (
    <OAuthCallback
      locale={locale}
      provider={provider}
      code={(query.code ?? '').trim()}
      state={(query.state ?? '').trim()}
      error={(query.error_description ?? query.error ?? '').trim()}
    />
  )
}
