'use client'

import { Check, Copy, KeyRound, Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'

export function ResetPasswordForm(props: {
  locale: Locale
  email: string
  token: string
}) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  const ready = Boolean(props.email && props.token)

  async function reset() {
    if (!ready) return
    setBusy(true)
    setError('')
    try {
      const result = await api.post<string>('/api/user/reset', {
        email: props.email,
        token: props.token,
      })
      setPassword(typeof result === 'string' ? result : '')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(password)
      setCopied(true)
    } catch {
      setError(t('common.error'))
    }
  }

  return (
    <div>
      <p className='text-[10px] uppercase tracking-[0.2em] text-accent'>{t('auth.resetTitle')}</p>
      <h1 className='mt-3 text-[2rem] font-medium leading-[1.05] tracking-[-0.04em]'>
        {password ? t('auth.resetDone') : t('auth.resetConfirmTitle')}
      </h1>
      <p className='mt-2 text-[13px] leading-6 text-muted'>
        {password ? t('auth.resetDoneHint') : t('auth.resetConfirmHint')}
      </p>

      {!ready ? (
        <div className='mt-8 rounded-md border border-warning/25 bg-warning-soft px-4 py-3 text-[12px] text-warning'>
          {t('auth.resetInvalid')}
        </div>
      ) : password ? (
        <div className='mt-8 space-y-4'>
          <div className='flex items-center gap-2 rounded-sm border border-line bg-canvas px-3 py-3'>
            <code className='min-w-0 flex-1 break-all font-mono text-[13px]'>{password}</code>
            <Button variant='outline' size='sm' onClick={copy}>
              {copied ? <Check className='size-3.5' /> : <Copy className='size-3.5' />}
              {copied ? t('common.copied') : t('common.copy')}
            </Button>
          </div>
          <Button asChild className='w-full'>
            <Link href={localePath(props.locale, '/sign-in')}>{t('common.signIn')}</Link>
          </Button>
        </div>
      ) : (
        <div className='mt-8 space-y-4'>
          <div>
            <Label htmlFor='reset-email'>{t('auth.email')}</Label>
            <Input id='reset-email' value={props.email} readOnly className='text-muted' />
          </div>
          {error ? <p className='text-[11px] text-danger'>{error}</p> : null}
          <Button className='w-full' onClick={reset} disabled={busy}>
            {busy ? <Loader2 className='size-4 animate-spin' /> : <KeyRound className='size-4' />}
            {t('auth.resetGenerate')}
          </Button>
        </div>
      )}
    </div>
  )
}
