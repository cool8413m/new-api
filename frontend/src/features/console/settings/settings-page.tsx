'use client'

import { Check, ChevronRight, Loader2, Save, SearchCheck } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { api } from '@/lib/api'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { useRemote } from '@/lib/use-remote'
import { useAuthStore } from '@/stores/auth'
import { cn } from '@/lib/utils'

import { MaintenancePanel } from './maintenance-panel'
import { ModelPricingPanel } from './model-pricing-panel'
import { PasskeyPanel } from './passkey-panel'
import { RequestPolicyPanel } from './request-policy-panel'
import { SettingField, type Field } from './setting-field'
import { settingsSections } from './settings-fields'

type OptionValues = Record<string, string>

export function SettingsPage(props: { locale: Locale; initialSection?: string }) {
  const { t } = useI18n()
  const token = useAuthStore((state) => state.accessToken)
  const [active, setActive] = useState(() =>
    props.initialSection && settingsSections.some((item) => item.id === props.initialSection)
      ? props.initialSection
      : 'site'
  )
  const [dirty, setDirty] = useState<Record<string, string | boolean>>({})
  const [saving, setSaving] = useState(false)
  const [complianceOpen, setComplianceOpen] = useState(false)
  const remote = useRemote<Array<{ key: string; value: string }>>('/api/option/', [])

  const section =
    useMemo(
      () => settingsSections.find((item) => item.id === active) ?? settingsSections[0],
      [active]
    )
  const values = useMemo<OptionValues>(() => {
    if (!Array.isArray(remote.data)) return {}
    return Object.fromEntries(remote.data.map((item) => [item.key, item.value]))
  }, [remote.data])
  const complianceConfirmed =
    values['payment_setting.compliance_confirmed'] === 'true' ||
    values['payment_setting.compliance_confirmed'] === '1'
  const dirtyCount = Object.keys(dirty).length

  function read(field: Field): string | boolean {
    if (field.key in dirty) return dirty[field.key]
    if (field.type === 'switch') return values[field.key] === 'true'
    return values[field.key] ?? ''
  }

  function set(field: Field, value: string | boolean) {
    setDirty((current) => {
      const base = field.type === 'switch' ? values[field.key] === 'true' : values[field.key] ?? ''
      if (base === value) {
        if (!(field.key in current)) return current
        const next = { ...current }
        delete next[field.key]
        return next
      }
      return { ...current, [field.key]: value }
    })
  }

  async function save() {
    setSaving(true)
    try {
      if (token && token !== 'demo') {
        for (const [key, value] of Object.entries(dirty)) {
          await api.put('/api/option/', { key, value })
        }
      }
      setDirty({})
      remote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  async function confirmCompliance() {
    try {
      if (token && token !== 'demo') {
        await api.post('/api/option/payment_compliance', { confirmed: true })
      }
      remote.refresh()
      toast.success(t('Payment compliance confirmed'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.settings.title')}
        description={t('console.settings.subtitle')}
        actions={
          <>
            <Button asChild variant='outline' size='sm'>
              <Link href={localePath(props.locale, '/console/settings/seo')}>
                <SearchCheck className='size-3.5' />
                {t('console.nav.seo')}
                <ChevronRight className='size-3' />
              </Link>
            </Button>
            {section.panel ? null : (
              <Button size='sm' onClick={save} disabled={saving || dirtyCount === 0}>
                {saving ? <Loader2 className='size-3.5 animate-spin' /> : <Save className='size-3.5' />}
                {t('common.save')}
              </Button>
            )}
          </>
        }
      />

      <div className='grid gap-4 lg:grid-cols-[220px_1fr]'>
        <aside className='rounded-md border border-line bg-surface p-2'>
          <p className='px-2.5 py-2 text-[9px] uppercase tracking-[0.16em] text-subtle'>
            {t('console.settings.title')}
          </p>
          <nav className='space-y-0.5'>
            {settingsSections.map((item) => {
              const Icon = item.icon
              const selected = item.id === active
              return (
                <button
                  key={item.id}
                  type='button'
                  onClick={() => setActive(item.id)}
                  className={cn(
                    'flex w-full items-center gap-2 rounded-[5px] px-2.5 py-2 text-left text-[11.5px] transition-colors',
                    selected
                      ? 'bg-accent-soft text-accent-strong'
                      : 'text-muted hover:bg-ink/[0.04] hover:text-ink'
                  )}
                >
                  <Icon className='size-3.5' />
                  {t(item.label)}
                  {selected ? (
                    <Badge variant='accent' className='ml-auto px-1.5 text-[8px]'>
                      {t('edit')}
                    </Badge>
                  ) : null}
                </button>
              )
            })}
          </nav>
        </aside>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t(section.label)}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t(section.description)}</p>
            </div>
            {section.panel ? null : dirtyCount > 0 ? (
              <Badge variant='warning' className='gap-1'>
                <Check className='size-2.5' />
                {t('{{count}} unsaved', { count: dirtyCount })}
              </Badge>
            ) : (
              <Badge variant='outline'>{t('synced')}</Badge>
            )}
          </CardHeader>
          <CardContent className='space-y-5'>
            {section.panel === 'passkey' ? (
              <PasskeyPanel values={values} onSaved={remote.refresh} />
            ) : section.panel === 'policies' ? (
              <RequestPolicyPanel onSaved={remote.refresh} />
            ) : section.panel === 'model-pricing' ? (
              <ModelPricingPanel onSaved={remote.refresh} />
            ) : section.panel === 'maintenance' ? (
              <MaintenancePanel />
            ) : (
              <>
                {section.id === 'payments' ? (
                  <div
                    className={
                      complianceConfirmed
                        ? 'rounded-sm border border-success/25 bg-success-soft px-3.5 py-3'
                        : 'rounded-sm border border-warning/25 bg-warning-soft px-3.5 py-3'
                    }
                  >
                    <div className='flex flex-wrap items-start justify-between gap-3'>
                      <div>
                        <p className='text-[12px] font-medium'>{t('Payment compliance')}</p>
                        <p className='mt-1 max-w-xl text-[10.5px] leading-5 text-muted'>
                          {complianceConfirmed
                            ? t('Compliance has been confirmed. Payment, redemption, subscription and invitation rewards are unlocked.')
                            : t('Payment, redemption, subscription and invitation rewards remain locked until the root administrator confirms the compliance terms.')}
                        </p>
                      </div>
                      <div className='flex items-center gap-2'>
                        <Badge variant={complianceConfirmed ? 'success' : 'warning'}>
                          {complianceConfirmed ? t('confirmed') : t('required')}
                        </Badge>
                        {!complianceConfirmed ? (
                          <Button
                            variant='outline'
                            size='sm'
                            onClick={() => setComplianceOpen(true)}
                          >
                            {t('Confirm compliance')}
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ) : null}

                {(section.groups ?? []).map((group) => (
                  <div key={group.id} className='space-y-4'>
                    <h4 className='text-[11px] font-medium uppercase tracking-[0.12em] text-subtle'>
                      {t(group.label)}
                    </h4>
                    <div className='grid gap-4 lg:grid-cols-2'>
                      {group.fields.map((field) => (
                        <div
                          key={field.key}
                          className={field.type === 'textarea' ? 'lg:col-span-2' : undefined}
                        >
                          <SettingField
                            field={field}
                            value={read(field)}
                            onChange={(value) => set(field, value)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={complianceOpen}
        onOpenChange={setComplianceOpen}
        title={t('Confirm payment compliance')}
        description={t('By confirming, you acknowledge that you are responsible for the legal and tax obligations of charging for this deployment, and that you have reviewed the applicable payment provider terms.')}
        confirmLabel={t('Confirm compliance')}
        cancelLabel={t('common.cancel')}
        danger
        onConfirm={confirmCompliance}
      />
    </div>
  )
}
