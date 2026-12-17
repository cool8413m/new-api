import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SharedChatPage } from '@/features/console/chat/share-chat-page'
import { isLocale } from '@/i18n/config'

export const metadata: Metadata = {
  title: 'Shared conversation',
  robots: { index: false, follow: false },
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  return <SharedChatPage locale={locale} />
}
