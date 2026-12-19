'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

import { useI18n } from '@/i18n/provider'

export function CodeBlock(props: { code: string; label?: string }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(props.code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className='overflow-hidden rounded-lg border border-line bg-[#03060d]'>
      <div className='flex items-center justify-between border-b border-line/60 px-4 py-2'>
        <span className='font-mono text-[9px] uppercase tracking-[0.16em] text-subtle'>
          {props.label ?? 'shell'}
        </span>
        <button
          type='button'
          onClick={copy}
          className='inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-[10px] text-muted transition-colors hover:bg-white/5 hover:text-ink'
        >
          {copied ? <Check className='size-3 text-success' /> : <Copy className='size-3' />}
          {copied ? t('common.copied') : t('common.copy')}
        </button>
      </div>
      <pre className='overflow-x-auto px-4 py-4 font-mono text-[11.5px] leading-7 text-[#c9d5ce]'>
        <code>{props.code}</code>
      </pre>
    </div>
  )
}
