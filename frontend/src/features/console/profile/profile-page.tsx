'use client'

import { Camera, Loader2, Save } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader } from '@/components/console/page-header'
import { LocaleSwitcher } from '@/components/locale-switcher'
import { ThemeToggle } from '@/components/theme-toggle'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label, Textarea } from '@/components/ui/input'
import { api } from '@/lib/api'
import { useI18n } from '@/i18n/provider'
import { useAuthStore } from '@/stores/auth'
import { initials } from '@/lib/utils'

export function ProfilePage() {
  const { t } = useI18n()
  const user = useAuthStore((state) => state.user)
  const setUser = useAuthStore((state) => state.setUser)
  const token = useAuthStore((state) => state.accessToken)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    username: user?.username ?? '',
    display_name: user?.display_name ?? '',
    email: user?.email ?? '',
    bio: '',
  })

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      if (token && token !== 'demo') {
        await api.put('/api/user/self', {
          username: form.username,
          display_name: form.display_name,
          email: form.email,
        })
      }
      if (user) {
        setUser({
          ...user,
          username: form.username,
          display_name: form.display_name,
          email: form.email,
        })
      }
      toast.success(t('console.profile.saved'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  const name = form.display_name || form.username || 'Operator'

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.profile')}
        title={t('console.profile.title')}
        description={t('console.profile.subtitle')}
      />

      <div className='grid gap-4 lg:grid-cols-[1.3fr_0.7fr]'>
        <form onSubmit={save} className='space-y-4'>
          <Card>
            <CardHeader>
              <CardTitle>Identity</CardTitle>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='flex items-center gap-4'>
                <div className='relative'>
                  <Avatar className='size-16 text-lg'>
                    <AvatarFallback>{initials(name) || 'OP'}</AvatarFallback>
                  </Avatar>
                  <button
                    type='button'
                    aria-label='Change avatar'
                    onClick={() => toast.info('Avatar upload is configured by the deployment.')}
                    className='absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full border border-line bg-surface text-muted shadow-sm hover:text-ink'
                  >
                    <Camera className='size-3' />
                  </button>
                </div>
                <div>
                  <p className='text-[13px] font-medium'>{name}</p>
                  <p className='text-[11px] text-muted'>{form.email || 'No email bound'}</p>
                  <p className='mt-1 font-mono text-[9px] uppercase tracking-[0.14em] text-subtle'>
                    role {user?.role ?? 1}
                  </p>
                </div>
              </div>

              <div className='grid gap-3 sm:grid-cols-2'>
                <div>
                  <Label htmlFor='display-name'>{t('console.profile.displayName')}</Label>
                  <Input
                    id='display-name'
                    value={form.display_name}
                    onChange={(event) => setForm({ ...form, display_name: event.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor='username'>{t('auth.username')}</Label>
                  <Input
                    id='username'
                    value={form.username}
                    onChange={(event) => setForm({ ...form, username: event.target.value })}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor='profile-email'>{t('console.profile.email')}</Label>
                <Input
                  id='profile-email'
                  type='email'
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                  placeholder='you@company.com'
                />
              </div>
              <div>
                <Label htmlFor='bio'>{t('console.profile.bio')}</Label>
                <Textarea
                  id='bio'
                  value={form.bio}
                  onChange={(event) => setForm({ ...form, bio: event.target.value })}
                  placeholder='A short note about what you build.'
                />
              </div>
            </CardContent>
          </Card>

          <div className='flex justify-end'>
            <Button type='submit' size='sm' disabled={saving}>
              {saving ? <Loader2 className='size-3.5 animate-spin' /> : <Save className='size-3.5' />}
              {t('common.save')}
            </Button>
          </div>
        </form>

        <div className='space-y-4'>
          <Card>
            <CardHeader>
              <CardTitle>{t('console.profile.preferences')}</CardTitle>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div className='flex items-center justify-between gap-3'>
                <div>
                  <p className='text-[12px] font-medium'>{t('console.profile.language')}</p>
                  <p className='text-[10px] text-muted'>The console and public site.</p>
                </div>
                <LocaleSwitcher />
              </div>
              <div className='flex items-center justify-between gap-3 border-t border-line pt-4'>
                <div>
                  <p className='text-[12px] font-medium'>{t('console.profile.theme')}</p>
                  <p className='text-[10px] text-muted'>Light, dark or follow the system.</p>
                </div>
                <ThemeToggle />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Account</CardTitle>
            </CardHeader>
            <CardContent className='space-y-3 text-[11px]'>
              <Row label='User ID' value={String(user?.id ?? '—')} />
              <Row label={t('common.group')} value={user?.group ?? 'default'} />
              <Row label={t('common.quota')} value={String(user?.quota ?? '—')} />
              <Row label={t('common.status')} value={user?.status === 1 ? t('common.active') : t('common.inactive')} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function Row(props: { label: string; value: string }) {
  return (
    <div className='flex items-center justify-between gap-3'>
      <span className='text-subtle'>{props.label}</span>
      <span className='font-mono text-[10px] text-ink'>{props.value}</span>
    </div>
  )
}
