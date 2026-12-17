'use client'

import { Bot, User } from 'lucide-react'

import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'

import type { ChatMessageStatus, ChatRole } from './chat-types'

export function ChatMessageBubble(props: {
  role: ChatRole
  content: string
  status?: ChatMessageStatus
}) {
  const { t } = useI18n()
  const isUser = props.role === 'user'
  const streamingEmpty =
    !isUser && !props.content && props.status === 'streaming'
  const stoppedEmpty = !isUser && !props.content && props.status === 'stopped'
  const isError = !isUser && props.status === 'error'

  let metaLabel: string | null = null
  if (!isUser) {
    if (props.status === 'error') metaLabel = t('Error')
    else if (props.status === 'stopped' && props.content) metaLabel = t('Stopped')
    else if (props.status === 'demo') metaLabel = t('Preview response')
  }

  return (
    <div className={cn('flex gap-3', isUser && 'justify-end')}>
      {!isUser ? (
        <span className='mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong'>
          <Bot className='size-3.5' />
        </span>
      ) : null}
      <div className={cn('max-w-[78%]', isUser && 'order-first')}>
        <div
          className={cn(
            'whitespace-pre-wrap break-words rounded-lg px-3.5 py-2.5 text-[12px] leading-6',
            isUser
              ? 'bg-ink text-canvas'
              : 'border border-line bg-canvas/50 text-ink',
            isError && 'border-danger/30 bg-danger-soft text-danger'
          )}
        >
          {streamingEmpty ? <TypingDots /> : null}
          {stoppedEmpty ? (
            <span className='text-muted'>{t('Generation stopped.')}</span>
          ) : null}
          {!streamingEmpty && !stoppedEmpty ? props.content : null}
        </div>
        {metaLabel ? (
          <p className='mt-1 text-[9px] uppercase tracking-[0.1em] text-subtle'>
            {metaLabel}
          </p>
        ) : null}
      </div>
      {isUser ? (
        <span className='mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-canvas text-muted'>
          <User className='size-3.5' />
        </span>
      ) : null}
    </div>
  )
}

function TypingDots() {
  return (
    <span className='inline-flex items-center gap-1 py-1'>
      <span className='size-1.5 animate-pulse rounded-full bg-subtle' />
      <span className='size-1.5 animate-pulse rounded-full bg-subtle [animation-delay:120ms]' />
      <span className='size-1.5 animate-pulse rounded-full bg-subtle [animation-delay:240ms]' />
    </span>
  )
}
