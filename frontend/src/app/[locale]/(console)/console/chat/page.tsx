import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ChatPage } from '@/features/console/chat/chat-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = { title: 'Conversations', robots: { index: false } }

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <ChatPage locale={locale} />
}
