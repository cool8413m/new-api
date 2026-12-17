'use client'

import { Loader2, Pencil, Plus, Save } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label, Textarea } from '@/components/ui/input'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { useRemote } from '@/lib/use-remote'
import { useAuthStore } from '@/stores/auth'

type ModelPricingEntry = {
  model_name: string
  version: string
  configured: Record<string, unknown>
}

type ModelPricingSnapshot = {
  entries: ModelPricingEntry[]
  options: Record<string, string>
  empty_version: string
}

type EditingState = {
  modelName: string
  expectedVersion: string
  value: string
  isNew: boolean
}

export function ModelPricingPanel(props: { onSaved?: () => void }) {
  const { t } = useI18n()
  const token = useAuthStore((state) => state.accessToken)
  const remote = useRemote<ModelPricingSnapshot | null>('/api/option/model_pricing', null)
  const [editing, setEditing] = useState<EditingState | null>(null)
  const [saving, setSaving] = useState(false)

  function startEdit(entry: ModelPricingEntry) {
    setEditing({
      modelName: entry.model_name,
      expectedVersion: entry.version,
      value: JSON.stringify(entry.configured, null, 2),
      isNew: false,
    })
  }

  function startCreate() {
    setEditing({
      modelName: '',
      expectedVersion: remote.data?.empty_version ?? '',
      value: '{}',
      isNew: true,
    })
  }

  async function saveEditing() {
    if (!editing) return
    const modelName = editing.modelName.trim()
    if (!modelName) {
      toast.error(t('Model name is required'))
      return
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(editing.value.trim() || '{}')
    } catch {
      toast.error(t('Pricing JSON is invalid'))
      return
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      toast.error(t('Pricing JSON must be an object'))
      return
    }
    setSaving(true)
    try {
      if (token && token !== 'demo') {
        await api.patch('/api/option/model_pricing', {
          changes: [
            {
              model_name: modelName,
              expected_version: editing.expectedVersion,
              pricing: parsed,
            },
          ],
        })
      }
      setEditing(null)
      remote.refresh()
      props.onSaved?.()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  if (remote.loading && !remote.data) {
    return (
      <div className='flex items-center gap-2 py-8 text-[12px] text-muted'>
        <Loader2 className='size-3.5 animate-spin' />
        {t('common.loading')}
      </div>
    )
  }

  if (remote.error) {
    return (
      <div className='space-y-3 py-4'>
        <p className='text-[12px] text-danger'>{remote.error}</p>
        <Button variant='outline' size='sm' onClick={remote.refresh}>
          {t('common.retry')}
        </Button>
      </div>
    )
  }

  const snapshot = remote.data
  const entries = snapshot?.entries ?? []

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='text-[11px] leading-5 text-muted'>
          {t('Model pricing is stored per model and saved through the dedicated model pricing endpoint.')}
        </p>
        <Button variant='outline' size='sm' onClick={startCreate} disabled={!snapshot}>
          <Plus className='size-3.5' />
          {t('Add model pricing')}
        </Button>
      </div>

      {!snapshot ? (
        <p className='rounded-sm border border-line bg-canvas/30 px-3 py-6 text-center text-[11px] text-subtle'>
          {t('Model pricing is unavailable for this session.')}
        </p>
      ) : entries.length === 0 ? (
        <p className='rounded-sm border border-line bg-canvas/30 px-3 py-6 text-center text-[11px] text-subtle'>
          {t('No model-specific pricing configured.')}
        </p>
      ) : (
        <div className='space-y-2'>
          {entries.map((entry) => (
            <div
              key={entry.model_name}
              className='flex flex-wrap items-start justify-between gap-3 rounded-sm border border-line bg-canvas/30 px-3 py-2.5'
            >
              <div className='min-w-0 flex-1'>
                <div className='flex flex-wrap items-center gap-2'>
                  <span className='break-all text-[12px] font-medium'>{entry.model_name}</span>
                  <Badge variant='outline'>v{entry.version.slice(0, 8)}</Badge>
                </div>
                <pre className='mt-1 overflow-x-auto whitespace-pre-wrap break-all font-mono text-[10px] leading-5 text-muted'>
                  {JSON.stringify(entry.configured)}
                </pre>
              </div>
              <Button variant='outline' size='sm' onClick={() => startEdit(entry)}>
                <Pencil className='size-3.5' />
                {t('common.edit')}
              </Button>
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open && !saving) setEditing(null)
        }}
      >
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>
              {editing?.isNew ? t('Add model pricing') : t('Edit model pricing')}
            </DialogTitle>
            <DialogDescription>
              {t('Missing keys inherit defaults; an explicit zero is free. The save uses the version you loaded to detect concurrent changes.')}
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-4'>
            {editing?.isNew ? (
              <div>
                <Label htmlFor='model-pricing-name'>{t('Model name')}</Label>
                <Input
                  id='model-pricing-name'
                  value={editing.modelName}
                  onChange={(event) =>
                    setEditing((current) =>
                      current ? { ...current, modelName: event.target.value } : current
                    )
                  }
                  placeholder='gpt-4o'
                />
              </div>
            ) : null}
            <div>
              <Label htmlFor='model-pricing-json'>{t('Pricing JSON')}</Label>
              <Textarea
                id='model-pricing-json'
                value={editing?.value ?? ''}
                onChange={(event) =>
                  setEditing((current) =>
                    current ? { ...current, value: event.target.value } : current
                  )
                }
                className='min-h-72 font-mono text-[11px]'
              />
              <p className='mt-1 text-[10.5px] leading-5 text-muted'>
                {t('Supported keys include ModelPrice, ModelRatio, CompletionRatio, CacheRatio, CreateCacheRatio, ImageRatio, AudioRatio, AudioCompletionRatio, billing_setting.billing_mode, billing_setting.billing_expr and billing_setting.plugin_billing_expr.')}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              size='sm'
              onClick={() => setEditing(null)}
              disabled={saving}
            >
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={saveEditing} disabled={saving}>
              {saving ? <Loader2 className='size-3.5 animate-spin' /> : <Save className='size-3.5' />}
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
