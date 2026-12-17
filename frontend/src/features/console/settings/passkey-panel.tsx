'use client'

import { Loader2, Save } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

import { SettingField, type Field } from './setting-field'

type PasskeyDomainChange = {
  rp_id: string
  legacy_rp_ids: string
  origins: string
  previous_rp_id: string
  effective_rp_id: string
  removed_rp_ids: string[]
  affected_credentials: number
  unknown_credentials: number
  confirmation_required: boolean
  removal_confirmation: string
}

type PasskeyFormState = {
  enabled: boolean
  rpDisplayName: string
  rpId: string
  legacyRpIds: string
  origins: string
  allowInsecureOrigin: boolean
  userVerification: string
  attachmentPreference: string
}

const passkeyFields: Field[] = [
  { key: 'passkey.enabled', label: 'Enable Passkey', type: 'switch' },
  { key: 'passkey.rp_display_name', label: 'Passkey display name', type: 'text', placeholder: 'New API Console' },
  {
    key: 'passkey.user_verification',
    label: 'User verification',
    type: 'select',
    options: [
      { value: 'required', label: 'Required' },
      { value: 'preferred', label: 'Recommended' },
      { value: 'discouraged', label: 'Discouraged' },
    ],
  },
  {
    key: 'passkey.attachment_preference',
    label: 'Device type preference',
    type: 'select',
    options: [
      { value: 'none', label: 'No preference' },
      { value: 'platform', label: 'Built-in device' },
      { value: 'cross-platform', label: 'External device' },
    ],
  },
  { key: 'passkey.allow_insecure_origin', label: 'Allow insecure origins', type: 'switch' },
]

const passkeyDomainFields: Field[] = [
  {
    key: 'passkey.rp_id',
    label: 'Primary Passkey domain',
    type: 'text',
    placeholder: 'example.com',
    description: 'Domain without protocol, port or path. Leave empty to use the site URL.',
  },
  {
    key: 'passkey.legacy_rp_ids',
    label: 'Compatible Passkey domains',
    type: 'textarea',
    placeholder: 'www.example.com',
    description: 'Previous domains, one per line. Existing Passkeys for these domains keep working.',
  },
  {
    key: 'passkey.origins',
    label: 'Allowed Passkey websites',
    type: 'textarea',
    placeholder: 'https://example.com',
    description: 'One website origin per line, without a page path.',
  },
]

const passkeyKeys = [
  'passkey.enabled',
  'passkey.rp_display_name',
  'passkey.rp_id',
  'passkey.legacy_rp_ids',
  'passkey.origins',
  'passkey.allow_insecure_origin',
  'passkey.user_verification',
  'passkey.attachment_preference',
] as const

function listToLines(value: string) {
  const cleaned = value.trim() === '[]' ? '' : value
  return cleaned
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .join('\n')
}

function normalizeList(value: string) {
  const cleaned = value.trim() === '[]' ? '' : value
  return cleaned
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .join(',')
}

function buildBaseline(values: Record<string, string>) {
  return {
    enabled: values['passkey.enabled'] === 'true',
    rpDisplayName: (values['passkey.rp_display_name'] ?? '').trim(),
    rpId: (values['passkey.rp_id'] ?? '').trim(),
    legacyRpIds: normalizeList(values['passkey.legacy_rp_ids'] ?? ''),
    origins: normalizeList(values['passkey.origins'] ?? ''),
    allowInsecureOrigin: values['passkey.allow_insecure_origin'] === 'true',
    userVerification: values['passkey.user_verification'] || 'preferred',
    attachmentPreference: values['passkey.attachment_preference'] ?? '',
  }
}

export function PasskeyPanel(props: {
  values: Record<string, string>
  onSaved: () => void
}) {
  const serialized = JSON.stringify(passkeyKeys.map((key) => [key, props.values[key] ?? '']))
  return (
    <PasskeyEditor
      key={serialized}
      values={props.values}
      onSaved={props.onSaved}
    />
  )
}

function PasskeyEditor(props: {
  values: Record<string, string>
  onSaved: () => void
}) {
  const { t } = useI18n()
  const token = useAuthStore((state) => state.accessToken)
  const baseline = useMemo(() => buildBaseline(props.values), [props.values])
  const [form, setForm] = useState<PasskeyFormState>(() => ({
    enabled: baseline.enabled,
    rpDisplayName: (props.values['passkey.rp_display_name'] ?? '').trim(),
    rpId: baseline.rpId,
    legacyRpIds: listToLines(props.values['passkey.legacy_rp_ids'] ?? ''),
    origins: listToLines(props.values['passkey.origins'] ?? ''),
    allowInsecureOrigin: baseline.allowInsecureOrigin,
    userVerification: baseline.userVerification,
    attachmentPreference: baseline.attachmentPreference,
  }))
  const [saving, setSaving] = useState(false)
  const [pending, setPending] = useState<PasskeyDomainChange | null>(null)

  const normalized = useMemo(
    () => ({
      enabled: form.enabled,
      rpDisplayName: form.rpDisplayName.trim(),
      rpId: form.rpId.trim(),
      legacyRpIds: normalizeList(form.legacyRpIds),
      origins: normalizeList(form.origins),
      allowInsecureOrigin: form.allowInsecureOrigin,
      userVerification: form.userVerification,
      attachmentPreference: form.attachmentPreference,
    }),
    [form]
  )

  const domainChanged =
    normalized.rpId !== baseline.rpId ||
    normalized.legacyRpIds !== baseline.legacyRpIds ||
    normalized.origins !== baseline.origins

  const optionUpdates = useMemo(() => {
    const updates: Array<{ key: string; value: string | boolean }> = []
    if (normalized.enabled !== baseline.enabled) {
      updates.push({ key: 'passkey.enabled', value: normalized.enabled })
    }
    if (normalized.rpDisplayName !== baseline.rpDisplayName) {
      updates.push({ key: 'passkey.rp_display_name', value: normalized.rpDisplayName })
    }
    if (normalized.userVerification !== baseline.userVerification) {
      updates.push({ key: 'passkey.user_verification', value: normalized.userVerification })
    }
    if (normalized.attachmentPreference !== baseline.attachmentPreference) {
      updates.push({ key: 'passkey.attachment_preference', value: normalized.attachmentPreference })
    }
    if (normalized.allowInsecureOrigin !== baseline.allowInsecureOrigin) {
      updates.push({ key: 'passkey.allow_insecure_origin', value: normalized.allowInsecureOrigin })
    }
    return updates
  }, [normalized, baseline])

  const dirtyCount = optionUpdates.length + (domainChanged ? 1 : 0)

  function updateField(field: Field, value: string | boolean) {
    setForm((current) => {
      switch (field.key) {
        case 'passkey.enabled':
          return { ...current, enabled: Boolean(value) }
        case 'passkey.rp_display_name':
          return { ...current, rpDisplayName: String(value) }
        case 'passkey.user_verification':
          return { ...current, userVerification: String(value) }
        case 'passkey.attachment_preference':
          return {
            ...current,
            attachmentPreference: String(value) === 'none' ? '' : String(value),
          }
        case 'passkey.allow_insecure_origin':
          return { ...current, allowInsecureOrigin: Boolean(value) }
        case 'passkey.rp_id':
          return { ...current, rpId: String(value) }
        case 'passkey.legacy_rp_ids':
          return { ...current, legacyRpIds: String(value) }
        case 'passkey.origins':
          return { ...current, origins: String(value) }
        default:
          return current
      }
    })
  }

  function readField(field: Field): string | boolean {
    switch (field.key) {
      case 'passkey.enabled':
        return form.enabled
      case 'passkey.rp_display_name':
        return form.rpDisplayName
      case 'passkey.user_verification':
        return form.userVerification
      case 'passkey.attachment_preference':
        return form.attachmentPreference === '' ? 'none' : form.attachmentPreference
      case 'passkey.allow_insecure_origin':
        return form.allowInsecureOrigin
      case 'passkey.rp_id':
        return form.rpId
      case 'passkey.legacy_rp_ids':
        return form.legacyRpIds
      case 'passkey.origins':
        return form.origins
      default:
        return ''
    }
  }

  async function saveAll(confirmation?: string) {
    setSaving(true)
    try {
      if (token && token !== 'demo') {
        if (domainChanged) {
          const change = await api.put<PasskeyDomainChange>('/api/option/passkey/domains', {
            rp_id: normalized.rpId,
            legacy_rp_ids: normalized.legacyRpIds,
            origins: normalized.origins,
            preview: false,
            removal_confirmation: confirmation,
          })
          setForm((current) => ({
            ...current,
            rpId: change.rp_id ?? current.rpId,
            legacyRpIds: listToLines(change.legacy_rp_ids ?? ''),
            origins: listToLines(change.origins ?? ''),
          }))
        }
        for (const update of optionUpdates) {
          await api.put('/api/option/', update)
        }
      }
      setPending(null)
      props.onSaved()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  async function submit() {
    if (dirtyCount === 0) {
      toast.info(t('No changes to save'))
      return
    }
    if (token && token !== 'demo' && domainChanged) {
      setSaving(true)
      try {
        const preview = await api.put<PasskeyDomainChange>('/api/option/passkey/domains', {
          rp_id: normalized.rpId,
          legacy_rp_ids: normalized.legacyRpIds,
          origins: normalized.origins,
          preview: true,
        })
        setSaving(false)
        const clearsPrimary = baseline.rpId !== '' && normalized.rpId === ''
        const needsConfirmation =
          preview.confirmation_required ||
          preview.previous_rp_id !== preview.effective_rp_id ||
          preview.removed_rp_ids.length > 0 ||
          clearsPrimary
        if (needsConfirmation) {
          setPending(preview)
          return
        }
        await saveAll(preview.removal_confirmation)
        return
      } catch (caught) {
        setSaving(false)
        toast.error(caught instanceof Error ? caught.message : t('common.error'))
        return
      }
    }
    await saveAll()
  }

  const removedDomains = pending?.removed_rp_ids ?? []
  const confirmDescription =
    removedDomains.length > 0
      ? t(
          'Removing these domains will stop existing Passkeys on them from working: {{domains}}. Affected credentials: {{affected}}. Unknown-domain credentials: {{unknown}}.',
          {
            domains: removedDomains.join(', '),
            affected: pending?.affected_credentials ?? 0,
            unknown: pending?.unknown_credentials ?? 0,
          }
        )
      : t(
          'New Passkeys will use the new primary domain. The previous domain is kept so existing Passkeys can keep verifying.'
        )

  return (
    <div className='space-y-6'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        {dirtyCount > 0 ? (
          <Badge variant='warning'>{t('{{count}} unsaved', { count: dirtyCount })}</Badge>
        ) : (
          <Badge variant='outline'>{t('synced')}</Badge>
        )}
        <Button size='sm' onClick={submit} disabled={saving || dirtyCount === 0}>
          {saving ? <Loader2 className='size-3.5 animate-spin' /> : <Save className='size-3.5' />}
          {t('common.save')}
        </Button>
      </div>

      <div className='space-y-4'>
        <h4 className='text-[11px] font-medium uppercase tracking-[0.12em] text-subtle'>
          {t('Passkey settings')}
        </h4>
        <div className='grid gap-4 lg:grid-cols-2'>
          {passkeyFields.map((field) => (
            <SettingField
              key={field.key}
              field={field}
              value={readField(field)}
              onChange={(value) => updateField(field, value)}
              idPrefix='passkey'
            />
          ))}
        </div>
      </div>

      <div className='space-y-4'>
        <h4 className='text-[11px] font-medium uppercase tracking-[0.12em] text-subtle'>
          {t('Passkey domains')}
        </h4>
        <div className='grid gap-4 lg:grid-cols-2'>
          <SettingField
            field={passkeyDomainFields[0]}
            value={readField(passkeyDomainFields[0])}
            onChange={(value) => updateField(passkeyDomainFields[0], value)}
            idPrefix='passkey-domain'
          />
          <div className='hidden lg:block' />
          <SettingField
            field={passkeyDomainFields[1]}
            value={readField(passkeyDomainFields[1])}
            onChange={(value) => updateField(passkeyDomainFields[1], value)}
            idPrefix='passkey-domain'
          />
          <SettingField
            field={passkeyDomainFields[2]}
            value={readField(passkeyDomainFields[2])}
            onChange={(value) => updateField(passkeyDomainFields[2], value)}
            idPrefix='passkey-domain'
          />
        </div>
      </div>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(open) => {
          if (!open && !saving) setPending(null)
        }}
        title={
          removedDomains.length > 0
            ? t('Remove compatible Passkey domains?')
            : t('Change the Passkey domain?')
        }
        description={confirmDescription}
        confirmLabel={
          removedDomains.length > 0 ? t('Remove domains') : t('Change domain')
        }
        danger={removedDomains.length > 0}
        onConfirm={() => {
          if (pending) void saveAll(pending.removal_confirmation)
        }}
      />
    </div>
  )
}
