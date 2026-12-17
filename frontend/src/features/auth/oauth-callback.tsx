'use client'

import { Loader2 } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { Button } from '@/components/ui/button'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

import { LoginVerification, type LoginSession } from './login-verification'
import type { LoginChallengeMethod } from './passkey'

type LoginChallenge = {
  flow_token: string
  expires_at?: number
  methods?: LoginChallengeMethod[]
}

type LoginResponse = Partial<LoginSession> & {
  require_verification?: boolean
  flow_token?: string
  expires_at?: number
  methods?: LoginChallengeMethod[]
}

export function OAuthCallback(props: {
  locale: Locale
  provider: string
  code: string
  state: string
  error: string
}) {
  const { t } = useI18n()
  const router = useRouter()
  const setSession = useAuthStore((state) => state.setSession)
  const { locale, provider, code, state } = props
  const [status, setStatus] = useState<'loading' | 'error'>('loading')
  const [message, setMessage] = useState('')
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null)
  const invalidReason = props.error || !code || !state ? props.error || t('auth.oauthFailed') : ''

  useEffect(() => {
    if (invalidReason) return
    let cancelled = false
    api
      .get<LoginResponse>(
        `/api/oauth/${provider}?code=${encodeURIComponent(code)}&state=${encodeURIComponent(state)}`
      )
      .then((response) => {
        if (cancelled) return
        if (response.require_verification && response.flow_token) {
          setChallenge({
            flow_token: response.flow_token,
            expires_at: response.expires_at,
            methods: response.methods,
          })
          return
        }
        if (!response.access_token || !response.user) {
          setStatus('error')
          setMessage(t('auth.oauthFailed'))
          return
        }
        setSession(response.user, response.access_token)
        router.replace(localePath(locale, '/console'))
        router.refresh()
      })
      .catch((caught) => {
        if (cancelled) return
        setStatus('error')
        setMessage(caught instanceof Error ? caught.message : t('auth.oauthFailed'))
      })
    return () => {
      cancelled = true
    }
  }, [code, invalidReason, locale, provider, router, setSession, state, t])

  function completeLogin(session: LoginSession) {
    setSession(session.user, session.access_token)
    router.replace(localePath(locale, '/console'))
    router.refresh()
  }

  return (
    <div>
      <h1 className='text-[2rem] font-medium leading-[1.05] tracking-[-0.04em]'>
        {challenge
          ? t('auth.otpTitle')
          : invalidReason || status === 'error'
            ? t('auth.oauthFailed')
            : t('auth.oauthSigningIn')}
      </h1>

      {challenge ? (
        <LoginVerification
          flowToken={challenge.flow_token}
          expiresAt={challenge.expires_at}
          methods={challenge.methods}
          onSession={completeLogin}
        />
      ) : invalidReason || status === 'error' ? (
        <div className='mt-8 space-y-4'>
          <p className='rounded-sm border border-danger/20 bg-danger-soft px-3 py-2 text-[12px] text-danger'>
            {message || invalidReason}
          </p>
          <Button asChild className='w-full'>
            <Link href={localePath(locale, '/sign-in')}>{t('auth.backToSignIn')}</Link>
          </Button>
        </div>
      ) : (
        <div className='mt-10 flex items-center gap-3 text-[13px] text-muted'>
          <Loader2 className='size-4 animate-spin text-accent' />
          {t('auth.oauthSigningIn')}
        </div>
      )}
    </div>
  )
}
