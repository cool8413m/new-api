'use client'

import { Loader2, Rocket, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { Wordmark } from '@/components/brand/logo'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'

type SetupState = {
  status: boolean
  root_init: boolean
  database_type: string
}

export function SetupForm(props: { locale: Locale }) {
  const { t } = useI18n()
  const [state, setState] = useState<SetupState | null>(null)
  const [form, setForm] = useState({
    username: '',
    password: '',
    confirmPassword: '',
    selfUse: false,
    demoSite: false,
  })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  useEffect(() => {
    api
      .get<SetupState>('/api/setup')
      .then((result) => setState(result))
      .catch((caught) => toast.error(caught instanceof Error ? caught.message : t('common.error')))
  }, [t])

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!state?.root_init && form.password !== form.confirmPassword) {
      toast.error(t('auth.password') + ' ≠ ' + t('auth.confirmPassword'))
      return
    }
    setBusy(true)
    try {
      await api.post('/api/setup', {
        username: form.username.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        SelfUseModeEnabled: form.selfUse,
        DemoSiteEnabled: form.demoSite,
      })
      setDone(true)
      toast.success(t('setup.done'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='grid min-h-screen bg-canvas lg:grid-cols-[0.95fr_1.05fr]'>
      <aside className='on-dark relative hidden overflow-hidden border-r border-line/60 bg-[#03050a] p-12 lg:flex lg:flex-col'>
        <div className='relative'>
          <Wordmark onDark />
        </div>
        <div className='relative my-auto max-w-md'>
          <Badge variant='accent' className='gap-1'>
            <Rocket className='size-3' />
            {t('setup.badge')}
          </Badge>
          <h1 className='mt-6 text-[clamp(2.2rem,3.6vw,3.2rem)] font-semibold uppercase leading-[0.92] tracking-[-0.05em] text-gradient'>
            {t('setup.hero')}
          </h1>
          <p className='mt-5 max-w-sm text-[13px] leading-7 text-muted'>{t('setup.heroBody')}</p>
          <div className='mt-10 flex items-center gap-3 border-t border-line/60 pt-6 text-[11px] text-muted'>
            <ShieldCheck className='size-3.5 text-accent' />
            {t('setup.secure')}
          </div>
        </div>
      </aside>

      <main className='flex items-center justify-center px-5 py-12'>
        <div className='w-full max-w-md'>
          <div className='lg:hidden'>
            <Wordmark href={localePath(props.locale, '/')} />
          </div>
          <h2 className='mt-8 text-[26px] font-medium tracking-[-0.03em] lg:mt-0'>{t('setup.title')}</h2>
          <p className='mt-2 text-[12.5px] leading-6 text-muted'>{t('setup.subtitle')}</p>

          {state?.status ? (
            <div className='mt-8 rounded-md border border-line bg-surface/60 p-5 text-[12px] text-muted'>
              <p>{t('setup.already')}</p>
              <Button asChild size='sm' className='mt-4'>
                <a href={localePath(props.locale, '/sign-in')}>{t('common.signIn')}</a>
              </Button>
            </div>
          ) : done ? (
            <div className='mt-8 rounded-md border border-success/25 bg-success-soft p-5 text-[12px] text-muted'>
              <p>{t('setup.done')}</p>
              <Button asChild size='sm' className='mt-4'>
                <a href={localePath(props.locale, '/sign-in')}>{t('common.signIn')}</a>
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className='mt-8 space-y-4'>
              {state?.database_type ? (
                <p className='font-mono text-[10px] uppercase tracking-[0.12em] text-subtle'>
                  {t('setup.database')}: {state.database_type}
                </p>
              ) : null}

              {state?.root_init ? (
                <div className='rounded-sm border border-brass/25 bg-brass-soft px-3 py-2 text-[11px] text-brass'>
                  {t('setup.rootExists')}
                </div>
              ) : (
                <>
                  <div>
                    <Label htmlFor='setup-username'>{t('auth.username')}</Label>
                    <Input
                      id='setup-username'
                      value={form.username}
                      onChange={(event) => setForm({ ...form, username: event.target.value })}
                      autoComplete='username'
                      maxLength={12}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor='setup-password'>{t('auth.password')}</Label>
                    <Input
                      id='setup-password'
                      type='password'
                      value={form.password}
                      onChange={(event) => setForm({ ...form, password: event.target.value })}
                      autoComplete='new-password'
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor='setup-confirm'>{t('auth.confirmPassword')}</Label>
                    <Input
                      id='setup-confirm'
                      type='password'
                      value={form.confirmPassword}
                      onChange={(event) => setForm({ ...form, confirmPassword: event.target.value })}
                      autoComplete='new-password'
                      required
                    />
                  </div>
                </>
              )}

              <label className='flex items-start gap-3 rounded-sm border border-line px-3 py-2.5'>
                <input
                  type='checkbox'
                  checked={form.selfUse}
                  onChange={(event) => setForm({ ...form, selfUse: event.target.checked })}
                  className='mt-0.5 size-3.5 accent-[var(--accent)]'
                />
                <span>
                  <span className='block text-[12px] font-medium'>{t('setup.selfUse')}</span>
                  <span className='mt-0.5 block text-[10.5px] leading-5 text-muted'>{t('setup.selfUseHint')}</span>
                </span>
              </label>

              <label className='flex items-start gap-3 rounded-sm border border-line px-3 py-2.5'>
                <input
                  type='checkbox'
                  checked={form.demoSite}
                  onChange={(event) => setForm({ ...form, demoSite: event.target.checked })}
                  className='mt-0.5 size-3.5 accent-[var(--accent)]'
                />
                <span>
                  <span className='block text-[12px] font-medium'>{t('setup.demoSite')}</span>
                  <span className='mt-0.5 block text-[10.5px] leading-5 text-muted'>{t('setup.demoHint')}</span>
                </span>
              </label>

              <Button type='submit' className='w-full' disabled={busy}>
                {busy ? <Loader2 className='size-4 animate-spin' /> : <Rocket className='size-4' />}
                {t('setup.submit')}
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
