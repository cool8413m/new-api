'use client'

import { KeyRound, Loader2, ShieldCheck } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n/provider'
import { api, ApiError } from '@/lib/api'

import {
  beginPasskeyVerification,
  finishPasskeyVerification,
  isPasskeyCancellation,
  isPasskeySupported,
  rememberPasskeyRPID,
  requestPasskeyAssertion,
  type PasskeyDomains,
} from './passkey'
import { PasskeyDomainSelector } from './passkey-domain-selector'

type MethodOption = {
  method: string
  available: boolean
  reason?: string
}

type Requirements = {
  scope: string
  methods: MethodOption[]
  password_encryption_enabled: boolean
}

export function SecureVerificationDialog(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  scope: string
  context?: Record<string, unknown>
  onVerified: (proofToken: string) => void
}) {
  const { t } = useI18n()
  const { open, scope, onOpenChange } = props
  const [requirements, setRequirements] = useState<Requirements | null>(null)
  const [method, setMethod] = useState('')
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)
  const [passkeyDomains, setPasskeyDomains] = useState<PasskeyDomains | null>(null)
  const [passkeyRPID, setPasskeyRPID] = useState<string | undefined>(undefined)
  const passkeyOperation = useRef<AbortController | null>(null)
  const passkeySupported = isPasskeySupported()

  useEffect(() => () => passkeyOperation.current?.abort(), [])

  useEffect(() => {
    if (!open) {
      passkeyOperation.current?.abort()
      passkeyOperation.current = null
      return
    }
    let cancelled = false
    api
      .get<Requirements>(`/api/verify/methods?scope=${encodeURIComponent(scope)}`)
      .then((result) => {
        if (cancelled) return
        setRequirements(result)
        const supported = isPasskeySupported()
        const first = result.methods.find(
          (option) =>
            option.available && (option.method !== 'passkey' || supported)
        )
        setMethod(first?.method ?? '')
        setValue('')
        setPasskeyDomains(null)
        setPasskeyRPID(undefined)
      })
      .catch((caught) => {
        if (cancelled) return
        toast.error(caught instanceof Error ? caught.message : t('common.error'))
        onOpenChange(false)
      })
    return () => {
      cancelled = true
    }
  }, [open, scope, onOpenChange, t])

  async function verify() {
    if (method === 'passkey') {
      await verifyWithPasskey()
      return
    }
    if (!method || !value) return
    setBusy(true)
    try {
      const proof = await api.post<{ proof_token: string }>('/api/verify', {
        method,
        scope: props.scope,
        context: props.context,
        ...(method === 'password'
          ? { password: value }
          : { code: value.trim() }),
      })
      props.onVerified(proof.proof_token)
      props.onOpenChange(false)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function verifyWithPasskey() {
    if (busy) return
    if (!passkeySupported || !navigator.credentials) {
      toast.error(t('auth.passkeyUnsupported'))
      return
    }
    const controller = new AbortController()
    passkeyOperation.current = controller
    setBusy(true)
    try {
      const passkey = await requestPasskeyAssertion(
        (rpID) =>
          beginPasskeyVerification(
            { scope: props.scope, context: props.context },
            rpID,
            controller.signal
          ),
        controller.signal,
        { rpID: passkeyRPID, onDomains: setPasskeyDomains }
      )
      const proof = await finishPasskeyVerification(
        passkey.flowToken,
        passkey.assertion,
        controller.signal
      )
      controller.signal.throwIfAborted()
      if (!proof.proof_token || proof.scope !== props.scope) {
        throw new Error(t('securityVerify.passkeyFailed'))
      }
      rememberPasskeyRPID(passkey.rpID)
      if (passkeyOperation.current === controller) passkeyOperation.current = null
      props.onVerified(proof.proof_token)
      props.onOpenChange(false)
    } catch (caught) {
      if (controller.signal.aborted) return
      if (isPasskeyCancellation(caught)) {
        toast.info(t('auth.passkeyCancelled'))
      } else {
        toast.error(
          caught instanceof ApiError ? caught.message : t('securityVerify.passkeyFailed')
        )
      }
    } finally {
      if (passkeyOperation.current === controller) passkeyOperation.current = null
      setBusy(false)
    }
  }

  const available =
    requirements?.methods.filter(
      (option) =>
        option.available &&
        (option.method !== 'passkey' || passkeySupported)
    ) ?? []
  const selected = requirements?.methods.find((option) => option.method === method)
  const isPassword = method === 'password'
  const isPasskey = method === 'passkey'
  const blocked = Boolean(requirements?.password_encryption_enabled && isPassword)

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className='max-w-sm'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <ShieldCheck className='size-4 text-accent' />
            {t('securityVerify.title')}
          </DialogTitle>
          <DialogDescription>{t('securityVerify.description')}</DialogDescription>
        </DialogHeader>

        {requirements ? (
          available.length === 0 ? (
            <div className='space-y-2'>
              <p className='text-[11px] text-warning'>{t('securityVerify.unavailable')}</p>
              {requirements.methods.map((option) => (
                <p key={option.method} className='text-[10px] text-warning'>
                  {option.method === 'passkey'
                    ? t('securityVerify.methodPasskey')
                    : option.method === '2fa'
                      ? t('securityVerify.method2fa')
                      : option.method === 'password'
                        ? t('securityVerify.methodPassword')
                        : option.method}
                  {option.reason ? ` · ${option.reason}` : ''}
                </p>
              ))}
            </div>
          ) : (
            <div className='space-y-3'>
              {requirements.methods.length > 1 ? (
                <div>
                  <Label>{t('securityVerify.method')}</Label>
                  <Select value={method} onValueChange={setMethod}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {requirements.methods.map((option) => (
                        <SelectItem
                          key={option.method}
                          value={option.method}
                          disabled={
                            !option.available ||
                            (option.method === 'passkey' && !passkeySupported)
                          }
                        >
                          {option.method === '2fa'
                            ? t('securityVerify.method2fa')
                            : option.method === 'passkey'
                              ? t('securityVerify.methodPasskey')
                              : option.method === 'password'
                                ? t('securityVerify.methodPassword')
                                : option.method}
                          {option.available ? '' : ` · ${option.reason ?? ''}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}

              {isPasskey ? (
                <div className='space-y-3'>
                  <div className='flex items-start gap-2 rounded-sm border border-accent/20 bg-accent/5 px-3 py-2.5'>
                    <KeyRound className='mt-0.5 size-4 shrink-0 text-accent' />
                    <p className='text-[11px] leading-5 text-muted'>
                      {t('securityVerify.passkeyHint')}
                    </p>
                  </div>
                  <PasskeyDomainSelector
                    domains={passkeyDomains}
                    value={passkeyRPID}
                    onChange={setPasskeyRPID}
                    disabled={busy}
                  />
                </div>
              ) : (
                <div>
                  <Label htmlFor='security-value'>
                    {isPassword ? t('auth.password') : t('securityVerify.code')}
                  </Label>
                  <Input
                    id='security-value'
                    type={isPassword ? 'password' : 'text'}
                    inputMode={isPassword ? undefined : 'numeric'}
                    autoComplete={isPassword ? 'current-password' : 'one-time-code'}
                    value={value}
                    onChange={(event) => setValue(event.target.value)}
                    placeholder={isPassword ? '' : '000000'}
                  />
                  {selected && !selected.available ? (
                    <p className='mt-1 text-[10px] text-warning'>{selected.reason}</p>
                  ) : null}
                  {blocked ? (
                    <p className='mt-1 text-[10px] text-warning'>{t('securityVerify.encrypted')}</p>
                  ) : null}
                </div>
              )}
            </div>
          )
        ) : (
          <p className='text-[11px] text-muted'>{t('common.loading')}</p>
        )}

        <DialogFooter>
          <Button variant='outline' size='sm' onClick={() => props.onOpenChange(false)}>
            {t('common.cancel')}
          </Button>
          <Button
            size='sm'
            onClick={() => void verify()}
            disabled={
              busy ||
              !method ||
              (isPasskey ? !passkeySupported : !value) ||
              blocked
            }
          >
            {busy ? <Loader2 className='size-3.5 animate-spin' /> : null}
            {t('common.confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
