'use client'

import { BellRing, Plus, RefreshCw, Save, Trash2 } from 'lucide-react'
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
import { Input, Label } from '@/components/ui/input'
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
import { formatDate, formatNumber } from '@/lib/utils'

type SettingEntry = {
  key: string
  value: string
  default: string
  description: string
}

type AlertOverview = {
  active_total: number
  critical: number
  warning: number
  info: number
  rules: number
  channels: number
}

type AlertCatalog = {
  metrics: Array<{ key: string; description: string; unit: string }>
  operators: string[]
  severities: string[]
}

type AlertRule = {
  id: number
  name: string
  metric: string
  operator: string
  threshold: number
  window_seconds: number
  duration_seconds: number
  severity: string
  enabled: boolean
  silence_until: number
  pending_since: number
}

type AlertEvent = {
  id: number
  rule_id: number
  rule_name: string
  metric: string
  severity: string
  status: string
  value: number
  threshold: number
  message: string
  started_at: number
  resolved_at: number
  acked_at: number
  last_notified_at: number
}

type AlertChannel = {
  id: number
  name: string
  type: string
  enabled: boolean
  email: string
  webhook_url: string
  bark_url: string
  gotify_url: string
  gotify_priority: number
  has_webhook_secret: boolean
  has_gotify_token: boolean
}

type ChannelDraft = {
  id: number
  name: string
  type: string
  enabled: boolean
  email: string
  webhook_url: string
  webhook_secret: string
  bark_url: string
  gotify_url: string
  gotify_token: string
  gotify_priority: number
}

const alertSettingKeys = new Set([
  'alert.enabled',
  'alert.eval_interval_seconds',
  'alert.repeat_interval_seconds',
  'metrics.token',
])

const emptyRule: AlertRule = {
  id: 0,
  name: '',
  metric: 'system.cpu_usage',
  operator: 'gt',
  threshold: 90,
  window_seconds: 0,
  duration_seconds: 60,
  severity: 'warning',
  enabled: true,
  silence_until: 0,
  pending_since: 0,
}

const emptyChannel: ChannelDraft = {
  id: 0,
  name: '',
  type: 'webhook',
  enabled: true,
  email: '',
  webhook_url: '',
  webhook_secret: '',
  bark_url: '',
  gotify_url: '',
  gotify_token: '',
  gotify_priority: 5,
}

const channelTypes = ['email', 'webhook', 'bark', 'gotify']

export function AlertsPage(props: { locale: Locale }) {
  const { t } = useI18n()
  const locale = toBcp47(props.locale)
  const [eventFilter, setEventFilter] = useState<'all' | 'firing' | 'resolved'>('all')

  const settingsRemote = useRemote<{ entries: SettingEntry[] }>('/api/custom/settings', { entries: [] })
  const overviewRemote = useRemote<AlertOverview>('/api/custom/alert/overview', {
    active_total: 0,
    critical: 0,
    warning: 0,
    info: 0,
    rules: 0,
    channels: 0,
  })
  const catalogRemote = useRemote<AlertCatalog>('/api/custom/alert/catalog', {
    metrics: [],
    operators: [],
    severities: [],
  })
  const rulesRemote = useRemote<{ items: AlertRule[] }>('/api/custom/alert/rules', { items: [] })
  const eventsRemote = useRemote<{ items: AlertEvent[]; total: number }>(
    `/api/custom/alert/events?limit=50&status=${eventFilter}`,
    { items: [], total: 0 }
  )
  const channelsRemote = useRemote<{ items: AlertChannel[] }>('/api/custom/alert/channels', {
    items: [],
  })

  const [settingsDraft, setSettingsDraft] = useState<Record<string, string>>({})
  const [savingSettings, setSavingSettings] = useState(false)
  const [ruleDialog, setRuleDialog] = useState(false)
  const [ruleDraft, setRuleDraft] = useState<AlertRule>(emptyRule)
  const [savingRule, setSavingRule] = useState(false)
  const [deleteRule, setDeleteRule] = useState<AlertRule | null>(null)
  const [channelDialog, setChannelDialog] = useState(false)
  const [channelDraft, setChannelDraft] = useState<ChannelDraft>(emptyChannel)
  const [savingChannel, setSavingChannel] = useState(false)
  const [deleteChannel, setDeleteChannel] = useState<AlertChannel | null>(null)

  const alertSettings = useMemo(
    () => settingsRemote.data.entries.filter((entry) => alertSettingKeys.has(entry.key)),
    [settingsRemote.data.entries]
  )
  const metricLabels = useMemo(
    () => new Map(catalogRemote.data.metrics.map((metric) => [metric.key, metric])),
    [catalogRemote.data.metrics]
  )

  function enumLabel(prefix: string, value: string) {
    const key = `${prefix}.${value}`
    const label = t(key)
    return label === key ? value : label
  }

  function metricDescription(key: string) {
    const label = enumLabel('console.alerts.metricDesc', key)
    if (label !== key) return label
    return metricLabels.get(key)?.description ?? ''
  }

  function settingValue(entry: SettingEntry) {
    return settingsDraft[entry.key] ?? entry.value
  }

  function refreshAll() {
    settingsRemote.refresh()
    overviewRemote.refresh()
    rulesRemote.refresh()
    eventsRemote.refresh()
    channelsRemote.refresh()
  }

  async function saveSettings() {
    setSavingSettings(true)
    try {
      const values = Object.fromEntries(alertSettings.map((entry) => [entry.key, settingValue(entry)]))
      await api.put('/api/custom/settings', { values })
      settingsRemote.refresh()
      overviewRemote.refresh()
      toast.success(t('console.alerts.settings.saved'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingSettings(false)
    }
  }

  function openCreateRule() {
    setRuleDraft({ ...emptyRule, metric: catalogRemote.data.metrics[0]?.key ?? 'system.cpu_usage' })
    setRuleDialog(true)
  }

  function openEditRule(rule: AlertRule) {
    setRuleDraft({ ...rule })
    setRuleDialog(true)
  }

  async function saveRule() {
    setSavingRule(true)
    try {
      await api.post('/api/custom/alert/rules', ruleDraft)
      setRuleDialog(false)
      rulesRemote.refresh()
      overviewRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingRule(false)
    }
  }

  async function removeRule() {
    if (!deleteRule) return
    try {
      await api.delete(`/api/custom/alert/rules/${deleteRule.id}`)
      setDeleteRule(null)
      rulesRemote.refresh()
      eventsRemote.refresh()
      overviewRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function silenceRule(rule: AlertRule, minutes: number) {
    try {
      await api.post(`/api/custom/alert/rules/${rule.id}/silence`, { minutes })
      rulesRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function ackEvent(event: AlertEvent) {
    try {
      await api.post(`/api/custom/alert/events/${event.id}/ack`)
      eventsRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  function openCreateChannel() {
    setChannelDraft({ ...emptyChannel })
    setChannelDialog(true)
  }

  function openEditChannel(channel: AlertChannel) {
    setChannelDraft({
      ...emptyChannel,
      ...channel,
      webhook_secret: '',
      gotify_token: '',
    })
    setChannelDialog(true)
  }

  async function saveChannel() {
    setSavingChannel(true)
    try {
      await api.post('/api/custom/alert/channels', channelDraft)
      setChannelDialog(false)
      channelsRemote.refresh()
      overviewRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingChannel(false)
    }
  }

  async function removeChannel() {
    if (!deleteChannel) return
    try {
      await api.delete(`/api/custom/alert/channels/${deleteChannel.id}`)
      setDeleteChannel(null)
      channelsRemote.refresh()
      overviewRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function testChannel(id: number) {
    try {
      await api.post(`/api/custom/alert/channels/${id}/test`)
      toast.success(t('console.alerts.channels.testSuccess'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  function severityVariant(severity: string) {
    if (severity === 'critical') return 'danger' as const
    if (severity === 'warning') return 'warning' as const
    return 'info' as const
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.alerts.title')}
        description={t('console.alerts.subtitle')}
        actions={
          <Button variant='outline' size='sm' onClick={refreshAll}>
            <RefreshCw className='size-3.5' />
            {t('common.refresh')}
          </Button>
        }
      />

      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-5'>
        <StatCard
          label={t('console.alerts.stats.active')}
          value={formatNumber(overviewRemote.data.active_total, locale)}
          icon={<BellRing className='size-4' />}
        />
        <StatCard label={t('console.alerts.stats.critical')} value={String(overviewRemote.data.critical)} />
        <StatCard label={t('console.alerts.stats.warning')} value={String(overviewRemote.data.warning)} />
        <StatCard label={t('console.alerts.stats.info')} value={String(overviewRemote.data.info)} />
        <StatCard label={t('console.alerts.stats.channels')} value={String(overviewRemote.data.channels)} />
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.alerts.settings.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.alerts.settings.description')}</p>
          </div>
          <Button size='sm' onClick={saveSettings} disabled={savingSettings}>
            <Save className='size-3.5' />
            {t('common.save')}
          </Button>
        </CardHeader>
        <CardContent className='grid gap-3 md:grid-cols-2 xl:grid-cols-4'>
          {alertSettings.map((entry) => {
            const isBool = entry.default === 'true' || entry.default === 'false'
            const label = t(`console.alerts.setting.${entry.key}`)
            return (
              <div key={entry.key} className='rounded-sm border border-line/70 p-3'>
                <div className='flex items-start justify-between gap-3'>
                  <div>
                    <Label className='mb-0.5'>
                      {label === `console.alerts.setting.${entry.key}` ? entry.key : label}
                    </Label>
                    <p className='text-[10px] leading-4 text-subtle'>{entry.description}</p>
                  </div>
                  {isBool ? (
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
                {!isBool ? (
                  <Input
                    className='mt-2 h-9'
                    type={entry.key === 'metrics.token' ? 'password' : 'number'}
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
            )
          })}
        </CardContent>
      </Card>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.alerts.rules.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.alerts.rules.description')}</p>
          </div>
          <Button size='sm' onClick={openCreateRule}>
            <Plus className='size-3.5' />
            {t('console.alerts.rules.add')}
          </Button>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.alerts.rules.name')}</TableHead>
                <TableHead>{t('console.alerts.rules.condition')}</TableHead>
                <TableHead>{t('console.alerts.rules.duration')}</TableHead>
                <TableHead>{t('console.alerts.rules.severity')}</TableHead>
                <TableHead>{t('console.alerts.rules.enabled')}</TableHead>
                <TableHead>{t('console.alerts.rules.silence')}</TableHead>
                <TableHead className='text-right'>{t('console.alerts.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rulesRemote.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className='py-8 text-center text-[11px] text-subtle'>
                    {t('console.alerts.rules.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                rulesRemote.data.items.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className='pl-5'>
                      <div className='font-medium text-[11.5px]'>{rule.name}</div>
                      <div className='text-[10px] text-subtle' title={rule.metric}>
                        {enumLabel('console.alerts.metric', rule.metric)}
                      </div>
                    </TableCell>
                    <TableCell className='text-[10.5px]'>
                      {enumLabel('console.alerts.operator', rule.operator)} {rule.threshold}
                    </TableCell>
                    <TableCell className='text-[11px]'>{rule.duration_seconds}s</TableCell>
                    <TableCell>
                      <Badge variant={severityVariant(rule.severity)}>
                        {enumLabel('console.alerts.severity', rule.severity)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={rule.enabled ? 'success' : 'default'}>
                        {rule.enabled ? t('common.enabled') : t('common.disabled')}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-[10.5px] text-subtle'>
                      {rule.silence_until > 0 ? formatDate(rule.silence_until * 1000, locale) : '-'}
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='inline-flex gap-1'>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10px]' onClick={() => silenceRule(rule, 60)}>
                          {t('console.alerts.rules.silence1h')}
                        </Button>
                        {rule.silence_until > 0 ? (
                          <Button size='sm' variant='ghost' className='h-7 px-2 text-[10px]' onClick={() => silenceRule(rule, 0)}>
                            {t('console.alerts.rules.unsilence')}
                          </Button>
                        ) : null}
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px]' onClick={() => openEditRule(rule)}>
                          {t('common.edit')}
                        </Button>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px] text-danger' onClick={() => setDeleteRule(rule)}>
                          <Trash2 className='size-3' />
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

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.alerts.events.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.alerts.events.description')}</p>
          </div>
          <Select value={eventFilter} onValueChange={(value) => setEventFilter(value as 'all' | 'firing' | 'resolved')}>
            <SelectTrigger className='h-8 w-[150px] text-[11px]'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>{t('console.alerts.events.all')}</SelectItem>
              <SelectItem value='firing'>{t('console.alerts.events.firing')}</SelectItem>
              <SelectItem value='resolved'>{t('console.alerts.events.resolved')}</SelectItem>
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.alerts.events.severity')}</TableHead>
                <TableHead>{t('console.alerts.events.rule')}</TableHead>
                <TableHead>{t('console.alerts.events.message')}</TableHead>
                <TableHead>{t('console.alerts.events.status')}</TableHead>
                <TableHead>{t('console.alerts.events.started')}</TableHead>
                <TableHead className='text-right'>{t('console.alerts.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {eventsRemote.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className='py-8 text-center text-[11px] text-subtle'>
                    {t('console.alerts.events.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                eventsRemote.data.items.map((event) => (
                  <TableRow key={event.id}>
                    <TableCell className='pl-5'>
                      <Badge variant={severityVariant(event.severity)}>
                        {enumLabel('console.alerts.severity', event.severity)}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-[11.5px]'>{event.rule_name}</TableCell>
                    <TableCell className='max-w-[360px] truncate text-[10.5px] text-muted' title={event.message}>
                      {event.message}
                    </TableCell>
                    <TableCell>
                      <Badge variant={event.status === 'firing' ? 'warning' : 'success'}>
                        {enumLabel('console.alerts.eventStatus', event.status)}
                      </Badge>
                      {event.acked_at > 0 ? (
                        <span className='ml-1 text-[9.5px] text-subtle'>{t('console.alerts.events.acked')}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className='text-[10.5px] text-subtle'>
                      {event.started_at ? formatDate(event.started_at * 1000, locale) : '-'}
                    </TableCell>
                    <TableCell className='text-right'>
                      {event.acked_at === 0 ? (
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px]' onClick={() => ackEvent(event)}>
                          {t('console.alerts.events.ack')}
                        </Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.alerts.channels.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.alerts.channels.description')}</p>
          </div>
          <Button size='sm' onClick={openCreateChannel}>
            <Plus className='size-3.5' />
            {t('console.alerts.channels.add')}
          </Button>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.alerts.channels.name')}</TableHead>
                <TableHead>{t('console.alerts.channels.type')}</TableHead>
                <TableHead>{t('console.alerts.channels.target')}</TableHead>
                <TableHead>{t('console.alerts.rules.enabled')}</TableHead>
                <TableHead className='text-right'>{t('console.alerts.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {channelsRemote.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className='py-8 text-center text-[11px] text-subtle'>
                    {t('console.alerts.channels.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                channelsRemote.data.items.map((channel) => (
                  <TableRow key={channel.id}>
                    <TableCell className='pl-5 text-[11.5px]'>{channel.name}</TableCell>
                    <TableCell className='text-[11px]'>
                      {enumLabel('console.alerts.channelType', channel.type)}
                    </TableCell>
                    <TableCell className='max-w-[320px] truncate font-mono text-[10px] text-subtle'>
                      {channel.email || channel.webhook_url || channel.bark_url || channel.gotify_url || '-'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={channel.enabled ? 'success' : 'default'}>
                        {channel.enabled ? t('common.enabled') : t('common.disabled')}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='inline-flex gap-1'>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px]' onClick={() => testChannel(channel.id)}>
                          {t('console.alerts.channels.test')}
                        </Button>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px]' onClick={() => openEditChannel(channel)}>
                          {t('common.edit')}
                        </Button>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px] text-danger' onClick={() => setDeleteChannel(channel)}>
                          <Trash2 className='size-3' />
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

      <Dialog open={ruleDialog} onOpenChange={setRuleDialog}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>
              {ruleDraft.id ? t('console.alerts.rules.edit') : t('console.alerts.rules.add')}
            </DialogTitle>
            <DialogDescription>{t('console.alerts.rules.dialogDescription')}</DialogDescription>
          </DialogHeader>
          <div className='grid gap-3 sm:grid-cols-2'>
            <div className='sm:col-span-2'>
              <Label>{t('console.alerts.rules.name')}</Label>
              <Input
                value={ruleDraft.name}
                onChange={(event) => setRuleDraft((current) => ({ ...current, name: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.alerts.rules.metric')}</Label>
              <Select
                value={ruleDraft.metric}
                onValueChange={(value) => setRuleDraft((current) => ({ ...current, metric: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {catalogRemote.data.metrics.map((metric) => (
                    <SelectItem key={metric.key} value={metric.key}>
                      {enumLabel('console.alerts.metric', metric.key)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className='mt-1 text-[10px] text-subtle'>
                {metricDescription(ruleDraft.metric)}
              </p>
            </div>
            <div>
              <Label>{t('console.alerts.rules.operator')}</Label>
              <Select
                value={ruleDraft.operator}
                onValueChange={(value) => setRuleDraft((current) => ({ ...current, operator: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {catalogRemote.data.operators.map((operator) => (
                    <SelectItem key={operator} value={operator}>
                      {enumLabel('console.alerts.operator', operator)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('console.alerts.rules.threshold')}</Label>
              <Input
                type='number'
                value={ruleDraft.threshold}
                onChange={(event) =>
                  setRuleDraft((current) => ({ ...current, threshold: Number(event.target.value) || 0 }))
                }
              />
            </div>
            <div>
              <Label>{t('console.alerts.rules.duration')}</Label>
              <Input
                type='number'
                value={ruleDraft.duration_seconds}
                onChange={(event) =>
                  setRuleDraft((current) => ({
                    ...current,
                    duration_seconds: Number(event.target.value) || 0,
                  }))
                }
              />
            </div>
            <div>
              <Label>{t('console.alerts.rules.severity')}</Label>
              <Select
                value={ruleDraft.severity}
                onValueChange={(value) => setRuleDraft((current) => ({ ...current, severity: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(catalogRemote.data.severities.length
                    ? catalogRemote.data.severities
                    : ['info', 'warning', 'critical']
                  ).map((severity) => (
                    <SelectItem key={severity} value={severity}>
                      {enumLabel('console.alerts.severity', severity)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='flex items-end'>
              <div className='flex w-full items-center justify-between rounded-sm border border-line/70 px-3 py-2'>
                <span className='text-[11px]'>{t('console.alerts.rules.enabled')}</span>
                <Switch
                  checked={ruleDraft.enabled}
                  onCheckedChange={(checked) => setRuleDraft((current) => ({ ...current, enabled: checked }))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setRuleDialog(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={saveRule} disabled={savingRule}>
              {savingRule ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={channelDialog} onOpenChange={setChannelDialog}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>
              {channelDraft.id ? t('console.alerts.channels.edit') : t('console.alerts.channels.add')}
            </DialogTitle>
            <DialogDescription>{t('console.alerts.channels.dialogDescription')}</DialogDescription>
          </DialogHeader>
          <div className='grid gap-3 sm:grid-cols-2'>
            <div>
              <Label>{t('console.alerts.channels.name')}</Label>
              <Input
                value={channelDraft.name}
                onChange={(event) => setChannelDraft((current) => ({ ...current, name: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.alerts.channels.type')}</Label>
              <Select
                value={channelDraft.type}
                onValueChange={(value) => setChannelDraft((current) => ({ ...current, type: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {channelTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {enumLabel('console.alerts.channelType', type)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {channelDraft.type === 'email' ? (
              <div className='sm:col-span-2'>
                <Label>{t('console.alerts.channels.email')}</Label>
                <Input
                  value={channelDraft.email}
                  onChange={(event) => setChannelDraft((current) => ({ ...current, email: event.target.value }))}
                />
              </div>
            ) : null}
            {channelDraft.type === 'webhook' ? (
              <>
                <div className='sm:col-span-2'>
                  <Label>{t('console.alerts.channels.webhookUrl')}</Label>
                  <Input
                    value={channelDraft.webhook_url}
                    placeholder='https://example.com/hook'
                    onChange={(event) => setChannelDraft((current) => ({ ...current, webhook_url: event.target.value }))}
                  />
                </div>
                <div className='sm:col-span-2'>
                  <Label>{t('console.alerts.channels.webhookSecret')}</Label>
                  <Input
                    type='password'
                    value={channelDraft.webhook_secret}
                    placeholder={channelDraft.id ? t('console.alerts.channels.keepSecret') : ''}
                    onChange={(event) => setChannelDraft((current) => ({ ...current, webhook_secret: event.target.value }))}
                  />
                </div>
              </>
            ) : null}
            {channelDraft.type === 'bark' ? (
              <div className='sm:col-span-2'>
                <Label>{t('console.alerts.channels.barkUrl')}</Label>
                <Input
                  value={channelDraft.bark_url}
                  placeholder='https://api.day.app/key'
                  onChange={(event) => setChannelDraft((current) => ({ ...current, bark_url: event.target.value }))}
                />
              </div>
            ) : null}
            {channelDraft.type === 'gotify' ? (
              <>
                <div className='sm:col-span-2'>
                  <Label>{t('console.alerts.channels.gotifyUrl')}</Label>
                  <Input
                    value={channelDraft.gotify_url}
                    placeholder='https://gotify.example.com'
                    onChange={(event) => setChannelDraft((current) => ({ ...current, gotify_url: event.target.value }))}
                  />
                </div>
                <div>
                  <Label>{t('console.alerts.channels.gotifyToken')}</Label>
                  <Input
                    type='password'
                    value={channelDraft.gotify_token}
                    placeholder={channelDraft.id ? t('console.alerts.channels.keepSecret') : ''}
                    onChange={(event) => setChannelDraft((current) => ({ ...current, gotify_token: event.target.value }))}
                  />
                </div>
                <div>
                  <Label>{t('console.alerts.channels.gotifyPriority')}</Label>
                  <Input
                    type='number'
                    value={channelDraft.gotify_priority}
                    onChange={(event) =>
                      setChannelDraft((current) => ({
                        ...current,
                        gotify_priority: Number(event.target.value) || 5,
                      }))
                    }
                  />
                </div>
              </>
            ) : null}
            <div className='flex items-end'>
              <div className='flex w-full items-center justify-between rounded-sm border border-line/70 px-3 py-2'>
                <span className='text-[11px]'>{t('console.alerts.rules.enabled')}</span>
                <Switch
                  checked={channelDraft.enabled}
                  onCheckedChange={(checked) => setChannelDraft((current) => ({ ...current, enabled: checked }))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setChannelDialog(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={saveChannel} disabled={savingChannel}>
              {savingChannel ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteRule)}
        onOpenChange={(open) => {
          if (!open) setDeleteRule(null)
        }}
        title={t('console.alerts.rules.deleteTitle')}
        description={t('console.alerts.rules.deleteDescription')}
        confirmLabel={t('console.alerts.rules.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onConfirm={removeRule}
      />
      <ConfirmDialog
        open={Boolean(deleteChannel)}
        onOpenChange={(open) => {
          if (!open) setDeleteChannel(null)
        }}
        title={t('console.alerts.channels.deleteTitle')}
        description={t('console.alerts.channels.deleteDescription')}
        confirmLabel={t('console.alerts.channels.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onConfirm={removeChannel}
      />
    </div>
  )
}
