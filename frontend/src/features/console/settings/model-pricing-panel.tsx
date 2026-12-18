'use client'

import { Loader2, Pencil, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FieldHint, Input, Label, Textarea } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { useRemote } from '@/lib/use-remote'
import { useAuthStore } from '@/stores/auth'

type PricingValues = Record<string, unknown>

type ModelPricingEntry = {
  model_name: string
  version: string
  configured: PricingValues
  effective?: PricingValues
  plugin_variants?: Array<{
    plugin_key: string
    plugin_name: string
    configured: string
    effective?: string
  }>
}

type ModelPricingSnapshot = {
  entries: ModelPricingEntry[]
  options: Record<string, string>
  empty_version: string
}

type PricingMode = 'per_token' | 'per_request' | 'tiered_expr'

type NumericFieldKey =
  | 'ratio'
  | 'completionRatio'
  | 'cacheRatio'
  | 'createCacheRatio'
  | 'imageRatio'
  | 'audioRatio'
  | 'audioCompletionRatio'

type NumericFieldState = Record<NumericFieldKey, string>

type PluginOverride = {
  key: string
  expression: string
}

type EditingState = {
  modelName: string
  expectedVersion: string
  isNew: boolean
  mode: PricingMode
  price: string
  fields: NumericFieldState
  billingExpr: string
  pluginOverrides: PluginOverride[]
  effective: PricingValues
}

type PricingPreview =
  | { kind: 'price'; price: number }
  | { kind: 'token'; input: number; output: number }
  | { kind: 'expression' }

const emptyFields: NumericFieldState = {
  ratio: '',
  completionRatio: '',
  cacheRatio: '',
  createCacheRatio: '',
  imageRatio: '',
  audioRatio: '',
  audioCompletionRatio: '',
}

const numericFields: Array<{
  key: NumericFieldKey
  apiKey: string
  label: string
  hint: string
}> = [
  {
    key: 'ratio',
    apiKey: 'ModelRatio',
    label: 'console.modelPricing.field.ratio',
    hint: 'console.modelPricing.field.ratioHint',
  },
  {
    key: 'completionRatio',
    apiKey: 'CompletionRatio',
    label: 'console.modelPricing.field.completionRatio',
    hint: 'console.modelPricing.field.completionRatioHint',
  },
  {
    key: 'cacheRatio',
    apiKey: 'CacheRatio',
    label: 'console.modelPricing.field.cacheRatio',
    hint: 'console.modelPricing.field.cacheRatioHint',
  },
  {
    key: 'createCacheRatio',
    apiKey: 'CreateCacheRatio',
    label: 'console.modelPricing.field.createCacheRatio',
    hint: 'console.modelPricing.field.createCacheRatioHint',
  },
  {
    key: 'imageRatio',
    apiKey: 'ImageRatio',
    label: 'console.modelPricing.field.imageRatio',
    hint: 'console.modelPricing.field.imageRatioHint',
  },
  {
    key: 'audioRatio',
    apiKey: 'AudioRatio',
    label: 'console.modelPricing.field.audioRatio',
    hint: 'console.modelPricing.field.audioRatioHint',
  },
  {
    key: 'audioCompletionRatio',
    apiKey: 'AudioCompletionRatio',
    label: 'console.modelPricing.field.audioCompletionRatio',
    hint: 'console.modelPricing.field.audioCompletionRatioHint',
  },
]

function stringValue(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function parseOptionalNumber(raw: string): { value?: number; error?: string } {
  const text = raw.trim()
  if (!text) return {}
  const value = Number(text)
  if (!Number.isFinite(value) || value < 0) {
    return { error: 'invalid' }
  }
  return { value }
}

function inferMode(entry: ModelPricingEntry): PricingMode {
  const configured = entry.configured ?? {}
  if (configured['billing_setting.billing_mode'] === 'tiered_expr') return 'tiered_expr'
  if (configured.ModelPrice !== undefined) return 'per_request'
  if (numericFields.some((field) => configured[field.apiKey] !== undefined)) return 'per_token'
  const effective = entry.effective ?? {}
  if (effective['billing_setting.billing_mode'] === 'tiered_expr') return 'tiered_expr'
  if (effective.ModelPrice !== undefined) return 'per_request'
  return 'per_token'
}

function buildEditing(entry: ModelPricingEntry, isNew: boolean): EditingState {
  const configured = entry.configured ?? {}
  const effective = entry.effective ?? {}
  const mode = isNew ? 'per_token' : inferMode(entry)
  const fields = { ...emptyFields }
  for (const field of numericFields) {
    fields[field.key] = stringValue(configured[field.apiKey])
  }
  let billingExpr = stringValue(configured['billing_setting.billing_expr'])
  if (!billingExpr && mode === 'tiered_expr') {
    billingExpr = stringValue(effective['billing_setting.billing_expr'])
  }
  const pluginOverrides: PluginOverride[] = []
  const configuredPlugins = configured['billing_setting.plugin_billing_expr']
  const configuredMap =
    configuredPlugins && typeof configuredPlugins === 'object' && !Array.isArray(configuredPlugins)
      ? (configuredPlugins as Record<string, unknown>)
      : {}
  for (const key of Object.keys(configuredMap).sort()) {
    const expression = stringValue(configuredMap[key])
    if (expression) pluginOverrides.push({ key, expression })
  }
  return {
    modelName: entry.model_name,
    expectedVersion: entry.version,
    isNew,
    mode,
    price: stringValue(configured.ModelPrice),
    fields,
    billingExpr,
    pluginOverrides,
    effective,
  }
}

function formatUSD(value: number) {
  if (!Number.isFinite(value)) return '-'
  if (value >= 1) return `$${value.toFixed(2)}`
  return `$${value.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}`
}

function buildPricingValues(editing: EditingState): { pricing?: PricingValues; error?: string } {
  const pricing: PricingValues = {}
  if (editing.mode === 'tiered_expr') {
    const expression = editing.billingExpr.trim()
    if (!expression) {
      return { error: 'console.modelPricing.error.missingExpression' }
    }
    pricing['billing_setting.billing_mode'] = 'tiered_expr'
    pricing['billing_setting.billing_expr'] = expression
  } else if (editing.mode === 'per_request') {
    const parsed = parseOptionalNumber(editing.price)
    if (parsed.error) {
      return { error: 'console.modelPricing.error.invalidNumber' }
    }
    if (parsed.value === undefined) {
      return { error: 'console.modelPricing.error.missingPrice' }
    }
    pricing['billing_setting.billing_mode'] = 'ratio'
    pricing.ModelPrice = parsed.value
  } else {
    pricing['billing_setting.billing_mode'] = 'ratio'
    let count = 0
    for (const field of numericFields) {
      const parsed = parseOptionalNumber(editing.fields[field.key])
      if (parsed.error) return { error: 'console.modelPricing.error.invalidNumber' }
      if (parsed.value !== undefined) {
        pricing[field.apiKey] = parsed.value
        count += 1
      }
    }
    if (count === 0) {
      return { error: 'console.modelPricing.error.missingRatio' }
    }
  }
  const pluginMap: Record<string, string> = {}
  for (const item of editing.pluginOverrides) {
    const key = item.key.trim()
    const expression = item.expression.trim()
    if (!key && !expression) continue
    if (!key || !expression) {
      return { error: 'console.modelPricing.error.pluginIncomplete' }
    }
    pluginMap[key] = expression
  }
  if (Object.keys(pluginMap).length > 0) {
    pricing['billing_setting.plugin_billing_expr'] = pluginMap
  }
  return { pricing }
}

function EntrySummary(props: {
  entry: ModelPricingEntry
  quotaPerUnit: number
  t: (key: string, values?: Record<string, string | number>) => string
}) {
  const { entry, quotaPerUnit, t } = props
  const effective = entry.effective ?? entry.configured ?? {}
  const configured = entry.configured ?? {}
  if (effective['billing_setting.billing_mode'] === 'tiered_expr') {
    return (
      <div className='mt-2 space-y-1'>
        <p className='text-[10px] uppercase tracking-[0.12em] text-subtle'>
          {t('console.modelPricing.summary.expression')}
        </p>
        <code className='block overflow-x-auto rounded-sm border border-line bg-canvas/60 px-2 py-1.5 text-[10.5px] text-muted'>
          {stringValue(effective['billing_setting.billing_expr'])}
        </code>
      </div>
    )
  }
  if (effective.ModelPrice !== undefined) {
    const price = Number(effective.ModelPrice)
    return (
      <div className='mt-2 flex flex-wrap items-center gap-2'>
        <Badge variant='accent'>
          {t('console.modelPricing.summary.perRequest', { price: formatUSD(price) })}
        </Badge>
      </div>
    )
  }
  const ratio = Number(effective.ModelRatio)
  const completion = Number(effective.CompletionRatio)
  const baseUSD = Number.isFinite(ratio) && quotaPerUnit > 0 ? (ratio * 1_000_000) / quotaPerUnit : NaN
  const outputUSD = Number.isFinite(baseUSD) && Number.isFinite(completion) ? baseUSD * completion : NaN
  const cacheRatio = configured.CacheRatio !== undefined ? Number(configured.CacheRatio) : undefined
  if (!Number.isFinite(baseUSD)) {
    return (
      <p className='mt-2 text-[11px] text-subtle'>{t('console.modelPricing.summary.empty')}</p>
    )
  }
  return (
    <div className='mt-2 flex flex-wrap items-center gap-2'>
      <Badge variant='outline'>
        {t('console.modelPricing.summary.inputPrice', { price: formatUSD(baseUSD) })}
      </Badge>
      {Number.isFinite(outputUSD) ? (
        <Badge variant='outline'>
          {t('console.modelPricing.summary.outputPrice', { price: formatUSD(outputUSD) })}
        </Badge>
      ) : null}
      {cacheRatio !== undefined && Number.isFinite(cacheRatio) ? (
        <Badge variant='default'>
          {t('console.modelPricing.summary.cacheRatio', { ratio: cacheRatio })}
        </Badge>
      ) : null}
    </div>
  )
}

export function ModelPricingPanel(props: { onSaved?: () => void }) {
  const { t } = useI18n()
  const token = useAuthStore((state) => state.accessToken)
  const remote = useRemote<ModelPricingSnapshot | null>('/api/option/model_pricing', null)
  const status = useRemote<{ quota_per_unit?: number }>('/api/status', {})
  const quotaPerUnit = status.data.quota_per_unit && status.data.quota_per_unit > 0 ? status.data.quota_per_unit : 500000
  const [editing, setEditing] = useState<EditingState | null>(null)
  const [saving, setSaving] = useState(false)
  const [resetTarget, setResetTarget] = useState<ModelPricingEntry | null>(null)

  const snapshot = remote.data
  const entries = useMemo(() => snapshot?.entries ?? [], [snapshot])

  function startEdit(entry: ModelPricingEntry) {
    setEditing(buildEditing(entry, false))
  }

  function startCreate() {
    setEditing({
      modelName: '',
      expectedVersion: snapshot?.empty_version ?? '',
      isNew: true,
      mode: 'per_token',
      price: '',
      fields: { ...emptyFields },
      billingExpr: '',
      pluginOverrides: [],
      effective: {},
    })
  }

  async function saveEditing() {
    if (!editing) return
    const modelName = editing.modelName.trim()
    if (!modelName) {
      toast.error(t('Model name is required'))
      return
    }
    if (editing.isNew && entries.some((entry) => entry.model_name === modelName)) {
      toast.error(t('console.modelPricing.error.duplicateModel'))
      return
    }
    const built = buildPricingValues(editing)
    if (built.error) {
      toast.error(t(built.error))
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
              pricing: built.pricing,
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

  async function restoreDefault() {
    if (!resetTarget) return
    setSaving(true)
    try {
      if (token && token !== 'demo') {
        await api.patch('/api/option/model_pricing', {
          changes: [
            {
              model_name: resetTarget.model_name,
              expected_version: resetTarget.version,
              pricing: {},
              reset: true,
            },
          ],
        })
      }
      setResetTarget(null)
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

  const preview = useMemo<PricingPreview | null>(() => {
    if (!editing) return null
    if (editing.mode === 'per_request') {
      const parsed = parseOptionalNumber(editing.price)
      return parsed.value !== undefined ? { kind: 'price', price: parsed.value } : null
    }
    if (editing.mode === 'tiered_expr') {
      return { kind: 'expression' }
    }
    const ratio = parseOptionalNumber(editing.fields.ratio).value
    if (ratio === undefined) return null
    const completion =
      parseOptionalNumber(editing.fields.completionRatio).value ?? 1
    const input = (ratio * 1_000_000) / quotaPerUnit
    return { kind: 'token', input, output: input * completion }
  }, [editing, quotaPerUnit])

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

  return (
    <div className='space-y-4'>
      <div className='rounded-sm border border-accent/20 bg-accent/5 px-3.5 py-3'>
        <p className='text-[12px] font-medium'>{t('console.modelPricing.helpTitle')}</p>
        <p className='mt-1 text-[11px] leading-5 text-muted'>
          {t('console.modelPricing.helpBody')}
        </p>
      </div>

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
              className='flex flex-wrap items-start justify-between gap-3 rounded-sm border border-line bg-canvas/30 px-3 py-3'
            >
              <div className='min-w-0 flex-1'>
                <div className='flex flex-wrap items-center gap-2'>
                  <span className='break-all text-[12px] font-medium'>{entry.model_name}</span>
                  <Badge variant='outline'>v{entry.version.slice(0, 8)}</Badge>
                </div>
                <EntrySummary entry={entry} quotaPerUnit={quotaPerUnit} t={t} />
              </div>
              <div className='flex items-center gap-1.5'>
                <Button variant='outline' size='sm' onClick={() => startEdit(entry)}>
                  <Pencil className='size-3.5' />
                  {t('common.edit')}
                </Button>
              </div>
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
        <DialogContent className='max-w-3xl'>
          <DialogHeader>
            <DialogTitle>
              {editing?.isNew ? t('Add model pricing') : t('Edit model pricing')}
            </DialogTitle>
            <DialogDescription>
              {t('console.modelPricing.dialogDescription')}
            </DialogDescription>
          </DialogHeader>
          {editing ? (
            <div className='max-h-[68vh] space-y-4 overflow-y-auto pr-1'>
              <div className='grid gap-3 sm:grid-cols-2'>
                <div>
                  <Label htmlFor='model-pricing-name'>{t('Model name')}</Label>
                  <Input
                    id='model-pricing-name'
                    value={editing.modelName}
                    disabled={!editing.isNew}
                    onChange={(event) =>
                      setEditing((current) =>
                        current ? { ...current, modelName: event.target.value } : current
                      )
                    }
                    placeholder='gpt-4o'
                  />
                </div>
                <div>
                  <Label htmlFor='model-pricing-mode'>{t('console.modelPricing.mode.label')}</Label>
                  <Select
                    value={editing.mode}
                    onValueChange={(value) =>
                      setEditing((current) =>
                        current ? { ...current, mode: value as PricingMode } : current
                      )
                    }
                  >
                    <SelectTrigger id='model-pricing-mode'>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='per_token'>
                        {t('console.modelPricing.mode.per_token')}
                      </SelectItem>
                      <SelectItem value='per_request'>
                        {t('console.modelPricing.mode.per_request')}
                      </SelectItem>
                      <SelectItem value='tiered_expr'>
                        {t('console.modelPricing.mode.tiered_expr')}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FieldHint>
                    {editing.mode === 'per_token'
                      ? t('console.modelPricing.mode.per_tokenHint')
                      : editing.mode === 'per_request'
                        ? t('console.modelPricing.mode.per_requestHint')
                        : t('console.modelPricing.mode.tiered_exprHint')}
                  </FieldHint>
                </div>
              </div>

              {editing.mode === 'per_token' ? (
                <div className='grid gap-3 sm:grid-cols-2'>
                  {numericFields.map((field) => (
                    <div key={field.key}>
                      <Label htmlFor={`model-pricing-${field.key}`}>
                        {t(field.label)}
                      </Label>
                      <Input
                        id={`model-pricing-${field.key}`}
                        type='number'
                        step='any'
                        min='0'
                        value={editing.fields[field.key]}
                        placeholder={stringValue(editing.effective[field.apiKey]) || '0'}
                        onChange={(event) =>
                          setEditing((current) =>
                            current
                              ? {
                                  ...current,
                                  fields: {
                                    ...current.fields,
                                    [field.key]: event.target.value,
                                  },
                                }
                              : current
                          )
                        }
                        className='font-mono text-[12px]'
                      />
                      <FieldHint>{t(field.hint)}</FieldHint>
                    </div>
                  ))}
                </div>
              ) : null}

              {editing.mode === 'per_request' ? (
                <div>
                  <Label htmlFor='model-pricing-price'>
                    {t('console.modelPricing.field.price')}
                  </Label>
                  <Input
                    id='model-pricing-price'
                    type='number'
                    step='any'
                    min='0'
                    value={editing.price}
                    placeholder={stringValue(editing.effective.ModelPrice) || '0.04'}
                    onChange={(event) =>
                      setEditing((current) =>
                        current ? { ...current, price: event.target.value } : current
                      )
                    }
                    className='font-mono text-[12px]'
                  />
                  <FieldHint>{t('console.modelPricing.field.priceHint')}</FieldHint>
                </div>
              ) : null}

              {editing.mode === 'tiered_expr' ? (
                <div>
                  <Label htmlFor='model-pricing-expression'>
                    {t('console.modelPricing.field.billingExpr')}
                  </Label>
                  <Textarea
                    id='model-pricing-expression'
                    value={editing.billingExpr}
                    onChange={(event) =>
                      setEditing((current) =>
                        current ? { ...current, billingExpr: event.target.value } : current
                      )
                    }
                    placeholder='tier("base", p * 2 + c * 8)'
                    className='min-h-32 font-mono text-[11.5px]'
                  />
                  <FieldHint>{t('console.modelPricing.field.billingExprHint')}</FieldHint>
                </div>
              ) : null}

              <div className='rounded-sm border border-line bg-canvas/30 px-3 py-3'>
                <p className='text-[10px] uppercase tracking-[0.12em] text-subtle'>
                  {t('console.modelPricing.previewTitle')}
                </p>
                {preview?.kind === 'price' ? (
                  <p className='mt-1.5 font-mono text-[13px] text-gradient'>
                    {formatUSD(preview.price)} {t('console.modelPricing.preview.perRequest')}
                  </p>
                ) : preview?.kind === 'token' ? (
                  <div className='mt-1.5 flex flex-wrap items-center gap-2'>
                    <Badge variant='outline'>
                      {t('console.modelPricing.summary.inputPrice', {
                        price: formatUSD(preview.input),
                      })}
                    </Badge>
                    <Badge variant='outline'>
                      {t('console.modelPricing.summary.outputPrice', {
                        price: formatUSD(preview.output),
                      })}
                    </Badge>
                  </div>
                ) : editing.mode === 'tiered_expr' ? (
                  <p className='mt-1.5 text-[11px] leading-5 text-muted'>
                    {t('console.modelPricing.preview.expression')}
                  </p>
                ) : (
                  <p className='mt-1.5 text-[11px] text-subtle'>
                    {t('console.modelPricing.preview.empty')}
                  </p>
                )}
                <p className='mt-2 text-[10px] leading-4 text-subtle'>
                  {t('console.modelPricing.preview.note', {
                    unit: String(quotaPerUnit),
                  })}
                </p>
              </div>

              <div className='space-y-2 rounded-sm border border-line bg-canvas/30 px-3 py-3'>
                <div className='flex items-center justify-between gap-2'>
                  <div>
                    <p className='text-[11.5px] font-medium'>
                      {t('console.modelPricing.plugin.title')}
                    </p>
                    <p className='mt-0.5 text-[10.5px] leading-5 text-muted'>
                      {t('console.modelPricing.plugin.hint')}
                    </p>
                  </div>
                  <Button
                    type='button'
                    variant='outline'
                    size='sm'
                    onClick={() =>
                      setEditing((current) =>
                        current
                          ? {
                              ...current,
                              pluginOverrides: [
                                ...current.pluginOverrides,
                                { key: '', expression: '' },
                              ],
                            }
                          : current
                      )
                    }
                  >
                    <Plus className='size-3.5' />
                    {t('console.modelPricing.plugin.add')}
                  </Button>
                </div>
                {editing.pluginOverrides.length === 0 ? (
                  <p className='text-[10.5px] text-subtle'>
                    {t('console.modelPricing.plugin.empty')}
                  </p>
                ) : (
                  <div className='space-y-2'>
                    {editing.pluginOverrides.map((override, index) => (
                      <div key={index} className='grid gap-2 sm:grid-cols-[180px_1fr_auto]'>
                        <Input
                          value={override.key}
                          placeholder='plugin-key'
                          onChange={(event) =>
                            setEditing((current) => {
                              if (!current) return current
                              const next = [...current.pluginOverrides]
                              next[index] = { ...next[index], key: event.target.value }
                              return { ...current, pluginOverrides: next }
                            })
                          }
                          className='font-mono text-[11px]'
                        />
                        <Input
                          value={override.expression}
                          placeholder='u("seconds") * 0.4'
                          onChange={(event) =>
                            setEditing((current) => {
                              if (!current) return current
                              const next = [...current.pluginOverrides]
                              next[index] = { ...next[index], expression: event.target.value }
                              return { ...current, pluginOverrides: next }
                            })
                          }
                          className='font-mono text-[11px]'
                        />
                        <Button
                          type='button'
                          variant='ghost'
                          size='sm'
                          className='px-2 text-danger'
                          onClick={() =>
                            setEditing((current) =>
                              current
                                ? {
                                    ...current,
                                    pluginOverrides: current.pluginOverrides.filter(
                                      (_, itemIndex) => itemIndex !== index
                                    ),
                                  }
                                : current
                            )
                          }
                        >
                          <Trash2 className='size-3.5' />
                          <span className='sr-only'>
                            {t('console.modelPricing.plugin.remove')}
                          </span>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
          <DialogFooter>
            {editing && !editing.isNew ? (
              <Button
                variant='outline'
                size='sm'
                className='mr-auto'
                disabled={saving}
                onClick={() => {
                  const entry = entries.find((item) => item.model_name === editing.modelName)
                  if (entry) setResetTarget(entry)
                }}
              >
                <RotateCcw className='size-3.5' />
                {t('console.modelPricing.reset.label')}
              </Button>
            ) : null}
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

      <ConfirmDialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open && !saving) setResetTarget(null)
        }}
        title={t('console.modelPricing.reset.title')}
        description={t('console.modelPricing.reset.description')}
        confirmLabel={t('console.modelPricing.reset.confirm')}
        cancelLabel={t('common.cancel')}
        danger
        onConfirm={restoreDefault}
      />
    </div>
  )
}
