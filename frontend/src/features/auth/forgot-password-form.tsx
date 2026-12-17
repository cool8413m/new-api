'use client'

import { ArrowLeft, Loader2, Mail } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { api } from '@/lib/api'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'

export function ForgotPasswordForm(props: { locale: Locale }) {
  const { t } = useI18n()
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    try {
      await api.get(`/api/reset_password?email=${encodeURIComponent(email.trim())}`)
      setMessage('If an account exists for this address, a reset link is on its way.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <p className='text-[10px] uppercase tracking-[0.2em] text-accent'>{t('common.signIn')}</p>
      <h1 className='mt-3 text-[2rem] font-medium leading-[1.05] tracking-[-0.04em]'>
        {t('auth.resetTitle')}
      </h1>
      <p className='mt-2 text-[13px] leading-6 text-muted'>{t('auth.resetSubtitle')}</p>

      <form onSubmit={submit} className='mt-8 space-y-4'>
        <div>
          <Label htmlFor='email'>{t('auth.email')}</Label>
          <div className='relative'>
            <Mail className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle' />
            <Input
              id='email'
              type='email'
              autoComplete='email'
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className='pl-9'
              placeholder='you@company.com'
              required
            />
          </div>
        </div>

        {message ? (
          <p role='status' className='rounded-sm border border-success/20 bg-success-soft px-3 py-2 text-[12px] text-success'>
            {message}
          </p>
        ) : null}
        {error ? (
          <p role='alert' className='rounded-sm border border-danger/20 bg-danger-soft px-3 py-2 text-[12px] text-danger'>
            {error}
          </p>
        ) : null}

        <Button type='submit' size='lg' className='w-full' disabled={loading}>
          {loading ? <Loader2 className='size-4 animate-spin' /> : null}
          {t('auth.sendCode')}
        </Button>
      </form>

      <Link
        href={localePath(props.locale, '/sign-in')}
        className='mt-6 inline-flex items-center gap-1.5 text-[12px] text-muted hover:text-ink'
      >
        <ArrowLeft className='size-3.5' />
        {t('auth.backToSignIn')}
      </Link>
    </div>
  )
}
