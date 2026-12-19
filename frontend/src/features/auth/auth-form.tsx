'use client'

import { ArrowRight, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, Mail, Sparkles, User } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { api, ApiError } from '@/lib/api'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { useAuthStore } from '@/stores/auth'

import { LoginVerification, type LoginSession } from './login-verification'
import {
  beginPasskeyLogin,
  finishPasskeyLogin,
  isPasskeyCancellation,
  isPasskeySupported,
  rememberPasskeyRPID,
  requestPasskeyAssertion,
  type LoginChallengeMethod,
  type PasskeyDomains,
} from './passkey'
import { PasskeyDomainSelector } from './passkey-domain-selector'

type Mode = 'sign-in' | 'sign-up'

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

type AuthStatus = {
  github_oauth?: boolean
  github_client_id?: string
  linuxdo_oauth?: boolean
  linuxdo_client_id?: string
  oidc_enabled?: boolean
  oidc_client_id?: string
  oidc_authorization_endpoint?: string
  discord_oauth?: boolean
  discord_client_id?: string
  telegram_oauth?: boolean
  wechat_login?: boolean
  email_verification?: boolean
  passkey_login?: boolean
  passkey_display_name?: string
  passkey_rp_id?: string
  passkey_rp_ids?: string[]
}

export function AuthForm(props: { mode: Mode; locale: Locale }) {
  const { t } = useI18n()
  const router = useRouter()
  const setSession = useAuthStore((state) => state.setSession)
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [challenge, setChallenge] = useState<LoginChallenge | null>(null)
  const [remember, setRemember] = useState(true)
  const [status, setStatus] = useState<AuthStatus | null>(null)
  const [oauthBusy, setOauthBusy] = useState('')
  const [codeBusy, setCodeBusy] = useState(false)
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  const [passkeySupported, setPasskeySupported] = useState(false)
  const [passkeyDomains, setPasskeyDomains] = useState<PasskeyDomains | null>(null)
  const [passkeyRPID, setPasskeyRPID] = useState<string | undefined>(undefined)
  const passkeyOperation = useRef<AbortController | null>(null)
  const [form, setForm] = useState({
    username: '',
    password: '',
    email: '',
    confirmPassword: '',
    code: '',
  })

  useEffect(() => {
    api
      .get<AuthStatus>('/api/status', { skipAuth: true })
      .then((result) => setStatus(result))
      .catch(() => setStatus(null))
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPasskeySupported(isPasskeySupported())
    return () => passkeyOperation.current?.abort()
  }, [])

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!form.username.trim() || !form.password) {
      setError(t('auth.invalidCredentials'))
      return
    }
    if (props.mode === 'sign-up' && form.password !== form.confirmPassword) {
      setError('Passwords do not match')
      return
    }

    setLoading(true)
    try {
      if (props.mode === 'sign-up') {
        await api.post('/api/user/register', {
          username: form.username.trim(),
          password: form.password,
          email: form.email.trim(),
          verification_code: form.code.trim(),
        })
      }

      const response = await api.post<LoginResponse>('/api/user/login', {
        username: form.username.trim(),
        password: form.password,
        remember,
      })
      if (response.require_verification && response.flow_token) {
        setChallenge({
          flow_token: response.flow_token,
          expires_at: response.expires_at,
          methods: response.methods,
        })
        setLoading(false)
        return
      }
      if (!response.access_token || !response.user) {
        throw new Error(t('auth.invalidCredentials'))
      }
      setSession(response.user, response.access_token)
      toast.success(t('auth.welcomeBack'))
      router.push(localePath(props.locale, '/console'))
      router.refresh()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('auth.invalidCredentials'))
    } finally {
      setLoading(false)
    }
  }

  function completeLogin(session: LoginSession) {
    setSession(session.user, session.access_token)
    toast.success(t('auth.welcomeBack'))
    router.push(localePath(props.locale, '/console'))
    router.refresh()
  }

  async function signInWithPasskey() {
    if (passkeyBusy) return
    setError('')
    if (!passkeySupported || !navigator.credentials) {
      toast.error(t('auth.passkeyUnsupported'))
      return
    }
    const controller = new AbortController()
    passkeyOperation.current = controller
    setPasskeyBusy(true)
    try {
      const passkey = await requestPasskeyAssertion(
        (rpID) => beginPasskeyLogin(rpID, controller.signal),
        controller.signal,
        { rpID: passkeyRPID, onDomains: setPasskeyDomains }
      )
      const result = await finishPasskeyLogin(
        passkey.flowToken,
        passkey.assertion,
        controller.signal
      )
      controller.signal.throwIfAborted()
      rememberPasskeyRPID(passkey.rpID)
      if (result.require_verification && result.flow_token) {
        setChallenge({
          flow_token: result.flow_token,
          expires_at: result.expires_at,
          methods: result.methods,
        })
        return
      }
      if (!result.access_token || !result.user) {
        throw new Error(t('auth.passkeyFailed'))
      }
      completeLogin({ access_token: result.access_token, user: result.user })
    } catch (caught) {
      if (controller.signal.aborted) return
      if (isPasskeyCancellation(caught)) {
        toast.info(t('auth.passkeyCancelled'))
      } else {
        const message = caught instanceof ApiError ? caught.message : t('auth.passkeyFailed')
        setError(message)
        toast.error(message)
      }
    } finally {
      if (passkeyOperation.current === controller) passkeyOperation.current = null
      setPasskeyBusy(false)
    }
  }

  async function sendCode() {
    if (!form.email.trim()) return
    setCodeBusy(true)
    try {
      await api.get(`/api/verification?email=${encodeURIComponent(form.email.trim())}`)
      toast.success(t('auth.codeSent'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setCodeBusy(false)
    }
  }

  async function startOAuth(provider: string) {
    setOauthBusy(provider)
    try {
      const stateResult = await api.post<string | { state?: string; flow_token?: string; authorization_url?: string }>(
        '/api/oauth/state',
        { provider, intent: 'login' }
      )
      const state =
        typeof stateResult === 'string'
          ? stateResult
          : stateResult.flow_token ?? stateResult.state ?? ''
      const authorizationUrl =
        typeof stateResult === 'object' ? stateResult.authorization_url : undefined
      if (!state) throw new Error(t('auth.oauthFailed'))
      const origin = window.location.origin
      let url = authorizationUrl ?? ''
      if (!url && status) {
        if (provider === 'github' && status.github_client_id) {
          url = `https://github.com/login/oauth/authorize?client_id=${status.github_client_id}&state=${state}&scope=user:email`
        } else if (provider === 'linuxdo' && status.linuxdo_client_id) {
          url = `https://connect.linux.do/oauth2/authorize?response_type=code&client_id=${status.linuxdo_client_id}&state=${state}`
        } else if (
          provider === 'oidc' &&
          status.oidc_authorization_endpoint &&
          status.oidc_client_id
        ) {
          const target = new URL(status.oidc_authorization_endpoint)
          target.searchParams.set('client_id', status.oidc_client_id)
          target.searchParams.set('redirect_uri', `${origin}/oauth/oidc`)
          target.searchParams.set('response_type', 'code')
          target.searchParams.set('scope', 'openid profile email')
          target.searchParams.set('state', state)
          url = target.toString()
        } else if (provider === 'discord' && status.discord_client_id) {
          const target = new URL('https://discord.com/oauth2/authorize')
          target.searchParams.set('client_id', status.discord_client_id)
          target.searchParams.set('redirect_uri', `${origin}/oauth/discord`)
          target.searchParams.set('response_type', 'code')
          target.searchParams.set('scope', 'identify openid')
          target.searchParams.set('state', state)
          url = target.toString()
        }
      }
      if (!url) throw new Error(t('auth.oauthFailed'))
      window.location.assign(url)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('auth.oauthFailed'))
      setOauthBusy('')
    }
  }

  const oauthProviders = status
    ? [
        status.github_oauth && status.github_client_id
          ? { id: 'github', label: 'GitHub' }
          : null,
        status.linuxdo_oauth && status.linuxdo_client_id
          ? { id: 'linuxdo', label: 'LinuxDO' }
          : null,
        status.oidc_enabled && status.oidc_client_id && status.oidc_authorization_endpoint
          ? { id: 'oidc', label: 'OIDC' }
          : null,
        status.discord_oauth && status.discord_client_id
          ? { id: 'discord', label: 'Discord' }
          : null,
      ].filter((item): item is { id: string; label: string } => Boolean(item))
    : []

  const isSignIn = props.mode === 'sign-in'
  const passkeyLoginEnabled = isSignIn && Boolean(status?.passkey_login)

  if (challenge) {
    return (
      <div>
        <p className='text-[10px] uppercase tracking-[0.2em] text-accent'>{t('common.signIn')}</p>
        <h1 className='mt-3 text-[2rem] font-medium leading-[1.05] tracking-[-0.04em]'>
          {t('auth.otpTitle')}
        </h1>
        <LoginVerification
          flowToken={challenge.flow_token}
          expiresAt={challenge.expires_at}
          methods={challenge.methods}
          onSession={completeLogin}
          onCancel={() => setChallenge(null)}
        />
      </div>
    )
  }

  return (
    <div>
      <p className='text-[10px] uppercase tracking-[0.2em] text-accent'>
        {isSignIn ? t('common.signIn') : t('common.signUp')}
      </p>
      <h1 className='mt-3 text-[2rem] font-medium leading-[1.05] tracking-[-0.04em]'>
        {isSignIn ? t('auth.signInTitle') : t('auth.signUpTitle')}
      </h1>
      <p className='mt-2 text-[13px] leading-6 text-muted'>
        {isSignIn ? t('auth.signInSubtitle') : t('auth.signUpSubtitle')}
      </p>

      <form onSubmit={submit} className='mt-8 space-y-4'>
        <div>
          <Label htmlFor='username'>{t('auth.username')}</Label>
          <div className='relative'>
            <User className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle' />
            <Input
              id='username'
              autoComplete='username'
              value={form.username}
              onChange={(event) => update('username', event.target.value)}
              className='pl-9'
              placeholder='your-handle'
              required
            />
          </div>
        </div>

        {!isSignIn ? (
          <div>
            <Label htmlFor='email'>{t('auth.email')}</Label>
            <div className='relative'>
              <Mail className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle' />
              <Input
                id='email'
                type='email'
                autoComplete='email'
                value={form.email}
                onChange={(event) => update('email', event.target.value)}
                className='pl-9'
                placeholder='you@company.com'
                required
              />
            </div>
          </div>
        ) : null}

        {!isSignIn ? (
          <div>
            <Label htmlFor='code'>
              {t('auth.emailCode')} <span className='font-normal text-subtle'>({t('common.optional')})</span>
            </Label>
            <div className='flex gap-2'>
              <Input
                id='code'
                inputMode='numeric'
                value={form.code}
                onChange={(event) => update('code', event.target.value)}
                placeholder='000000'
                className='font-mono tracking-[0.2em]'
              />
              <Button type='button' variant='outline' className='shrink-0' onClick={sendCode} disabled={codeBusy}>
                {codeBusy ? <Loader2 className='size-3.5 animate-spin' /> : null}
                {t('auth.sendCode')}
              </Button>
            </div>
          </div>
        ) : null}

        <div>
          <div className='flex items-center justify-between'>
            <Label htmlFor='password'>{t('auth.password')}</Label>
            {isSignIn ? (
              <Link
                href={localePath(props.locale, '/forgot-password')}
                className='mb-1.5 text-[11px] text-accent hover:underline'
              >
                {t('auth.forgotPassword')}
              </Link>
            ) : null}
          </div>
          <div className='relative'>
            <LockKeyhole className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle' />
            <Input
              id='password'
              type={showPassword ? 'text' : 'password'}
              autoComplete={isSignIn ? 'current-password' : 'new-password'}
              value={form.password}
              onChange={(event) => update('password', event.target.value)}
              className='pl-9 pr-10'
              placeholder='••••••••'
              required
            />
            <button
              type='button'
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className='absolute right-3 top-1/2 -translate-y-1/2 text-subtle hover:text-ink'
            >
              {showPassword ? <EyeOff className='size-4' /> : <Eye className='size-4' />}
            </button>
          </div>
        </div>

        {!isSignIn ? (
          <div>
            <Label htmlFor='confirm'>{t('auth.confirmPassword')}</Label>
            <Input
              id='confirm'
              type='password'
              autoComplete='new-password'
              value={form.confirmPassword}
              onChange={(event) => update('confirmPassword', event.target.value)}
              placeholder='••••••••'
              required
            />
          </div>
        ) : (
          <label className='flex cursor-pointer items-center gap-2 text-[12px] text-muted'>
            <input
              type='checkbox'
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
              className='size-3.5 rounded-[3px] border-line accent-[var(--accent)]'
            />
            {t('auth.rememberMe')}
          </label>
        )}

        {error ? (
          <p role='alert' className='rounded-sm border border-danger/20 bg-danger-soft px-3 py-2 text-[12px] text-danger'>
            {error}
          </p>
        ) : null}

        <Button type='submit' size='lg' className='w-full' disabled={loading}>
          {loading ? <Loader2 className='size-4 animate-spin' /> : null}
          {isSignIn ? t('auth.login') : t('auth.register')}
          {!loading ? <ArrowRight className='size-4' /> : null}
        </Button>
      </form>

      {oauthProviders.length > 0 || passkeyLoginEnabled ? (
        <div className='mt-6'>
          <div className='flex items-center gap-3 text-[10px] uppercase tracking-[0.16em] text-subtle'>
            <span className='h-px flex-1 bg-line' />
            {t('auth.orContinue')}
            <span className='h-px flex-1 bg-line' />
          </div>
          <div className='mt-3 space-y-2'>
            {passkeyLoginEnabled ? (
              <>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  className='w-full'
                  disabled={passkeyBusy || !passkeySupported}
                  onClick={() => void signInWithPasskey()}
                >
                  {passkeyBusy ? (
                    <Loader2 className='size-3.5 animate-spin' />
                  ) : (
                    <KeyRound className='size-3.5' />
                  )}
                  {t('auth.signInWithPasskey')}
                </Button>
                <PasskeyDomainSelector
                  domains={passkeyDomains}
                  value={passkeyRPID}
                  onChange={setPasskeyRPID}
                  disabled={passkeyBusy || !passkeySupported}
                  configuredRPIDs={status?.passkey_rp_ids}
                />
                {!passkeySupported ? (
                  <p className='text-center text-[10px] text-subtle'>
                    {t('auth.passkeyUnsupported')}
                  </p>
                ) : null}
              </>
            ) : null}
            {oauthProviders.length > 0 ? (
              <div className='grid grid-cols-2 gap-2'>
                {oauthProviders.map((provider) => (
                  <Button
                    key={provider.id}
                    type='button'
                    variant='outline'
                    size='sm'
                    disabled={Boolean(oauthBusy)}
                    onClick={() => startOAuth(provider.id)}
                  >
                    {oauthBusy === provider.id ? (
                      <Loader2 className='size-3.5 animate-spin' />
                    ) : null}
                    {provider.label}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <p className='mt-6 text-center text-[12px] text-muted'>
        {isSignIn ? t('auth.noAccount') : t('auth.haveAccount')}{' '}
        <Link
          href={localePath(props.locale, isSignIn ? '/sign-up' : '/sign-in')}
          className='font-medium text-accent hover:underline'
        >
          {isSignIn ? t('auth.register') : t('auth.login')}
        </Link>
      </p>

      <p className='mt-8 text-center text-[10px] leading-5 text-subtle'>
        {t('auth.terms')}{' '}
        <Link href={localePath(props.locale, '/user-agreement')} className='underline hover:text-ink'>
          {t('auth.termsLink')}
        </Link>{' '}
        {t('auth.and')}{' '}
        <Link href={localePath(props.locale, '/privacy-policy')} className='underline hover:text-ink'>
          {t('auth.privacyLink')}
        </Link>
      </p>

      <div className='mt-8 border-t border-line pt-6'>
        <button
          type='button'
          onClick={() => {
            setSession(
              {
                id: 0,
                username: 'demo',
                display_name: 'Demo operator',
                email: 'demo@example.com',
                role: 100,
                status: 1,
                group: 'default',
              },
              'demo'
            )
            router.push(localePath(props.locale, '/console'))
          }}
          className='group flex w-full items-center justify-center gap-2 rounded-sm border border-dashed border-line-strong px-3 py-2.5 text-[11px] text-muted transition-colors hover:border-accent/40 hover:text-ink'
        >
          <Sparkles className='size-3.5 text-brass' />
          Explore the demo workspace
          <ArrowRight className='size-3 transition-transform group-hover:translate-x-0.5' />
        </button>
        <p className='mt-2 text-center text-[9px] text-subtle'>
          Illustrative data only · no requests are sent to a provider
        </p>
      </div>
    </div>
  )
}
