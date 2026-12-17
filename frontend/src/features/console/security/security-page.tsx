'use client'

import {
  Copy,
  KeyRound,
  Laptop,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Smartphone,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader } from '@/components/console/page-header'
import {
  beginPasskeyRegistration,
  buildRegistrationResult,
  createPasskeyCredential,
  deletePasskey,
  finishPasskeyRegistration,
  isPasskeyCancellation,
  isPasskeySupported,
  prepareCredentialCreationOptions,
} from '@/features/auth/passkey'
import { SecureVerificationDialog } from '@/features/auth/secure-verification'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label } from '@/components/ui/input'
import { useI18n } from '@/i18n/provider'
import { localePath } from '@/i18n/config'
import { useRouter } from 'next/navigation'
import { api, ApiError } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { useRemote } from '@/lib/use-remote'
import { useAuthStore } from '@/stores/auth'

type SessionView = {
  sid: string
  current: boolean
  login_method: string
  ip: string
  user_agent: string
  created_at: number
  last_active_at: number
  expires_at: number
}

type TwoFAStatus = {
  enabled: boolean
  locked: boolean
  backup_codes_remaining?: number
}

type TwoFASetup = {
  secret: string
  qr_code_data: string
  backup_codes: string[]
  flow_token: string
}

type PasskeyStatus = {
  enabled: boolean
  last_used_at?: string | null
  backup_eligible?: boolean
  backup_state?: boolean
}

type AccessTokenItem = {
  id: number
  name: string
  token_hint: string
  scopes: string[]
  created_at: number
  last_used_at: number
  expires_at: number
}

type AccessTokenList = { items: AccessTokenItem[] }

type ScopeCatalog = {
  resources: Array<{
    resource: string
    label_key: string
    actions: Array<{ action: string; label_key: string }>
  }>
}

async function fetchScopeCatalog(): Promise<ScopeCatalog> {
  return api.get<ScopeCatalog>('/api/user/access_tokens/scopes')
}

export function SecurityPage() {
  const { t, locale } = useI18n()
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const setSession = useAuthStore((state) => state.setSession)

  const sessions = useRemote<SessionView[]>('/api/user/sessions', [])
  const tokens = useRemote<AccessTokenList>('/api/user/access_tokens', { items: [] })
  const twofa = useRemote<TwoFAStatus>('/api/user/2fa/status', { enabled: false, locked: false })
  const passkey = useRemote<PasskeyStatus>('/api/user/passkey', { enabled: false })

  const [passkeySupported, setPasskeySupported] = useState(false)
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  const [passkeyRemoveOpen, setPasskeyRemoveOpen] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPasskeySupported(isPasskeySupported())
  }, [])

  const [verify, setVerify] = useState<{
    scope: string
    context?: Record<string, unknown>
    run: (proof: string) => void
  } | null>(null)

  const [passwordOpen, setPasswordOpen] = useState(false)
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' })

  const [setup, setSetup] = useState<TwoFASetup | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null)

  const [tokenOpen, setTokenOpen] = useState(false)
  const [tokenName, setTokenName] = useState('')
  const [tokenDays, setTokenDays] = useState('30')
  const [catalog, setCatalog] = useState<ScopeCatalog | null>(null)
  const [scopes, setScopes] = useState<Set<string>>(new Set())
  const [createdToken, setCreatedToken] = useState('')
  const [revokeTarget, setRevokeTarget] = useState<AccessTokenItem | null>(null)
  const [revokeSessionTarget, setRevokeSessionTarget] = useState<SessionView | null>(null)

  const scopeGroups = useMemo(() => catalog?.resources ?? [], [catalog])
  const passkeyLastUsed =
    passkey.data.last_used_at && !Number.isNaN(Date.parse(passkey.data.last_used_at))
      ? formatDate(passkey.data.last_used_at, locale)
      : t('common.never')

  function applyRotation(result: { access_token?: string } | null | undefined) {
    if (result?.access_token && user) setSession(user, result.access_token)
  }

  async function changePassword(proof: string) {
    setBusy(true)
    try {
      const result = await api.put<{ access_token?: string }>(
        '/api/user/self',
        {
          password: passwordForm.next,
          original_password: passwordForm.current,
        },
        { headers: { 'X-Security-Proof': proof } }
      )
      applyRotation(result)
      toast.success(t('console.security.passwordChanged'))
      setPasswordOpen(false)
      setPasswordForm({ current: '', next: '', confirm: '' })
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function registerPasskey(proof: string) {
    if (!passkeySupported || !navigator.credentials) {
      toast.error(t('auth.passkeyUnsupported'))
      return
    }
    setPasskeyBusy(true)
    try {
      const begin = await beginPasskeyRegistration(proof)
      if (!begin.flow_token) {
        throw new Error(t('console.security.passkeyFailed'))
      }
      const credential = await createPasskeyCredential(
        prepareCredentialCreationOptions(begin.options ?? begin)
      )
      if (!credential) {
        toast.info(t('auth.passkeyCancelled'))
        return
      }
      const attestation = buildRegistrationResult(credential)
      if (!attestation) {
        throw new Error(t('console.security.passkeyFailed'))
      }
      const result = await finishPasskeyRegistration(begin.flow_token, attestation)
      applyRotation(result)
      passkey.refresh()
      toast.success(t('console.security.passkeyRegistered'))
    } catch (caught) {
      if (isPasskeyCancellation(caught)) {
        toast.info(t('auth.passkeyCancelled'))
      } else {
        toast.error(
          caught instanceof ApiError ? caught.message : t('console.security.passkeyFailed')
        )
      }
    } finally {
      setPasskeyBusy(false)
    }
  }

  async function removePasskey(proof: string) {
    setPasskeyBusy(true)
    try {
      const result = await deletePasskey(proof)
      applyRotation(result)
      passkey.refresh()
      toast.success(t('console.security.passkeyRemoved'))
    } catch (caught) {
      toast.error(
        caught instanceof ApiError ? caught.message : t('console.security.passkeyFailed')
      )
    } finally {
      setPasskeyBusy(false)
    }
  }

  function submitPassword() {
    if (passwordForm.next !== passwordForm.confirm) {
      toast.error(t('console.security.passwordMismatch'))
      return
    }
    setVerify({
      scope: 'account.password.change',
      run: (proof) => void changePassword(proof),
    })
  }

  async function startTwoFA(proof: string) {
    setBusy(true)
    try {
      const result = await api.post<TwoFASetup>('/api/user/2fa/setup', undefined, {
        headers: { 'X-Security-Proof': proof },
      })
      setSetup(result)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function enableTwoFA() {
    if (!setup || !code.trim()) return
    setBusy(true)
    try {
      const result = await api.post<{ access_token?: string }>('/api/user/2fa/enable', {
        flow_token: setup.flow_token,
        code: code.trim(),
      })
      applyRotation(result)
      setBackupCodes(setup.backup_codes)
      setSetup(null)
      setCode('')
      twofa.refresh()
      toast.success(t('console.security.twoFactorEnabled'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function disableTwoFA(proof: string) {
    setBusy(true)
    try {
      const result = await api.post<{ access_token?: string }>('/api/user/2fa/disable', undefined, {
        headers: { 'X-Security-Proof': proof },
      })
      applyRotation(result)
      toast.success(t('console.security.twoFactorDisabled'))
      twofa.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function regenerateBackupCodes(proof: string) {
    try {
      const result = await api.post<{ backup_codes: string[]; access_token?: string }>(
        '/api/user/2fa/backup_codes',
        undefined,
        { headers: { 'X-Security-Proof': proof } }
      )
      applyRotation(result)
      setBackupCodes(result.backup_codes ?? [])
      twofa.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function revokeSession(session: SessionView) {
    try {
      await api.delete(`/api/user/sessions/${session.sid}`)
      sessions.refresh()
      toast.success(t('common.success'))
      if (session.current) {
        useAuthStore.getState().clear()
        router.push(localePath(locale, '/'))
      }
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function revokeOthers() {
    try {
      await api.post('/api/user/sessions/revoke-others')
      sessions.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function openTokenDialog() {
    setTokenOpen(true)
    setTokenName('')
    setTokenDays('30')
    setScopes(new Set())
    setCreatedToken('')
    if (!catalog) {
      try {
        setCatalog(await fetchScopeCatalog())
      } catch (caught) {
        toast.error(caught instanceof Error ? caught.message : t('common.error'))
      }
    }
  }

  function toggleScope(scope: string) {
    setScopes((current) => {
      const next = new Set(current)
      if (next.has(scope)) next.delete(scope)
      else next.add(scope)
      return next
    })
  }

  async function createToken(proof: string) {
    const scopeList = [...scopes].sort()
    const expiresAt =
      tokenDays === '0' ? 0 : Math.floor(Date.now() / 1000) + Number(tokenDays) * 86400
    setBusy(true)
    try {
      const result = await api.post<{ token: string }>(
        '/api/user/access_tokens',
        { name: tokenName.trim(), scopes: scopeList, expires_at: expiresAt },
        { headers: { 'X-Security-Proof': proof } }
      )
      setCreatedToken(result.token)
      tokens.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  function submitToken() {
    if (!tokenName.trim() || scopes.size === 0) {
      toast.error(t('console.security.tokenScopeRequired'))
      return
    }
    const scopeList = [...scopes].sort()
    const expiresAt =
      tokenDays === '0' ? 0 : Math.floor(Date.now() / 1000) + Number(tokenDays) * 86400
    setVerify({
      scope: 'access_token.generate',
      context: { scopes: scopeList, expires_at: expiresAt },
      run: (proof) => void createToken(proof),
    })
  }

  async function revokeToken(item: AccessTokenItem, proof: string) {
    try {
      await api.delete(`/api/user/access_tokens/${item.id}`, {
        headers: { 'X-Security-Proof': proof },
      })
      toast.success(t('common.success'))
      tokens.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(t('common.copied'))
    } catch {
      toast.error(t('common.error'))
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.personal')}
        title={t('console.security.title')}
        description={t('console.security.subtitle')}
        actions={
          <Button
            variant='outline'
            size='sm'
            onClick={() => {
              sessions.refresh()
              tokens.refresh()
              twofa.refresh()
              passkey.refresh()
            }}
          >
            <RefreshCw className='size-3.5' />
            {t('common.refresh')}
          </Button>
        }
      />

      <div className='grid gap-4 lg:grid-cols-3'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle className='flex items-center gap-2'>
                <LockKeyhole className='size-4 text-accent' />
                {t('console.security.password')}
              </CardTitle>
            </div>
            <Button variant='outline' size='sm' onClick={() => setPasswordOpen(true)}>
              {t('console.security.changePassword')}
            </Button>
          </CardHeader>
          <CardContent>
            <p className='text-[11px] leading-5 text-muted'>{t('console.security.passwordHint')}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle className='flex items-center gap-2'>
                <ShieldCheck className='size-4 text-accent' />
                {t('console.security.twoFactor')}
              </CardTitle>
            </div>
            <Badge variant={twofa.data.enabled ? 'success' : 'outline'}>
              {twofa.data.enabled ? t('common.enabled') : t('common.disabled')}
            </Badge>
          </CardHeader>
          <CardContent>
            <p className='text-[11px] leading-5 text-muted'>
              {twofa.data.enabled
                ? t('console.security.twoFactorOn')
                : t('console.security.twoFactorOff')}
            </p>
            {twofa.data.enabled && typeof twofa.data.backup_codes_remaining === 'number' ? (
              <p className='mt-1 text-[10px] text-subtle'>
                {t('console.security.backupRemaining')}: {twofa.data.backup_codes_remaining}
              </p>
            ) : null}
            <div className='mt-3 flex flex-wrap gap-2'>
              {twofa.data.enabled ? (
                <>
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() =>
                      setVerify({ scope: '2fa.disable', run: (proof) => void disableTwoFA(proof) })
                    }
                  >
                    <ShieldOff className='size-3.5' />
                    {t('console.security.disable2fa')}
                  </Button>
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() =>
                      setVerify({
                        scope: '2fa.backup_codes.regenerate',
                        run: (proof) => void regenerateBackupCodes(proof),
                      })
                    }
                  >
                    {t('console.security.regenerateBackup')}
                  </Button>
                </>
              ) : (
                <Button
                  size='sm'
                  onClick={() =>
                    setVerify({ scope: '2fa.setup', run: (proof) => void startTwoFA(proof) })
                  }
                  disabled={busy}
                >
                  {t('console.security.enable2fa')}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle className='flex items-center gap-2'>
                <KeyRound className='size-4 text-accent' />
                {t('console.security.passkeys')}
              </CardTitle>
            </div>
            <Badge variant={passkey.data.enabled ? 'success' : 'outline'}>
              {passkey.data.enabled
                ? t('console.security.passkeyRegisteredStatus')
                : t('console.security.passkeyNotRegistered')}
            </Badge>
          </CardHeader>
          <CardContent>
            <p className='text-[11px] leading-5 text-muted'>
              {t('console.security.passkeyHint')}
            </p>
            <div className='mt-2 flex flex-wrap gap-2'>
              <Badge variant={passkeySupported ? 'success' : 'warning'}>
                {passkeySupported
                  ? t('console.security.passkeyDeviceSupported')
                  : t('console.security.passkeyDeviceUnsupported')}
              </Badge>
            </div>
            {passkey.data.enabled ? (
              <p className='mt-1 text-[10px] text-subtle'>
                {t('console.security.lastUsed')}: {passkeyLastUsed}
              </p>
            ) : null}
            {passkey.error ? (
              <p role='alert' className='mt-2 text-[11px] text-danger'>
                {passkey.error}
              </p>
            ) : null}
            {!passkeySupported && !passkey.data.enabled ? (
              <p className='mt-2 text-[10px] leading-5 text-subtle'>
                {t('console.security.passkeyUnsupportedHint')}
              </p>
            ) : null}
            <div className='mt-3 flex flex-wrap gap-2'>
              {passkey.data.enabled ? (
                <Button
                  variant='outline'
                  size='sm'
                  className='text-danger'
                  disabled={passkeyBusy}
                  onClick={() => setPasskeyRemoveOpen(true)}
                >
                  {passkeyBusy ? (
                    <Loader2 className='size-3.5 animate-spin' />
                  ) : (
                    <Trash2 className='size-3.5' />
                  )}
                  {t('console.security.removePasskey')}
                </Button>
              ) : (
                <Button
                  size='sm'
                  disabled={!passkeySupported || passkeyBusy || passkey.loading}
                  onClick={() =>
                    setVerify({
                      scope: 'passkey.register',
                      run: (proof) => void registerPasskey(proof),
                    })
                  }
                >
                  {passkeyBusy ? (
                    <Loader2 className='size-3.5 animate-spin' />
                  ) : (
                    <KeyRound className='size-3.5' />
                  )}
                  {t('console.security.registerPasskey')}
                </Button>
              )}
              {passkey.error ? (
                <Button variant='ghost' size='sm' onClick={passkey.refresh}>
                  {t('common.retry')}
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.security.sessions')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.security.sessionsHint')}</p>
          </div>
          <Button variant='outline' size='sm' onClick={revokeOthers}>
            {t('console.security.revokeOthers')}
          </Button>
        </CardHeader>
        <CardContent className='space-y-2'>
          {sessions.data.length === 0 ? (
            <p className='py-6 text-center text-[11px] text-subtle'>{t('console.security.noSessions')}</p>
          ) : (
            sessions.data.map((session) => (
              <div
                key={session.sid}
                className='flex flex-col gap-2 rounded-[6px] border border-line px-3 py-3 sm:flex-row sm:items-center sm:justify-between'
              >
                <div className='flex items-center gap-3'>
                  <span className='grid size-8 place-items-center rounded-md border border-line bg-canvas text-muted'>
                    {/iphone|android|mobile/i.test(session.user_agent) ? (
                      <Smartphone className='size-3.5' />
                    ) : (
                      <Laptop className='size-3.5' />
                    )}
                  </span>
                  <div>
                    <p className='text-[12px] font-medium'>
                      {session.user_agent || t('console.security.unknownDevice')}
                      {session.current ? (
                        <Badge variant='accent' className='ml-2'>
                          {t('console.security.currentSession')}
                        </Badge>
                      ) : null}
                    </p>
                    <p className='text-[10px] text-subtle'>
                      {session.ip || '—'} · {formatDate(session.last_active_at * 1000, locale)}
                    </p>
                  </div>
                </div>
                <div className='flex items-center gap-2'>
                  <Badge variant='outline'>{session.login_method}</Badge>
                  <Button
                    variant='ghost'
                    size='sm'
                    className='text-danger'
                    onClick={() => setRevokeSessionTarget(session)}
                  >
                    {t('console.security.revoke')}
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.security.tokens')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.security.tokensHint')}</p>
          </div>
          <Button size='sm' onClick={openTokenDialog}>
            {t('console.security.createToken')}
          </Button>
        </CardHeader>
        <CardContent className='space-y-2'>
          {(tokens.data.items ?? []).length === 0 ? (
            <p className='py-6 text-center text-[11px] text-subtle'>{t('console.security.noTokens')}</p>
          ) : (
            (tokens.data.items ?? []).map((item) => (
              <div
                key={item.id}
                className='flex flex-col gap-2 rounded-[6px] border border-line px-3 py-3 sm:flex-row sm:items-center sm:justify-between'
              >
                <div>
                  <p className='text-[12px] font-medium'>{item.name}</p>
                  <p className='font-mono text-[10px] text-subtle'>
                    {item.token_hint} · {item.scopes.join(', ')}
                  </p>
                  <p className='text-[10px] text-subtle'>
                    {t('console.security.lastUsed')}:{' '}
                    {item.last_used_at ? formatDate(item.last_used_at * 1000, locale) : t('common.never')}
                  </p>
                </div>
                <Button
                  variant='ghost'
                  size='sm'
                  className='text-danger'
                  onClick={() => setRevokeTarget(item)}
                >
                  <Trash2 className='size-3.5' />
                  {t('common.delete')}
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={passwordOpen} onOpenChange={setPasswordOpen}>
        <DialogContent className='max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('console.security.changePassword')}</DialogTitle>
            <DialogDescription>{t('console.security.passwordHint')}</DialogDescription>
          </DialogHeader>
          <div className='space-y-3'>
            <div>
              <Label htmlFor='password-current'>{t('console.security.currentPassword')}</Label>
              <Input
                id='password-current'
                type='password'
                autoComplete='current-password'
                value={passwordForm.current}
                onChange={(event) => setPasswordForm({ ...passwordForm, current: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor='password-next'>{t('console.security.newPassword')}</Label>
              <Input
                id='password-next'
                type='password'
                autoComplete='new-password'
                value={passwordForm.next}
                onChange={(event) => setPasswordForm({ ...passwordForm, next: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor='password-confirm'>{t('auth.confirmPassword')}</Label>
              <Input
                id='password-confirm'
                type='password'
                autoComplete='new-password'
                value={passwordForm.confirm}
                onChange={(event) => setPasswordForm({ ...passwordForm, confirm: event.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setPasswordOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              size='sm'
              onClick={submitPassword}
              disabled={busy || !passwordForm.current || !passwordForm.next}
            >
              {busy ? <Loader2 className='size-3.5 animate-spin' /> : null}
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(setup)} onOpenChange={(open) => !open && setSetup(null)}>
        <DialogContent className='max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('console.security.enable2fa')}</DialogTitle>
            <DialogDescription>{t('console.security.scanHint')}</DialogDescription>
          </DialogHeader>
          {setup ? (
            <div className='space-y-3'>
              {setup.qr_code_data ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={setup.qr_code_data} alt='TOTP QR' className='mx-auto size-44 rounded-md bg-white p-2' />
              ) : null}
              <div>
                <Label>{t('console.security.secret')}</Label>
                <div className='flex items-center gap-2'>
                  <code className='min-w-0 flex-1 break-all rounded-sm border border-line bg-canvas px-3 py-2 font-mono text-[11px]'>
                    {setup.secret}
                  </code>
                  <Button variant='outline' size='sm' onClick={() => copy(setup.secret)}>
                    <Copy className='size-3.5' />
                  </Button>
                </div>
              </div>
              <div>
                <Label htmlFor='twofa-code'>{t('console.security.confirmCode')}</Label>
                <Input
                  id='twofa-code'
                  inputMode='numeric'
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder='000000'
                  className='font-mono tracking-[0.3em]'
                />
              </div>
            </div>
          ) : null}
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setSetup(null)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={enableTwoFA} disabled={busy || !code.trim()}>
              {busy ? <Loader2 className='size-3.5 animate-spin' /> : null}
              {t('common.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(backupCodes)} onOpenChange={(open) => !open && setBackupCodes(null)}>
        <DialogContent className='max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('console.security.backupCodes')}</DialogTitle>
            <DialogDescription>{t('console.security.backupHint')}</DialogDescription>
          </DialogHeader>
          <div className='grid grid-cols-2 gap-2 rounded-sm border border-line bg-canvas p-3 font-mono text-[11px]'>
            {(backupCodes ?? []).map((item) => (
              <span key={item}>{item}</span>
            ))}
          </div>
          <DialogFooter>
            <Button size='sm' onClick={() => copy((backupCodes ?? []).join('\n'))}>
              <Copy className='size-3.5' />
              {t('common.copy')}
            </Button>
            <Button size='sm' onClick={() => setBackupCodes(null)}>
              {t('common.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={tokenOpen} onOpenChange={setTokenOpen}>
        <DialogContent className='max-w-lg'>
          <DialogHeader>
            <DialogTitle>{t('console.security.createToken')}</DialogTitle>
            <DialogDescription>{t('console.security.tokensHint')}</DialogDescription>
          </DialogHeader>
          {createdToken ? (
            <div className='space-y-3'>
              <p className='text-[11px] text-muted'>{t('console.keys.copyWarning')}</p>
              <div className='flex items-center gap-2 rounded-sm border border-line bg-canvas px-3 py-3'>
                <code className='min-w-0 flex-1 break-all font-mono text-[11px]'>{createdToken}</code>
                <Button variant='outline' size='sm' onClick={() => copy(createdToken)}>
                  <Copy className='size-3.5' />
                </Button>
              </div>
            </div>
          ) : (
            <div className='space-y-3'>
              <div className='grid gap-3 sm:grid-cols-2'>
                <div>
                  <Label htmlFor='token-name'>{t('common.name')}</Label>
                  <Input
                    id='token-name'
                    value={tokenName}
                    onChange={(event) => setTokenName(event.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor='token-days'>{t('console.security.expiresInDays')}</Label>
                  <Input
                    id='token-days'
                    type='number'
                    min={0}
                    value={tokenDays}
                    onChange={(event) => setTokenDays(event.target.value)}
                  />
                  <p className='mt-1 text-[9px] text-subtle'>{t('console.security.zeroNever')}</p>
                </div>
              </div>
              <div>
                <Label>{t('console.security.scopes')}</Label>
                <div className='mt-1 max-h-[220px] space-y-2 overflow-y-auto rounded-sm border border-line bg-canvas/50 p-3'>
                  {scopeGroups.map((resource) => (
                    <div key={resource.resource}>
                      <p className='text-[10px] font-medium uppercase tracking-[0.1em] text-subtle'>
                        {resource.resource}
                      </p>
                      <div className='mt-1 flex flex-wrap gap-x-3 gap-y-1'>
                        {resource.actions.map((action) => {
                          const scope = `${resource.resource}:${action.action}`
                          return (
                            <label key={scope} className='inline-flex items-center gap-1.5 text-[10.5px] text-muted'>
                              <input
                                type='checkbox'
                                checked={scopes.has(scope)}
                                onChange={() => toggleScope(scope)}
                                className='size-3 accent-[var(--accent)]'
                              />
                              {action.action}
                            </label>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                  {scopeGroups.length === 0 ? (
                    <p className='text-[10.5px] text-subtle'>{t('common.loading')}</p>
                  ) : null}
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            {createdToken ? (
              <Button size='sm' onClick={() => setTokenOpen(false)}>
                {t('common.close')}
              </Button>
            ) : (
              <>
                <Button variant='outline' size='sm' onClick={() => setTokenOpen(false)}>
                  {t('common.cancel')}
                </Button>
                <Button size='sm' onClick={submitToken} disabled={busy}>
                  {t('common.create')}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SecureVerificationDialog
        open={Boolean(verify)}
        onOpenChange={(open) => !open && setVerify(null)}
        scope={verify?.scope ?? ''}
        context={verify?.context}
        onVerified={(proof) => verify?.run(proof)}
      />

      <ConfirmDialog
        open={passkeyRemoveOpen}
        onOpenChange={setPasskeyRemoveOpen}
        title={t('console.security.removePasskey')}
        description={t('console.security.removePasskeyConfirm')}
        danger
        confirmLabel={t('console.security.removePasskey')}
        cancelLabel={t('common.cancel')}
        onConfirm={() =>
          setVerify({
            scope: 'passkey.delete',
            run: (proof) => void removePasskey(proof),
          })
        }
      />

      <ConfirmDialog
        open={Boolean(revokeSessionTarget)}
        onOpenChange={(open) => !open && setRevokeSessionTarget(null)}
        title={t('console.security.revoke')}
        description={t('console.security.revokeSessionConfirm')}
        danger
        confirmLabel={t('console.security.revoke')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          if (revokeSessionTarget) revokeSession(revokeSessionTarget)
        }}
      />

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onOpenChange={(open) => !open && setRevokeTarget(null)}
        title={t('common.delete')}
        description={t('console.security.revokeTokenConfirm')}
        danger
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          if (!revokeTarget) return
          const target = revokeTarget
          setVerify({
            scope: 'access_token.revoke',
            context: { token_id: target.id },
            run: (proof) => void revokeToken(target, proof),
          })
        }}
      />
    </div>
  )
}
