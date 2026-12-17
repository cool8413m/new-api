'use client'

import { Loader2, MessageSquare } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'

import { EmptyPanel } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'

import { ChatMessageBubble } from './chat-message'
import { decodeSharePayload, type SharedChatPayload } from './chat-share'

export function SharedChatPage(props: { locale: Locale }) {
  const { t } = useI18n()
  const [payload, setPayload] = useState<SharedChatPayload | null>(null)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    function readHash() {
      const encoded = window.location.hash.replace(/^#/, '')
      setPayload(decodeSharePayload(encoded))
      setLoaded(true)
    }
    readHash()
    window.addEventListener('hashchange', readHash)
    return () => window.removeEventListener('hashchange', readHash)
  }, [])

  const chatHref = localePath(props.locale, '/console/chat')

  return (
    <div className='mx-auto w-full max-w-3xl px-4 py-10 md:px-6 md:py-14'>
      {!loaded ? (
        <div className='flex items-center justify-center gap-2 py-24 text-[12px] text-muted'>
          <Loader2 className='size-4 animate-spin' />
          {t('Loading shared conversation…')}
        </div>
      ) : !payload ? (
        <EmptyPanel
          icon={<MessageSquare className='size-4' />}
          title={t('Shared conversation unavailable')}
          description={t(
            'This share link is incomplete or invalid. Ask the sender to generate a new link.'
          )}
          action={
            <Button asChild size='sm'>
              <Link href={chatHref}>{t('Open chat')}</Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className='mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end'>
            <div className='min-w-0'>
              <p className='flex items-center gap-2 text-[9px] uppercase tracking-[0.2em] text-accent'>
                <span className='h-px w-5 bg-[linear-gradient(90deg,var(--accent),transparent)]' />
                {t('Shared conversation')}
              </p>
              <h1 className='mt-1.5 break-words text-[26px] font-medium leading-tight tracking-[-0.035em] text-ink md:text-[30px]'>
                {payload.title.trim() || t('Untitled conversation')}
              </h1>
              <div className='mt-2 flex flex-wrap items-center gap-2 text-[10px] text-subtle'>
                {payload.model ? (
                  <Badge variant='outline' className='font-mono'>
                    {payload.model}
                  </Badge>
                ) : null}
                <span>
                  {t('{count} messages', {
                    count: payload.messages.length,
                  })}
                </span>
              </div>
            </div>
            <Button asChild variant='outline' size='sm'>
              <Link href={chatHref}>{t('Open chat')}</Link>
            </Button>
          </div>

          <Card className='overflow-hidden'>
            {payload.systemPrompt ? (
              <div className='border-b border-line bg-canvas/40 px-5 py-4'>
                <p className='text-[9px] uppercase tracking-[0.14em] text-subtle'>
                  {t('System prompt')}
                </p>
                <p className='mt-1.5 whitespace-pre-wrap text-[11.5px] leading-5 text-muted'>
                  {payload.systemPrompt}
                </p>
              </div>
            ) : null}
            <div className='space-y-4 px-5 py-5'>
              {payload.messages.map((message, index) => (
                <ChatMessageBubble
                  key={`${index}-${message.role}`}
                  role={message.role}
                  content={message.content}
                  status='complete'
                />
              ))}
            </div>
          </Card>

          <p className='mt-4 text-center text-[10px] leading-5 text-subtle'>
            {t(
              'This is a read-only view. The conversation is encoded in the link and is not stored on the server.'
            )}
          </p>
        </>
      )}
    </div>
  )
}
