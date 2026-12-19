'use client'

import { ListOrdered, Plus, RefreshCw, Save, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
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
import { formatDate, formatNumber } from '@/lib/utils'
import { ChannelTypeSelect } from '@/features/console/channels/channel-types'

type SettingEntry = {
  key: string
  value: string
  default: string
  description: string
}

type QueueOverview = {
  active: boolean
  shards: number
  batch_size: number
  poll_seconds: number
  default_prio: number
  aging_seconds: number
  unfinished_tasks?: number
  oldest_task_age_sec?: number
  leases?: Lease[]
  rules?: PriorityRule[]
}

type Lease = {
  shard_id: number
  owner: string
  locked_until: number
  updated_at: number
}

type PriorityRule = {
  id: number
  name: string
  match_type: string
  match_value: string
  priority: number
  enabled: boolean
}

type QueueTask = {
  task_id: string
  platform: string
  channel_id: number
  model_name: string
  status: string
  age_seconds: number
  priority: number
  last_polled_at: number
  poll_count: number
  manual_priority: number | null
}

const queueSettingKeys = new Set([
  'queue.custom_runner_enabled',
  'queue.shards',
  'queue.batch_size',
  'queue.poll_interval_seconds',
  'queue.lease_seconds',
  'queue.default_priority',
  'queue.aging_interval_seconds',
])

const emptyRule: PriorityRule = {
  id: 0,
  name: '',
  match_type: 'default',
  match_value: '',
  priority: 100,
  enabled: true,
}

const matchTypes = ['default', 'platform', 'channel_id', 'channel_type', 'model', 'group']

function formatDuration(seconds: number) {
  if (seconds <= 0) return '0s'
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`
}

export function QueuePage(props: { locale: Locale }) {
  const { t } = useI18n()
  const locale = toBcp47(props.locale)
  const settingsRemote = useRemote<{ entries: SettingEntry[] }>('/api/custom/settings', { entries: [] })
  const overviewRemote = useRemote<QueueOverview>('/api/custom/queue/overview', {
    active: false,
    shards: 0,
    batch_size: 0,
    poll_seconds: 0,
    default_prio: 100,
    aging_seconds: 300,
    leases: [],
    rules: [],
  })
  const rulesRemote = useRemote<{ items: PriorityRule[] }>('/api/custom/queue/priority-rules', {
    items: [],
  })
  const tasksRemote = useRemote<{ items: QueueTask[]; total: number }>(
    '/api/custom/queue/tasks?limit=50',
    { items: [], total: 0 }
  )

  const [settingsDraft, setSettingsDraft] = useState<Record<string, string>>({})
  const [savingSettings, setSavingSettings] = useState(false)
  const [ruleDialog, setRuleDialog] = useState(false)
  const [ruleDraft, setRuleDraft] = useState<PriorityRule>(emptyRule)
  const [savingRule, setSavingRule] = useState(false)
  const [deleteRule, setDeleteRule] = useState<PriorityRule | null>(null)
  const [priorityDrafts, setPriorityDrafts] = useState<Record<string, string>>({})
  const [savingTask, setSavingTask] = useState<string | null>(null)
  const [now, setNow] = useState(0)

  useEffect(() => {
    const update = () => setNow(Math.floor(Date.now() / 1000))
    const initial = setTimeout(update, 0)
    const timer = setInterval(update, 30_000)
    return () => {
      clearTimeout(initial)
      clearInterval(timer)
    }
  }, [])

  const queueSettings = useMemo(
    () => settingsRemote.data.entries.filter((entry) => queueSettingKeys.has(entry.key)),
    [settingsRemote.data.entries]
  )

  function enumLabel(prefix: string, value: string) {
    const key = `${prefix}.${value}`
    const label = t(key)
    return label === key ? value : label
  }

  function settingValue(entry: SettingEntry) {
    return settingsDraft[entry.key] ?? entry.value
  }

  function refreshAll() {
    overviewRemote.refresh()
    rulesRemote.refresh()
    tasksRemote.refresh()
    settingsRemote.refresh()
  }

  async function saveSettings() {
    setSavingSettings(true)
    try {
      const values = Object.fromEntries(queueSettings.map((entry) => [entry.key, settingValue(entry)]))
      await api.put('/api/custom/settings', { values })
      settingsRemote.refresh()
      overviewRemote.refresh()
      toast.success(t('console.queue.settings.saved'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingSettings(false)
    }
  }

  function openCreateRule() {
    setRuleDraft({ ...emptyRule })
    setRuleDialog(true)
  }

  function openEditRule(rule: PriorityRule) {
    setRuleDraft({ ...rule })
    setRuleDialog(true)
  }

  async function saveRule() {
    setSavingRule(true)
    try {
      await api.post('/api/custom/queue/priority-rules', ruleDraft)
      setRuleDialog(false)
      rulesRemote.refresh()
      overviewRemote.refresh()
      tasksRemote.refresh()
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
      await api.delete(`/api/custom/queue/priority-rules/${deleteRule.id}`)
      setDeleteRule(null)
      rulesRemote.refresh()
      overviewRemote.refresh()
      tasksRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function applyTaskPriority(taskID: string, clear: boolean) {
    setSavingTask(taskID)
    try {
      const raw = priorityDrafts[taskID]
      const priority = Number(raw)
      if (!clear && (!raw || !Number.isFinite(priority) || priority < 0)) {
        toast.error(t('console.queue.tasks.invalidPriority'))
        return
      }
      await api.post(`/api/custom/queue/tasks/${encodeURIComponent(taskID)}/priority`, {
        priority: clear ? null : priority,
        clear,
      })
      setPriorityDrafts((current) => {
        const next = { ...current }
        delete next[taskID]
        return next
      })
      tasksRemote.refresh()
      overviewRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingTask(null)
    }
  }

  const activeLeases = useMemo(() => {
    const shards = overviewRemote.data.shards
    return (overviewRemote.data.leases ?? []).filter(
      (lease) =>
        lease.shard_id >= 0 && lease.shard_id < shards && lease.locked_until > now
    )
  }, [now, overviewRemote.data.leases, overviewRemote.data.shards])

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.queue.title')}
        description={t('console.queue.subtitle')}
        actions={
          <Button variant='outline' size='sm' onClick={refreshAll}>
            <RefreshCw className='size-3.5' />
            {t('common.refresh')}
          </Button>
        }
      />

      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          label={t('console.queue.stats.unfinished')}
          value={formatNumber(overviewRemote.data.unfinished_tasks ?? 0, locale)}
          icon={<ListOrdered className='size-4' />}
        />
        <StatCard
          label={t('console.queue.stats.oldest')}
          value={formatDuration(overviewRemote.data.oldest_task_age_sec ?? 0)}
        />
        <StatCard
          label={t('console.queue.stats.shards')}
          value={`${activeLeases.length}/${overviewRemote.data.shards}`}
          hint={overviewRemote.data.active ? t('console.queue.stats.runnerActive') : t('console.queue.stats.runnerInactive')}
        />
        <StatCard
          label={t('console.queue.stats.priorityRules')}
          value={String(rulesRemote.data.items.length)}
          hint={t('console.queue.stats.agingHint', {
            seconds: overviewRemote.data.aging_seconds,
          })}
        />
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.queue.settings.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.queue.settings.description')}</p>
          </div>
          <Button size='sm' onClick={saveSettings} disabled={savingSettings}>
            <Save className='size-3.5' />
            {t('common.save')}
          </Button>
        </CardHeader>
        <CardContent className='grid gap-3 md:grid-cols-2 xl:grid-cols-4'>
          {queueSettings.map((entry) => {
            const isBool = entry.default === 'true' || entry.default === 'false'
            const label = t(`console.queue.setting.${entry.key}`)
            return (
              <div key={entry.key} className='rounded-sm border border-line/70 p-3'>
                <div className='flex items-start justify-between gap-3'>
                  <div>
                    <Label className='mb-0.5'>
                      {label === `console.queue.setting.${entry.key}` ? entry.key : label}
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
            )
          })}
        </CardContent>
      </Card>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.queue.rules.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.queue.rules.description')}</p>
          </div>
          <Button size='sm' onClick={openCreateRule}>
            <Plus className='size-3.5' />
            {t('console.queue.rules.add')}
          </Button>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.queue.rules.name')}</TableHead>
                <TableHead>{t('console.queue.rules.matchType')}</TableHead>
                <TableHead>{t('console.queue.rules.matchValue')}</TableHead>
                <TableHead>{t('console.queue.rules.priority')}</TableHead>
                <TableHead>{t('console.queue.rules.enabled')}</TableHead>
                <TableHead className='text-right'>{t('console.queue.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rulesRemote.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className='py-8 text-center text-[11px] text-subtle'>
                    {t('console.queue.rules.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                rulesRemote.data.items.map((rule) => (
                  <TableRow key={rule.id}>
                    <TableCell className='pl-5 text-[11.5px]'>{rule.name || `#${rule.id}`}</TableCell>
                    <TableCell className='text-[11px]'>{t(`console.queue.match.${rule.match_type}`)}</TableCell>
                    <TableCell className='font-mono text-[11px]'>{rule.match_value || '-'}</TableCell>
                    <TableCell className='font-mono text-[11px]'>{rule.priority}</TableCell>
                    <TableCell>
                      <Badge variant={rule.enabled ? 'success' : 'default'}>
                        {rule.enabled ? t('common.enabled') : t('common.disabled')}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='inline-flex gap-1'>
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
            <CardTitle>{t('console.queue.tasks.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.queue.tasks.description')}</p>
          </div>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.queue.tasks.task')}</TableHead>
                <TableHead>{t('console.queue.tasks.platform')}</TableHead>
                <TableHead>{t('console.queue.tasks.status')}</TableHead>
                <TableHead>{t('console.queue.tasks.age')}</TableHead>
                <TableHead>{t('console.queue.tasks.priority')}</TableHead>
                <TableHead>{t('console.queue.tasks.polled')}</TableHead>
                <TableHead className='text-right'>{t('console.queue.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tasksRemote.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className='py-8 text-center text-[11px] text-subtle'>
                    {t('console.queue.tasks.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                tasksRemote.data.items.map((task) => (
                  <TableRow key={task.task_id}>
                    <TableCell className='pl-5'>
                      <div className='font-mono text-[10.5px]'>{task.task_id}</div>
                      <div className='text-[10px] text-subtle'>
                        {task.model_name || '-'} · #{task.channel_id}
                      </div>
                    </TableCell>
                    <TableCell className='text-[11px]'>{task.platform}</TableCell>
                    <TableCell className='text-[11px]'>
                      {enumLabel('console.queue.taskStatus', task.status)}
                    </TableCell>
                    <TableCell className='text-[11px]'>{formatDuration(task.age_seconds)}</TableCell>
                    <TableCell className='font-mono text-[11px]'>
                      {task.priority}
                      {task.manual_priority !== null ? (
                        <Badge variant='accent' className='ml-1.5 px-1.5 text-[8px]'>
                          {t('console.queue.tasks.manual')}
                        </Badge>
                      ) : null}
                    </TableCell>
                    <TableCell className='text-[10.5px] text-subtle'>
                      {task.last_polled_at ? formatDate(task.last_polled_at * 1000, locale) : '-'} · {task.poll_count}
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='inline-flex items-center justify-end gap-1'>
                        <Input
                          className='h-7 w-20 text-[11px]'
                          type='number'
                          placeholder={String(task.priority)}
                          value={priorityDrafts[task.task_id] ?? ''}
                          onChange={(event) =>
                            setPriorityDrafts((current) => ({
                              ...current,
                              [task.task_id]: event.target.value,
                            }))
                          }
                        />
                        <Button
                          size='sm'
                          variant='outline'
                          className='h-7 px-2 text-[10px]'
                          disabled={savingTask === task.task_id}
                          onClick={() => applyTaskPriority(task.task_id, false)}
                        >
                          {t('console.queue.tasks.apply')}
                        </Button>
                        <Button
                          size='sm'
                          variant='ghost'
                          className='h-7 px-2 text-[10px]'
                          disabled={task.manual_priority === null || savingTask === task.task_id}
                          onClick={() => applyTaskPriority(task.task_id, true)}
                        >
                          {t('console.queue.tasks.clear')}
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
            <CardTitle>{t('console.queue.leases.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.queue.leases.description')}</p>
          </div>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.queue.leases.shard')}</TableHead>
                <TableHead>{t('console.queue.leases.owner')}</TableHead>
                <TableHead className='text-right'>{t('console.queue.leases.lockedUntil')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeLeases.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={3} className='py-8 text-center text-[11px] text-subtle'>
                    {t('console.queue.leases.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                activeLeases.map((lease) => (
                  <TableRow key={lease.shard_id}>
                    <TableCell className='pl-5 font-mono text-[11px]'>#{lease.shard_id}</TableCell>
                    <TableCell className='font-mono text-[10.5px]'>{lease.owner || '-'}</TableCell>
                    <TableCell className='text-right text-[10.5px] text-subtle'>
                      {lease.locked_until ? formatDate(lease.locked_until * 1000, locale) : '-'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={ruleDialog} onOpenChange={setRuleDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {ruleDraft.id ? t('console.queue.rules.edit') : t('console.queue.rules.add')}
            </DialogTitle>
            <DialogDescription>{t('console.queue.rules.dialogDescription')}</DialogDescription>
          </DialogHeader>
          <div className='grid gap-3 sm:grid-cols-2'>
            <div className='sm:col-span-2'>
              <Label>{t('console.queue.rules.name')}</Label>
              <Input
                value={ruleDraft.name}
                onChange={(event) => setRuleDraft((current) => ({ ...current, name: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.queue.rules.matchType')}</Label>
              <Select
                value={ruleDraft.match_type}
                onValueChange={(value) =>
                  setRuleDraft((current) => ({
                    ...current,
                    match_type: value,
                    match_value: value === current.match_type ? current.match_value : '',
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {matchTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(`console.queue.match.${type}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('console.queue.rules.matchValue')}</Label>
              {ruleDraft.match_type === 'channel_type' ? (
                <ChannelTypeSelect
                  value={ruleDraft.match_value}
                  onValueChange={(value) =>
                    setRuleDraft((current) => ({ ...current, match_value: value }))
                  }
                />
              ) : (
                <Textarea
                  className='min-h-10'
                  disabled={ruleDraft.match_type === 'default'}
                  value={ruleDraft.match_value}
                  onChange={(event) => setRuleDraft((current) => ({ ...current, match_value: event.target.value }))}
                />
              )}
            </div>
            <div>
              <Label>{t('console.queue.rules.priority')}</Label>
              <Input
                type='number'
                value={ruleDraft.priority}
                onChange={(event) =>
                  setRuleDraft((current) => ({ ...current, priority: Number(event.target.value) || 0 }))
                }
              />
            </div>
            <div className='flex items-end'>
              <div className='flex w-full items-center justify-between rounded-sm border border-line/70 px-3 py-2'>
                <span className='text-[11px]'>{t('console.queue.rules.enabled')}</span>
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

      <ConfirmDialog
        open={Boolean(deleteRule)}
        onOpenChange={(open) => {
          if (!open) setDeleteRule(null)
        }}
        title={t('console.queue.rules.deleteTitle')}
        description={t('console.queue.rules.deleteDescription')}
        confirmLabel={t('console.queue.rules.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onConfirm={removeRule}
      />
    </div>
  )
}
