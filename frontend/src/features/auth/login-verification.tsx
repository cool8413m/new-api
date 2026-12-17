'use client'

import { KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { useI18n } from '@/i18n/provider'
import { api, ApiError } from '@/lib/api'
import type { AuthUser } from '@/stores/auth'

import {
  beginLoginPasskey,
  finishLoginPasskey,
  isPasskeyCancellation,
  isPasskeySupported,
  rememberPasskeyRPID,
  requestPasskeyAssertion,
  type LoginChallengeMethod,
  type PasskeyDomains,
} from './passkey'
import { PasskeyDomainSelector } from './passkey-domain-selector'

export type LoginSession = {
  access_token: string
  user: AuthUser
}

export function LoginVerification(props: {
  flowToken: string
  expiresAt?: number
  methods?: LoginChallengeMethod[]
  onSession: (session: LoginSession) => void
  onCancel?: () => void
}) {
  const { t } = useI18n()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [selectedMethod, setSelectedMethod] = useState('')
  const [passkeySupported, setPasskeySupported] = useState(false)
  const [passkeyDomains, setPasskeyDomains] = useState<PasskeyDomains | null>(null)
  const [passkeyRPID, setPasskeyRPID] = useState<string | undefined>(undefined)
  const passkeyOperation = useRef<AbortController | null>(null)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPasskeySupported(isPasskeySupported())
    return () => passkeyOperation.current?.abort()
  }, [])

  const serverMethods: LoginChallengeMethod[] =
    props.methods && props.methods.length > 0
      ? props.methods
      : [{ method: '2fa', available: true }]

  const canUse2fa = serverMethods.some((option) => option.method === '2fa' && option.available)
  const passkeyOption = serverMethods.find((option) => option.method === 'passkey')
  const canUsePasskey = Boolean(passkeyOption?.available && passkeySupported)
  const availableMethods = [
    ...(canUsePasskey ? ['passkey'] : []),
    ...(canUse2fa ? ['2fa'] : []),
  ]
  const activeMethod = availableMethods.includes(selectedMethod)
    ? selectedMethod
    : availableMethods[0]
  const unavailableReasons = serverMethods
    .filter((option) => {
      if (option.available) return false
      if (option.method === 'passkey' && !passkeySupported) return false
      return Boolean(option.reason)
    })
    .map((option) => option.reason)

  function ensureNotExpired() {
    if (props.expiresAt && props.expiresAt * 1000 <= Date.now()) {
      setError(t('auth.sessionExpired'))
      return false
    }
    return true
  }

  async function verifyCode() {
    if (!code.trim() || busy) return
    if (!ensureNotExpired()) return
    setBusy(true)
    setError('')
    try {
      const session = await api.post<LoginSession>(
        '/api/user/login/2fa',
        {
          flow_token: props.flowToken,
          method: '2fa',
          code: code.trim(),
        },
        { skipAuth: true }
      )
      if (!session.access_token || !session.user) {
        throw new Error(t('auth.otpInvalid'))
      }
      props.onSession(session)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('auth.otpInvalid'))
    } finally {
      setBusy(false)
    }
  }

  async function verifyPasskey() {
    if (busy) return
    if (!ensureNotExpired()) return
    if (!passkeySupported || !navigator.credentials) {
      setError(t('auth.passkeyUnsupported'))
      return
    }
    const controller = new AbortController()
    passkeyOperation.current = controller
    setBusy(true)
    setError('')
    try {
      const passkey = await requestPasskeyAssertion(
        (rpID) => beginLoginPasskey(props.flowToken, rpID, controller.signal),
        controller.signal,
        { rpID: passkeyRPID, onDomains: setPasskeyDomains }
      )
      const result = await finishLoginPasskey(
        props.flowToken,
        passkey.flowToken,
        passkey.assertion,
        controller.signal
      )
      controller.signal.throwIfAborted()
      if (!result.access_token || !result.user) {
        throw new Error(t('auth.passkeyFailed'))
      }
      rememberPasskeyRPID(passkey.rpID)
      props.onSession({ access_token: result.access_token, user: result.user })
    } catch (caught) {
      if (isPasskeyCancellation(caught)) {
        setError(t('auth.passkeyCancelled'))
      } else {
        setError(caught instanceof ApiError ? caught.message : t('auth.passkeyFailed'))
      }
    } finally {
      if (passkeyOperation.current === controller) passkeyOperation.current = null
      setBusy(false)
    }
  }

  function verify() {
    if (activeMethod === 'passkey') {
      void verifyPasskey()
      return
    }
    void verifyCode()
  }

  const canSubmit =
    activeMethod === 'passkey'
      ? passkeySupported
      : Boolean(code.trim()) && activeMethod === '2fa'

  return (
    <div className='mt-8 space-y-4'>
      {availableMethods.length === 0 ? (
        <div className='space-y-2'>
          <p className='text-[12px] text-muted'>{t('auth.passkeyNoMethods')}</p>
          {passkeyOption?.available && !passkeySupported ? (
            <p className='text-[11px] text-warning'>{t('auth.passkeyUnsupported')}</p>
          ) : null}
          {unavailableReasons.map((reason, index) => (
            <p key={`${reason}-${index}`} className='text-[11px] text-warning'>
              {reason}
            </p>
          ))}
        </div>
      ) : (
        <>
          {availableMethods.length > 1 ? (
            <div className='grid grid-cols-2 gap-2'>
              {availableMethods.map((method) => (
                <Button
                  key={method}
                  type='button'
                  size='sm'
                  variant={activeMethod === method ? 'secondary' : 'outline'}
                  disabled={busy}
                  onClick={() => {
                    setSelectedMethod(method)
                    setError('')
                  }}
                >
                  {method === 'passkey' ? (
                    <KeyRound className='size-3.5' />
                  ) : (
                    <ShieldCheck className='size-3.5' />
                  )}
                  {method === 'passkey' ? t('auth.passkeyMethod') : t('auth.otpCode')}
                </Button>
              ))}
            </div>
          ) : null}

          {activeMethod === 'passkey' ? (
            <div className='space-y-3'>
              <div className='flex items-start gap-3 rounded-sm border border-accent/20 bg-accent/5 px-3 py-2.5'>
                <KeyRound className='mt-0.5 size-4 text-accent' />
                <p className='text-[11.5px] leading-5 text-muted'>
                  {t('auth.passkeyChallengeHint')}
                </p>
              </div>
              <PasskeyDomainSelector
                domains={passkeyDomains}
                value={passkeyRPID}
                onChange={setPasskeyRPID}
                disabled={busy}
              />
              {!passkeySupported ? (
                <p className='text-[11px] text-warning'>{t('auth.passkeyUnsupported')}</p>
              ) : null}
            </div>
          ) : (
            <div>
              <Label htmlFor='otp-code'>{t('auth.otpCode')}</Label>
              <Input
                id='otp-code'
                inputMode='numeric'
                autoComplete='one-time-code'
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder='000000'
                className='font-mono text-[16px] tracking-[0.3em]'
              />
            </div>
          )}

          {error ? (
            <p role='alert' className='text-[11px] text-danger'>
              {error}
            </p>
          ) : null}
          <Button className='w-full' onClick={verify} disabled={busy || !canSubmit}>
            {busy ? <Loader2 className='size-4 animate-spin' /> : null}
            {activeMethod === 'passkey' ? t('auth.signInWithPasskey') : t('auth.verify')}
          </Button>
        </>
      )}

      {availableMethods.length === 0 && error ? (
        <p role='alert' className='text-[11px] text-danger'>
          {error}
        </p>
      ) : null}

      {props.onCancel ? (
        <Button variant='ghost' className='w-full' onClick={props.onCancel}>
          {t('auth.backToSignIn')}
        </Button>
      ) : null}
    </div>
  )
}
