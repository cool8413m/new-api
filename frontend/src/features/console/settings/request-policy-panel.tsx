'use client'

import { Loader2, Save } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { useRemote } from '@/lib/use-remote'
import { useAuthStore } from '@/stores/auth'

import { SettingField, type FieldGroup } from './setting-field'

const policyGroups: FieldGroup[] = [
  {
    id: 'routing',
    label: 'Retries',
    fields: [
      {
        key: 'RetryTimes',
        label: 'Maximum retries',
        type: 'number',
        description: 'Excludes the first attempt and is counted per group.',
      },
      {
        key: 'AutomaticRetryStatusCodes',
        label: 'Auto-retry status codes',
        type: 'text',
        description: 'Comma-separated status codes and inclusive ranges.',
      },
    ],
  },
  {
    id: 'sessions',
    label: 'Sessions and channel affinity',
    fields: [
      { key: 'channel_affinity_setting.enabled', label: 'Enable session affinity', type: 'switch' },
      {
        key: 'channel_affinity_setting.session_mode',
        label: 'Session behavior',
        type: 'select',
        options: [
          { value: 'off', label: 'Do not keep sessions' },
          { value: 'prefer', label: 'Prefer the original channel, allow switching' },
          { value: 'strict', label: 'Require the original channel' },
        ],
      },
      {
        key: 'channel_affinity_setting.switch_on_success',
        label: 'Update the session binding after a successful switch',
        type: 'switch',
      },
      {
        key: 'channel_affinity_setting.keep_on_channel_disabled',
        label: 'Keep the session binding when the channel is unavailable',
        type: 'switch',
      },
      {
        key: 'channel_affinity_setting.max_entries',
        label: 'Maximum cached sessions',
        type: 'number',
      },
      {
        key: 'channel_affinity_setting.default_ttl_seconds',
        label: 'Default session lifetime (seconds)',
        type: 'number',
      },
      {
        key: 'channel_affinity_setting.rules',
        label: 'Session affinity rules JSON',
        type: 'textarea',
        description: 'JSON array of channel affinity rules.',
      },
    ],
  },
  {
    id: 'health',
    label: 'Channel health',
    fields: [
      { key: 'monitor_setting.auto_test_channel_enabled', label: 'Scheduled channel tests', type: 'switch' },
      {
        key: 'monitor_setting.channel_test_mode',
        label: 'Channel test mode',
        type: 'select',
        options: [
          { value: 'scheduled_all', label: 'Actively check all channels' },
          { value: 'auto_ban_only', label: 'Actively check auto-disable-enabled channels' },
          { value: 'passive_recovery', label: 'Check channels awaiting recovery only' },
        ],
      },
      {
        key: 'monitor_setting.auto_test_channel_minutes',
        label: 'Test interval (minutes)',
        type: 'number',
      },
      {
        key: 'monitor_setting.channel_test_concurrency',
        label: 'Channel test concurrency',
        type: 'number',
      },
      { key: 'AutomaticEnableChannelEnabled', label: 'Re-enable on success', type: 'switch' },
      { key: 'AutomaticDisableChannelEnabled', label: 'Disable on failure', type: 'switch' },
      {
        key: 'ChannelDisableThreshold',
        label: 'Health check timeout threshold (seconds)',
        type: 'number',
      },
      {
        key: 'AutomaticDisableStatusCodes',
        label: 'Auto-disable status codes',
        type: 'text',
        placeholder: '401, 403, 429, 500-599',
      },
      {
        key: 'AutomaticDisableKeywords',
        label: 'Failure keywords',
        type: 'textarea',
        description: 'One keyword per line. Matching upstream errors disable the channel.',
      },
    ],
  },
]

type PolicyResponse = { options: Record<string, string> }

export function RequestPolicyPanel(props: { onSaved?: () => void }) {
  const { t } = useI18n()
  const remote = useRemote<PolicyResponse>('/api/option/request_policy', { options: {} })
  const options = remote.data?.options ?? {}
  const serialized = JSON.stringify(options)

  if (remote.loading && Object.keys(options).length === 0) {
    return (
      <div className='flex items-center gap-2 py-8 text-[12px] text-muted'>
        <Loader2 className='size-3.5 animate-spin' />
        {t('common.loading')}
      </div>
    )
  }

  if (remote.error && Object.keys(options).length === 0) {
    return (
      <div className='space-y-3 py-4'>
        <p className='text-[12px] text-danger'>{remote.error}</p>
        <Button variant='outline' size='sm' onClick={remote.refresh}>
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  return (
    <RequestPolicyEditor
      key={serialized}
      options={options}
      onSaved={() => {
        remote.refresh()
        props.onSaved?.()
      }}
    />
  )
}

function RequestPolicyEditor(props: {
  options: Record<string, string>
  onSaved: () => void
}) {
  const { t } = useI18n()
  const token = useAuthStore((state) => state.accessToken)
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(props.options).map(([key, value]) => [key, String(value ?? '')]))
  )
  const [saving, setSaving] = useState(false)

  const changedKeys = useMemo(
    () =>
      policyGroups
        .flatMap((group) => group.fields)
        .map((field) => field.key)
        .filter((key) => (draft[key] ?? '') !== (props.options[key] ?? '')),
    [draft, props.options]
  )

  async function save() {
    const delta = Object.fromEntries(changedKeys.map((key) => [key, draft[key] ?? '']))
    if (Object.keys(delta).length === 0) {
      toast.info(t('No changes to save'))
      return
    }
    setSaving(true)
    try {
      if (token && token !== 'demo') {
        await api.patch('/api/option/request_policy', { options: delta })
      }
      props.onSaved()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        {changedKeys.length > 0 ? (
          <Badge variant='warning'>{t('{{count}} unsaved', { count: changedKeys.length })}</Badge>
        ) : (
          <Badge variant='outline'>{t('synced')}</Badge>
        )}
        <Button size='sm' onClick={save} disabled={saving || changedKeys.length === 0}>
          {saving ? <Loader2 className='size-3.5 animate-spin' /> : <Save className='size-3.5' />}
          {t('common.save')}
        </Button>
      </div>
      {policyGroups.map((group) => (
        <div key={group.id} className='space-y-4'>
          <h4 className='text-[11px] font-medium uppercase tracking-[0.12em] text-subtle'>
            {t(group.label)}
          </h4>
          <div className='grid gap-4 lg:grid-cols-2'>
            {group.fields.map((field) => {
              const raw = draft[field.key] ?? props.options[field.key] ?? ''
              const value = field.type === 'switch' ? raw === 'true' : raw
              return (
                <div key={field.key} className={field.type === 'textarea' ? 'lg:col-span-2' : undefined}>
                  <SettingField
                    field={field}
                    value={value}
                    onChange={(next) =>
                      setDraft((current) => ({
                        ...current,
                        [field.key]: typeof next === 'boolean' ? String(next) : next,
                      }))
                    }
                    idPrefix='request-policy'
                  />
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}
