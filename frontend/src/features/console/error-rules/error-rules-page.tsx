'use client'

import { Plus, RefreshCw, Save, SearchCheck, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, StatCard } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { toBcp47, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { useRemote } from '@/lib/use-remote'
import { formatDate } from '@/lib/utils'
import { ChannelTypeSelect } from '@/features/console/channels/channel-types'

type SettingEntry = {
  key: string
  value: string
  default: string
  description: string
}

type ErrorCatalogItem = {
  code: string
  category: string
  retryable: boolean
  http_status: number
  messages: Record<string, string>
}

type ErrorRule = {
  id: number
  name: string
  scope: string
  scope_value: string
  match_type: string
  match_value: string
  target_code: string
  target_message_key: string
  priority: number
  enabled: boolean
  created_at: number
  updated_at: number
}

type TaskFailure = {
  id: number
  task_id: string
  platform: string
  channel_id: number
  plugin_key: string
  model_name: string
  raw_code: string
  raw_message: string
  normalized_code: string
  created_at: number
}

type HealthState = {
  channel_id: number
  consecutive_failures: number
  cooldown_until: number
  last_failure_at: number
  last_success_at: number
  last_http_status: number
}

type PreviewResult = {
  code: string
  category: string
  retryable: boolean
  http_status: number
  message_key: string
  message: string
}

const emptyRule: ErrorRule = {
  id: 0,
  name: '',
  scope: 'global',
  scope_value: '',
  match_type: 'keyword',
  match_value: '',
  target_code: 'task.failed.unknown',
  target_message_key: '',
  priority: 100,
  enabled: true,
  created_at: 0,
  updated_at: 0,
}

const settingLabels: Record<string, string> = {
  'error_normalization.enabled': 'Normalize task errors',
  'routing.exclude_tried_channels': 'Exclude tried channels on retry',
  'routing.health_enabled': 'Enable channel health cooldown',
  'routing.health_failure_threshold': 'Failures before cooldown',
  'routing.health_cooldown_seconds': 'Health cooldown seconds',
  'response_projection.strict': 'Hide platform details in user responses',
  'routing.priority_override_enabled': 'Allow custom routing priority overrides',
}

const scopeKeys = ['global', 'channel_type', 'channel', 'plugin', 'model'] as const
const matchKeys = ['code', 'status', 'keyword', 'regex'] as const

function scopeLabelKey(scope: string) {
  return `console.errorRules.scope.${scope}`
}

function matchLabelKey(match: string) {
  return `console.errorRules.match.${match}`
}

function settingLabelKey(key: string) {
  return `console.errorRules.setting.${key}`
}

export function ErrorRulesPage(props: { locale: Locale }) {
  const { t } = useI18n()
  const locale = toBcp47(props.locale)
  const settingsRemote = useRemote<{ entries: SettingEntry[] }>('/api/custom/settings', {
    entries: [],
  })
  const catalogRemote = useRemote<{ items: ErrorCatalogItem[] }>('/api/custom/error-catalog', {
    items: [],
  })
  const rulesRemote = useRemote<{ items: ErrorRule[] }>('/api/custom/error-rules', { items: [] })
  const failuresRemote = useRemote<{ items: TaskFailure[]; total: number }>(
    '/api/custom/task-failures?limit=20',
    { items: [], total: 0 }
  )
  const statsRemote = useRemote<{ items: Array<{ normalized_code: string; count: number }> }>(
    '/api/custom/task-failures/stats',
    { items: [] }
  )
  const healthRemote = useRemote<{ items: HealthState[] }>('/api/custom/routing/health', {
    items: [],
  })

  const [settingsDraft, setSettingsDraft] = useState<Record<string, string>>({})
  const [savingSettings, setSavingSettings] = useState(false)
  const [ruleDialogOpen, setRuleDialogOpen] = useState(false)
  const [ruleDraft, setRuleDraft] = useState<ErrorRule>(emptyRule)
  const [savingRule, setSavingRule] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ErrorRule | null>(null)

  const [previewForm, setPreviewForm] = useState({
    code: '',
    message: '',
    status: '400',
    channel_id: '',
    channel_type: '',
    plugin_key: '',
    model: '',
  })
  const [previewResult, setPreviewResult] = useState<PreviewResult | null>(null)
  const [previewing, setPreviewing] = useState(false)

  const settingsEntries = useMemo(() => settingsRemote.data.entries, [settingsRemote.data.entries])
  const unhealthy = useMemo(
    () => healthRemote.data.items.filter((item) => item.cooldown_until > 0).length,
    [healthRemote.data.items]
  )
  const unknownCount = useMemo(
    () => statsRemote.data.items.find((item) => item.normalized_code === 'task.failed.unknown')?.count ?? 0,
    [statsRemote.data.items]
  )
  const catalogOptions = useMemo(
    () => catalogRemote.data.items.map((item) => item.code),
    [catalogRemote.data.items]
  )
  const catalogMessage = (code: string) => {
    const item = catalogRemote.data.items.find((entry) => entry.code === code)
    if (!item) return code
    return item.messages[locale] ?? item.messages.en ?? code
  }

  function enumLabel(prefix: string, value: string) {
    const key = `${prefix}.${value}`
    const label = t(key)
    return label === key ? value : label
  }

  function refreshAll() {
    settingsRemote.refresh()
    rulesRemote.refresh()
    failuresRemote.refresh()
    statsRemote.refresh()
    healthRemote.refresh()
  }

  function settingValue(entry: SettingEntry) {
    return settingsDraft[entry.key] ?? entry.value
  }

  async function saveSettings() {
    setSavingSettings(true)
    try {
      const values = Object.fromEntries(
        settingsEntries.map((entry) => [entry.key, settingValue(entry)])
      )
      await api.put('/api/custom/settings', { values })
      settingsRemote.refresh()
      toast.success(t('console.errorRules.settings.saved'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingSettings(false)
    }
  }

  function openCreateRule() {
    setRuleDraft({ ...emptyRule })
    setRuleDialogOpen(true)
  }

  function openEditRule(rule: ErrorRule) {
    setRuleDraft({ ...rule })
    setRuleDialogOpen(true)
  }

  async function saveRule() {
    setSavingRule(true)
    try {
      await api.post('/api/custom/error-rules', ruleDraft)
      setRuleDialogOpen(false)
      rulesRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingRule(false)
    }
  }

  async function deleteRule() {
    if (!deleteTarget) return
    try {
      await api.delete(`/api/custom/error-rules/${deleteTarget.id}`)
      setDeleteTarget(null)
      rulesRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function runPreview() {
    setPreviewing(true)
    try {
      const result = await api.post<PreviewResult>('/api/custom/error-rules/preview', {
        code: previewForm.code,
        message: previewForm.message,
        status: Number(previewForm.status) || 0,
        channel_id: Number(previewForm.channel_id) || 0,
        channel_type: Number(previewForm.channel_type) || 0,
        plugin_key: previewForm.plugin_key,
        model: previewForm.model,
      })
      setPreviewResult(result)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setPreviewing(false)
    }
  }

  const isBoolSetting = (entry: SettingEntry) => entry.default === 'true' || entry.default === 'false'
  const isNumberSetting = (entry: SettingEntry) =>
    entry.key.includes('threshold') || entry.key.includes('seconds')

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.errorRules.title')}
        description={t('console.errorRules.subtitle')}
        actions={
          <Button variant='outline' size='sm' onClick={refreshAll}>
            <RefreshCw className='size-3.5' />
            {t('common.refresh')}
          </Button>
        }
      />

      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          label={t('console.errorRules.overview.rules')}
          value={String(rulesRemote.data.items.length)}
        />
        <StatCard
          label={t('console.errorRules.overview.failures')}
          value={String(failuresRemote.data.total)}
        />
        <StatCard
          label={t('console.errorRules.overview.unhealthy')}
          value={String(unhealthy)}
        />
        <StatCard
          label={t('console.errorRules.overview.unknown')}
          value={String(unknownCount)}
        />
      </div>

      <div className='mt-4 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.errorRules.settings.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>
                {t('console.errorRules.settings.description')}
              </p>
            </div>
            <Button size='sm' onClick={saveSettings} disabled={savingSettings}>
              <Save className='size-3.5' />
              {t('common.save')}
            </Button>
          </CardHeader>
          <CardContent className='grid gap-4 md:grid-cols-2'>
            {settingsEntries.map((entry) => (
              <div key={entry.key} className='rounded-sm border border-line/70 p-3'>
                <div className='flex items-start justify-between gap-3'>
                  <div>
                    <Label className='mb-0.5'>
                      {settingLabels[entry.key]
                        ? t(settingLabelKey(entry.key))
                        : entry.key}
                    </Label>
                    <p className='text-[10.5px] leading-5 text-subtle'>{entry.description}</p>
                  </div>
                  {isBoolSetting(entry) ? (
                    <Switch
                      checked={settingValue(entry) === 'true'}
                      onCheckedChange={(checked) =>
                        setSettingsDraft((current) => ({
                          ...current,
                          [entry.key]: checked ? 'true' : 'false',
                        }))
                      }
                    />
                  ) : null}
                </div>
                {isNumberSetting(entry) ? (
                  <Input
                    className='mt-2 h-9'
                    type='number'
                    value={settingValue(entry)}
                    onChange={(event) =>
                      setSettingsDraft((current) => ({
                        ...current,
                        [entry.key]: event.target.value,
                      }))
                    }
                  />
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.errorRules.preview.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>
                {t('console.errorRules.preview.description')}
              </p>
            </div>
            <Button size='sm' variant='outline' onClick={runPreview} disabled={previewing}>
              <SearchCheck className='size-3.5' />
              {previewing ? t('common.saving') : t('console.errorRules.preview.run')}
            </Button>
          </CardHeader>
          <CardContent className='space-y-3'>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div>
                <Label>{t('console.errorRules.preview.code')}</Label>
                <Input
                  value={previewForm.code}
                  onChange={(event) =>
                    setPreviewForm((current) => ({ ...current, code: event.target.value }))
                  }
                />
              </div>
              <div>
                <Label>{t('console.errorRules.preview.status')}</Label>
                <Input
                  value={previewForm.status}
                  onChange={(event) =>
                    setPreviewForm((current) => ({ ...current, status: event.target.value }))
                  }
                />
              </div>
              <div>
                <Label>{t('console.errorRules.preview.channelId')}</Label>
                <Input
                  value={previewForm.channel_id}
                  onChange={(event) =>
                    setPreviewForm((current) => ({ ...current, channel_id: event.target.value }))
                  }
                />
              </div>
              <div>
                <Label>{t('console.errorRules.preview.channelType')}</Label>
                <ChannelTypeSelect
                  allowAny
                  value={previewForm.channel_type}
                  onValueChange={(value) =>
                    setPreviewForm((current) => ({ ...current, channel_type: value }))
                  }
                />
              </div>
              <div>
                <Label>{t('console.errorRules.preview.plugin')}</Label>
                <Input
                  value={previewForm.plugin_key}
                  onChange={(event) =>
                    setPreviewForm((current) => ({ ...current, plugin_key: event.target.value }))
                  }
                />
              </div>
              <div>
                <Label>{t('console.errorRules.preview.model')}</Label>
                <Input
                  value={previewForm.model}
                  onChange={(event) =>
                    setPreviewForm((current) => ({ ...current, model: event.target.value }))
                  }
                />
              </div>
            </div>
            <div>
              <Label>{t('console.errorRules.preview.message')}</Label>
              <Textarea
                value={previewForm.message}
                onChange={(event) =>
                  setPreviewForm((current) => ({ ...current, message: event.target.value }))
                }
              />
            </div>
            {previewResult ? (
              <div className='rounded-sm border border-accent/20 bg-accent/5 p-3 text-[11.5px]'>
                <div className='flex flex-wrap items-center gap-2'>
                  <Badge variant='accent'>{previewResult.code}</Badge>
                  <Badge variant='outline'>
                    {enumLabel('console.errorRules.category', previewResult.category)}
                  </Badge>
                  <Badge variant={previewResult.retryable ? 'warning' : 'default'}>
                    {previewResult.retryable ? t('common.enabled') : t('console.errorRules.preview.noRetry')}
                  </Badge>
                </div>
                <p className='mt-2 leading-5 text-ink'>{previewResult.message}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.errorRules.rules.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>
              {t('console.errorRules.rules.description')}
            </p>
          </div>
          <Button size='sm' onClick={openCreateRule}>
            <Plus className='size-3.5' />
            {t('console.errorRules.rules.add')}
          </Button>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.errorRules.rules.name')}</TableHead>
                <TableHead>{t('console.errorRules.rules.scope')}</TableHead>
                <TableHead>{t('console.errorRules.rules.matchType')}</TableHead>
                <TableHead>{t('console.errorRules.rules.matchValue')}</TableHead>
                <TableHead>{t('console.errorRules.rules.targetCode')}</TableHead>
                <TableHead>{t('console.errorRules.rules.priority')}</TableHead>
                <TableHead>{t('console.errorRules.rules.enabled')}</TableHead>
                <TableHead className='text-right'>{t('console.errorRules.rules.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rulesRemote.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className='py-10 text-center text-[11px] text-subtle'>
                    {rulesRemote.loading ? t('common.loading') : t('console.errorRules.rules.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                rulesRemote.data.items.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className='pl-5'>
                      <div className='font-medium'>{rule.name || `#${rule.id}`}</div>
                    </TableCell>
                    <TableCell className='text-[11px]'>
                      {t(scopeLabelKey(rule.scope))}
                      {rule.scope_value ? `: ${rule.scope_value}` : ''}
                    </TableCell>
                    <TableCell className='text-[11px]'>{t(matchLabelKey(rule.match_type))}</TableCell>
                    <TableCell className='max-w-[260px] truncate font-mono text-[10.5px]' title={rule.match_value}>
                      {rule.match_value}
                    </TableCell>
                    <TableCell>
                      <span title={catalogMessage(rule.target_code)}>
                        <Badge variant='outline'>{rule.target_code}</Badge>
                      </span>
                    </TableCell>
                    <TableCell className='font-mono text-[11px]'>{rule.priority}</TableCell>
                    <TableCell>
                      <Badge variant={rule.enabled ? 'success' : 'default'}>
                        {rule.enabled ? t('common.enabled') : t('common.disabled')}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='inline-flex gap-1'>
                        <Button
                          size='sm'
                          variant='ghost'
                          className='h-7 px-2 text-[10.5px]'
                          onClick={() => openEditRule(rule)}
                        >
                          {t('common.edit')}
                        </Button>
                        <Button
                          size='sm'
                          variant='ghost'
                          className='h-7 px-2 text-[10.5px] text-danger'
                          onClick={() => setDeleteTarget(rule)}
                        >
                          <Trash2 className='size-3' />
                          {t('console.errorRules.rules.delete')}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className='mt-4 grid gap-4 xl:grid-cols-2'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.errorRules.failures.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>
                {t('console.errorRules.failures.description')}
              </p>
            </div>
          </CardHeader>
          <CardContent className='p-0'>
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='pl-5'>{t('console.errorRules.failures.task')}</TableHead>
                  <TableHead>{t('console.errorRules.failures.normalized')}</TableHead>
                  <TableHead>{t('console.errorRules.failures.raw')}</TableHead>
                  <TableHead className='text-right'>{t('console.errorRules.failures.time')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {failuresRemote.data.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className='py-8 text-center text-[11px] text-subtle'>
                      {t('console.errorRules.failures.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  failuresRemote.data.items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className='pl-5 font-mono text-[10.5px]'>
                        <div>{item.task_id}</div>
                        <div className='text-subtle'>
                          {item.platform || '-'} · {item.channel_id || '-'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant='outline'>{item.normalized_code}</Badge>
                      </TableCell>
                      <TableCell className='max-w-[220px] truncate text-[10.5px] text-muted' title={item.raw_message}>
                        {item.raw_message}
                      </TableCell>
                      <TableCell className='text-right text-[10.5px] text-subtle'>
                        {item.created_at ? formatDate(item.created_at * 1000, locale) : '-'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.errorRules.health.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>
                {t('console.errorRules.health.description')}
              </p>
            </div>
          </CardHeader>
          <CardContent className='p-0'>
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='pl-5'>{t('console.errorRules.health.channel')}</TableHead>
                  <TableHead>{t('console.errorRules.health.failures')}</TableHead>
                  <TableHead>{t('console.errorRules.health.lastStatus')}</TableHead>
                  <TableHead className='text-right'>{t('console.errorRules.health.cooldown')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {healthRemote.data.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className='py-8 text-center text-[11px] text-subtle'>
                      {t('console.errorRules.health.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  healthRemote.data.items.map((item) => (
                    <TableRow key={item.channel_id}>
                      <TableCell className='pl-5 font-mono text-[11px]'>#{item.channel_id}</TableCell>
                      <TableCell className='font-mono text-[11px]'>{item.consecutive_failures}</TableCell>
                      <TableCell className='font-mono text-[11px]'>{item.last_http_status || '-'}</TableCell>
                      <TableCell className='text-right text-[10.5px] text-subtle'>
                        {item.cooldown_until > 0
                          ? formatDate(item.cooldown_until * 1000, locale)
                          : '-'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Dialog open={ruleDialogOpen} onOpenChange={setRuleDialogOpen}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>
              {ruleDraft.id ? t('console.errorRules.rules.edit') : t('console.errorRules.rules.add')}
            </DialogTitle>
            <DialogDescription>{t('console.errorRules.rules.description')}</DialogDescription>
          </DialogHeader>
          <div className='grid gap-3 sm:grid-cols-2'>
            <div className='sm:col-span-2'>
              <Label>{t('console.errorRules.rules.name')}</Label>
              <Input
                value={ruleDraft.name}
                onChange={(event) =>
                  setRuleDraft((current) => ({ ...current, name: event.target.value }))
                }
              />
            </div>
            <div>
              <Label>{t('console.errorRules.rules.scope')}</Label>
              <Select
                value={ruleDraft.scope}
                onValueChange={(value) =>
                  setRuleDraft((current) => ({
                    ...current,
                    scope: value,
                    scope_value: value === current.scope ? current.scope_value : '',
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {scopeKeys.map((scope) => (
                    <SelectItem key={scope} value={scope}>
                      {t(scopeLabelKey(scope))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('console.errorRules.rules.scopeValue')}</Label>
              {ruleDraft.scope === 'channel_type' ? (
                <ChannelTypeSelect
                  value={ruleDraft.scope_value}
                  onValueChange={(value) =>
                    setRuleDraft((current) => ({ ...current, scope_value: value }))
                  }
                />
              ) : (
                <Input
                  value={ruleDraft.scope_value}
                  disabled={ruleDraft.scope === 'global'}
                  onChange={(event) =>
                    setRuleDraft((current) => ({ ...current, scope_value: event.target.value }))
                  }
                />
              )}
            </div>
            <div>
              <Label>{t('console.errorRules.rules.matchType')}</Label>
              <Select
                value={ruleDraft.match_type}
                onValueChange={(value) =>
                  setRuleDraft((current) => ({ ...current, match_type: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {matchKeys.map((match) => (
                    <SelectItem key={match} value={match}>
                      {t(matchLabelKey(match))}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('console.errorRules.rules.targetCode')}</Label>
              <Select
                value={ruleDraft.target_code}
                onValueChange={(value) =>
                  setRuleDraft((current) => ({ ...current, target_code: value }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {catalogOptions.map((code) => (
                    <SelectItem key={code} value={code}>
                      {catalogMessage(code)}
                    </SelectItem>
                  ))}
                  {ruleDraft.target_code && !catalogOptions.includes(ruleDraft.target_code) ? (
                    <SelectItem value={ruleDraft.target_code}>
                      {catalogMessage(ruleDraft.target_code)}
                    </SelectItem>
                  ) : null}
                </SelectContent>
              </Select>
            </div>
            <div className='sm:col-span-2'>
              <Label>{t('console.errorRules.rules.matchValue')}</Label>
              <Textarea
                value={ruleDraft.match_value}
                onChange={(event) =>
                  setRuleDraft((current) => ({ ...current, match_value: event.target.value }))
                }
              />
            </div>
            <div>
              <Label>{t('console.errorRules.rules.priority')}</Label>
              <Input
                type='number'
                value={ruleDraft.priority}
                onChange={(event) =>
                  setRuleDraft((current) => ({
                    ...current,
                    priority: Number(event.target.value) || 100,
                  }))
                }
              />
            </div>
            <div className='flex items-end justify-between rounded-sm border border-line/70 px-3 py-2'>
              <span className='text-[12px]'>{t('console.errorRules.rules.enabled')}</span>
              <Switch
                checked={ruleDraft.enabled}
                onCheckedChange={(checked) =>
                  setRuleDraft((current) => ({ ...current, enabled: checked }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setRuleDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={saveRule} disabled={savingRule}>
              {savingRule ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={t('console.errorRules.rules.deleteTitle')}
        description={t('console.errorRules.rules.deleteDescription')}
        confirmLabel={t('console.errorRules.rules.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onConfirm={deleteRule}
      />
    </div>
  )
}
