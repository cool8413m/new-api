'use client'

import { Activity, CirclePlus, KeyRound, Loader2, MoreHorizontal, Play, Plus, Radio, RefreshCw, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, StatCard } from '@/components/console/page-header'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Badge, StatusDot } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { api, ApiError } from '@/lib/api'
import { useI18n } from '@/i18n/provider'
import { useRemote } from '@/lib/use-remote'
import { useAuthStore } from '@/stores/auth'
import { SearchableCombobox, SearchableMultiSelect } from '@/features/console/models/model-selectors'

import { ChannelModelsField } from './channel-models-field'
import { ChannelTypeSelect, channelTypeLabel } from './channel-types'
import { MultiKeyManager } from './multi-key-manager'

type Channel = {
  id: number
  name: string
  type: number
  base_url: string
  models: string
  model_mapping?: string
  group: string
  priority: number
  weight: number
  status: number
  balance?: number
  used_quota?: number
  auto_ban?: number
  channel_info?: {
    is_multi_key?: boolean
    multi_key_size?: number
    multi_key_mode?: string
    multi_key_status_list?: Record<string, number>
  }
}

type PageResponse = {
  items: Channel[]
  total: number
  page: number
  page_size: number
}

const sampleChannels: Channel[] = [
  { id: 1, name: 'OpenAI · primary', type: 1, base_url: 'https://api.openai.com', models: 'gpt-5.2, gpt-5.2-mini, o4', group: 'default', priority: 10, weight: 70, status: 1, balance: 4820.18 },
  { id: 2, name: 'Anthropic · primary', type: 14, base_url: 'https://api.anthropic.com', models: 'claude-opus-4.6, claude-sonnet-4.6', group: 'premium', priority: 10, weight: 60, status: 1, balance: 2210.4 },
  { id: 4, name: 'DeepSeek', type: 43, base_url: 'https://api.deepseek.com', models: 'deepseek-v4, deepseek-v4-lite', group: 'economy', priority: 6, weight: 80, status: 1, balance: 640.12 },
  { id: 5, name: 'xAI', type: 48, base_url: 'https://api.x.ai', models: 'grok-4.2, grok-4.2-mini', group: 'default', priority: 5, weight: 30, status: 2, balance: 120.0 },
]

const emptyPage: PageResponse = { items: [], total: 0, page: 1, page_size: 100 }

type ModelMappingPair = {
  from: string
  to: string
}

type FormState = {
  name: string
  type: string
  baseUrl: string
  key: string
  models: string
  modelMappings: ModelMappingPair[]
  group: string
  priority: string
  weight: string
  keyMode: 'single' | 'multi_to_single'
  multiKeyMode: 'polling' | 'random'
  keyEditMode: 'append' | 'overwrite'
  autoBan: boolean
}

const emptyForm: FormState = {
  name: '',
  type: '1',
  baseUrl: '',
  key: '',
  models: '',
  modelMappings: [],
  group: 'default',
  priority: '10',
  weight: '50',
  keyMode: 'single',
  multiKeyMode: 'polling',
  keyEditMode: 'append',
  autoBan: true,
}

function parseModelMapping(raw?: string): ModelMappingPair[] {
  const text = raw?.trim()
  if (!text) return []
  try {
    const parsed = JSON.parse(text) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return []
    return Object.entries(parsed as Record<string, unknown>)
      .filter((entry): entry is [string, string] => typeof entry[1] === 'string')
      .map(([from, to]) => ({ from, to }))
  } catch {
    return []
  }
}

function parseChannelGroups(value?: string) {
  const groups: string[] = []
  const seen = new Set<string>()
  for (const part of (value ?? '').split(',')) {
    const group = part.trim()
    if (!group || seen.has(group)) continue
    seen.add(group)
    groups.push(group)
  }
  return groups
}

function buildModelMapping(pairs: ModelMappingPair[]) {
  const mapping: Record<string, string> = {}
  for (const pair of pairs) {
    const from = pair.from.trim()
    const to = pair.to.trim()
    if (from && to) mapping[from] = to
  }
  return mapping
}

function mergeChannelModels(models: string, extra: string[]) {
  const seen = new Set<string>()
  const list: string[] = []
  for (const part of [...models.split(/[,\n]/), ...extra]) {
    const name = part.trim()
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    list.push(name)
  }
  return list.join(',')
}

export function ChannelsPage() {
  const { t } = useI18n()
  const token = useAuthStore((state) => state.accessToken)
  const demo = !token || token === 'demo'
  const remote = useRemote<PageResponse>('/api/channel/?p=1&page_size=100', emptyPage)
  const groupsRemote = useRemote<string[]>('/api/group/', [])
  const channels = useMemo(
    () => (demo ? sampleChannels : remote.data.items ?? []),
    [demo, remote.data.items]
  )
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Channel | null>(null)
  const [busy, setBusy] = useState(false)
  const [testing, setTesting] = useState<number | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Channel | null>(null)
  const [keyManagerTarget, setKeyManagerTarget] = useState<Channel | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [fetchedModels, setFetchedModels] = useState<string[]>([])
  const channelGroupOptions = useMemo(() => {
    const groups = new Set<string>(['default'])
    for (const group of groupsRemote.data ?? []) {
      if (group) groups.add(group)
    }
    for (const group of parseChannelGroups(form.group)) groups.add(group)
    return [...groups].sort((left, right) => left.localeCompare(right))
  }, [form.group, groupsRemote.data])

  function openCreate() {
    setEditing(null)
    setFetchedModels([])
    setForm({ ...emptyForm, modelMappings: [] })
    setOpen(true)
  }

  function openEdit(channel: Channel) {
    setEditing(channel)
    setFetchedModels([])
    setForm({
      name: channel.name,
      type: String(channel.type),
      baseUrl: channel.base_url ?? '',
      key: '',
      models: channel.models ?? '',
      modelMappings: parseModelMapping(channel.model_mapping),
      group: channel.group ?? 'default',
      priority: String(channel.priority ?? 10),
      weight: String(channel.weight ?? 50),
      keyMode: channel.channel_info?.is_multi_key ? 'multi_to_single' : 'single',
      multiKeyMode: channel.channel_info?.multi_key_mode === 'random' ? 'random' : 'polling',
      keyEditMode: 'append',
      autoBan: channel.auto_ban !== 0,
    })
    setOpen(true)
  }

  function addModelMapping() {
    setForm((current) => ({
      ...current,
      modelMappings: [...current.modelMappings, { from: '', to: '' }],
    }))
  }

  function updateModelMapping(index: number, patch: Partial<ModelMappingPair>) {
    setForm((current) => ({
      ...current,
      modelMappings: current.modelMappings.map((pair, pairIndex) =>
        pairIndex === index ? { ...pair, ...patch } : pair
      ),
    }))
  }

  function removeModelMapping(index: number) {
    setForm((current) => ({
      ...current,
      modelMappings: current.modelMappings.filter((_, pairIndex) => pairIndex !== index),
    }))
  }

  async function saveChannel(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const keyText = form.key.trim()
    const isMultiKey = form.keyMode === 'multi_to_single'
    const wasMultiKey = editing?.channel_info?.is_multi_key === true
    const needsKey = !editing || (!wasMultiKey && isMultiKey) || (wasMultiKey && !isMultiKey)
    if (needsKey && !keyText) {
      toast.error(
        isMultiKey
          ? t('console.channels.multiKeys.required')
          : t('console.channels.keyRequired')
      )
      return
    }
    if (
      form.modelMappings.some(
        (pair) =>
          (pair.from.trim() !== '' || pair.to.trim() !== '') &&
          (pair.from.trim() === '' || pair.to.trim() === '')
      )
    ) {
      toast.error(t('console.channels.modelMappingIncomplete'))
      return
    }
    setBusy(true)
    try {
      const mapping = buildModelMapping(form.modelMappings)
      const mappingKeys = Object.keys(mapping)
      const payload: Record<string, unknown> = {
        name: form.name,
        type: Number(form.type),
        base_url: form.baseUrl,
        models: mergeChannelModels(form.models, mappingKeys),
        model_mapping: mappingKeys.length > 0 ? JSON.stringify(mapping) : '',
        group: form.group,
        priority: Number(form.priority) || 10,
        weight: Number(form.weight) || 50,
        auto_ban: form.autoBan ? 1 : 0,
      }
      if (keyText) payload.key = keyText
      if (editing) {
        payload.channel_info = { is_multi_key: isMultiKey }
        if (isMultiKey) {
          payload.multi_key_mode = form.multiKeyMode
          if (keyText) payload.key_mode = form.keyEditMode
        }
        await api.put('/api/channel/', { ...payload, id: editing.id })
      } else if (isMultiKey) {
        await api.post('/api/channel/', {
          mode: 'multi_to_single',
          multi_key_mode: form.multiKeyMode,
          channel: { ...payload, status: 1 },
        })
      } else {
        await api.post('/api/channel/', {
          mode: 'single',
          channel: { ...payload, status: 1 },
        })
      }
      toast.success(t('common.success'))
      setOpen(false)
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function testChannel(channel: Channel) {
    setTesting(channel.id)
    try {
      await api.get(`/api/channel/test/${channel.id}`)
      toast.success(t('console.channels.testSuccess'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('console.channels.testFailed'))
    } finally {
      setTesting(null)
    }
  }

  async function toggleStatus(channel: Channel) {
    try {
      await api.post(`/api/channel/${channel.id}/status`, {
        status: channel.status === 1 ? 2 : 1,
      })
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function refreshBalance(channel: Channel) {
    try {
      await api.get(`/api/channel/update_balance/${channel.id}`)
      toast.success(t('common.success'))
      remote.refresh()
    } catch (caught) {
      const payload =
        caught instanceof ApiError
          ? (caught.payload as { message_key?: string; message_params?: Record<string, unknown> } | undefined)
          : undefined
      if (payload?.message_key?.includes('does not support balance queries')) {
        const status = payload.message_params?.status
        toast.error(`${t('console.channels.balanceUnsupported')}${status ? ` (HTTP ${status})` : ''}`)
        return
      }
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function remove(channel: Channel) {
    try {
      await api.delete(`/api/channel/${channel.id}`)
      toast.success(t('common.success'))
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.channels.title')}
        description={t('console.channels.subtitle')}
        actions={
          <>
            <Button variant='outline' size='sm' onClick={() => remote.refresh()} disabled={remote.loading}>
              <RefreshCw className={remote.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              {t('common.refresh')}
            </Button>
            <Button size='sm' onClick={openCreate}>
              <CirclePlus className='size-3.5' />
              {t('console.channels.add')}
            </Button>
          </>
        }
      />

      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard label={t('console.channels.title')} value={String(channels.length)} icon={<Radio className='size-4' />} />
        <StatCard
          label={t('common.active')}
          value={String(channels.filter((item) => item.status === 1).length)}
          icon={<Activity className='size-4' />}
        />
        <StatCard
          label={t('console.channels.priority')}
          value={String(channels.reduce((max, item) => Math.max(max, item.priority ?? 0), 0))}
          icon={<RefreshCw className='size-4' />}
        />
        <StatCard
          label={t('console.channels.weight')}
          value={String(channels.reduce((max, item) => Math.max(max, item.weight ?? 0), 0))}
          icon={<CirclePlus className='size-4' />}
        />
      </div>

      <div className='mt-4 overflow-hidden rounded-md border border-line bg-surface'>
        <Table>
          <TableHeader>
            <TableRow className='hover:bg-transparent'>
              <TableHead className='pl-4'>{t('common.name')}</TableHead>
              <TableHead>{t('console.channels.type')}</TableHead>
              <TableHead className='hidden lg:table-cell'>{t('console.channels.models')}</TableHead>
              <TableHead className='hidden text-right md:table-cell'>{t('console.channels.priority')}</TableHead>
              <TableHead className='hidden text-right md:table-cell'>{t('console.channels.weight')}</TableHead>
              <TableHead className='text-right'>{t('common.status')}</TableHead>
              <TableHead className='w-10' />
            </TableRow>
          </TableHeader>
          <TableBody>
            {channels.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className='py-12 text-center text-[11px] text-subtle'>
                  {remote.loading ? t('common.loading') : t('console.channels.empty')}
                </TableCell>
              </TableRow>
            ) : (
              channels.map((channel) => (
                <TableRow key={channel.id}>
                  <TableCell className='pl-4'>
                    <div className='flex items-center gap-2.5'>
                      <span className='grid size-7 place-items-center rounded-[6px] bg-canvas font-mono text-[9px] text-muted'>
                        {channel.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div>
                        <p className='text-[12.5px] font-medium'>{channel.name}</p>
                        <p className='font-mono text-[9px] text-subtle'>{channel.base_url}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className='flex flex-wrap gap-1'>
                      <Badge variant='outline'>
                        {channelTypeLabel(t, channel.type)} ({channel.type})
                      </Badge>
                      {channel.channel_info?.is_multi_key ? (
                        <Badge variant='accent'>
                          {t('console.channels.multiKeySize')}{' '}
                          {channel.channel_info.multi_key_size ?? ''}
                        </Badge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className='hidden max-w-[260px] truncate text-[10px] text-muted lg:table-cell'>
                    {channel.models}
                  </TableCell>
                  <TableCell className='hidden text-right font-mono text-[10px] tnum md:table-cell'>{channel.priority}</TableCell>
                  <TableCell className='hidden text-right font-mono text-[10px] tnum md:table-cell'>{channel.weight}</TableCell>
                  <TableCell className='text-right'>
                    <span className='inline-flex items-center gap-1.5 text-[10px] text-muted'>
                      <StatusDot tone={channel.status === 1 ? 'success' : 'muted'} />
                      {channel.status === 1 ? t('common.enabled') : t('common.disabled')}
                    </span>
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button type='button' aria-label='Channel actions' className='inline-flex size-7 items-center justify-center rounded-[4px] text-subtle hover:bg-ink/5 hover:text-ink'>
                          <MoreHorizontal className='size-4' />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align='end'>
                        <DropdownMenuItem onSelect={() => testChannel(channel)}>
                          {testing === channel.id ? <Loader2 className='animate-spin' /> : <Play />}
                          {t('console.channels.test')}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => openEdit(channel)}>{t('common.edit')}</DropdownMenuItem>
                        {channel.channel_info?.is_multi_key ? (
                          <DropdownMenuItem onSelect={() => setKeyManagerTarget(channel)}>
                            <KeyRound />
                            {t('console.channels.manageKeys')}
                          </DropdownMenuItem>
                        ) : null}
                        <DropdownMenuItem onSelect={() => refreshBalance(channel)}>
                          <RefreshCw />
                          {t('console.channels.refreshBalance')}
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => toggleStatus(channel)}>
                          {channel.status === 1 ? t('common.disabled') : t('common.enabled')}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className='text-danger' onSelect={() => setDeleteTarget(channel)}>
                          <Trash2 />
                          {t('common.delete')}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <div className='flex items-center justify-between border-t border-line bg-canvas/40 px-4 py-2 text-[10px] text-subtle'>
          <span>{channels.length} channels</span>
          <span>{remote.loading ? t('common.loading') : t('console.channels.live')}</span>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>{editing ? t('console.channels.edit') : t('console.channels.add')}</DialogTitle>
            <DialogDescription>{t('console.channels.formHint')}</DialogDescription>
          </DialogHeader>
          <form onSubmit={saveChannel} className='max-h-[68vh] space-y-3 overflow-y-auto pr-1'>
            <div>
              <Label htmlFor='channel-name'>{t('common.name')}</Label>
              <Input id='channel-name' value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
            </div>
            <div className='grid gap-3 sm:grid-cols-3'>
              <div>
                <Label htmlFor='channel-type'>{t('console.channels.type')}</Label>
                <ChannelTypeSelect
                  id='channel-type'
                  value={form.type}
                  onValueChange={(value) => setForm({ ...form, type: value })}
                />
              </div>
              <div>
                <Label htmlFor='channel-priority'>{t('console.channels.priority')}</Label>
                <Input id='channel-priority' type='number' value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })} />
              </div>
              <div>
                <Label htmlFor='channel-weight'>{t('console.channels.weight')}</Label>
                <Input id='channel-weight' type='number' value={form.weight} onChange={(event) => setForm({ ...form, weight: event.target.value })} />
              </div>
            </div>
            <div>
              <Label htmlFor='channel-group'>{t('common.group')}</Label>
              <SearchableMultiSelect
                id='channel-group'
                values={parseChannelGroups(form.group)}
                options={channelGroupOptions}
                onChange={(values) => setForm({ ...form, group: values.join(',') })}
                placeholder={t('common.searchGroup')}
                emptyText={t('common.noGroupOptions')}
                allowCustom={false}
              />
              <p className='mt-1 text-[10px] leading-4 text-subtle'>
                {t('console.channels.groupHint')}
              </p>
            </div>
            <div>
              <Label htmlFor='channel-url'>{t('console.channels.baseUrl')}</Label>
              <Input id='channel-url' value={form.baseUrl} onChange={(event) => setForm({ ...form, baseUrl: event.target.value })} placeholder='https://api.provider.com' required />
            </div>
            <div>
              <Label htmlFor='channel-key-mode'>{t('console.channels.keyMode')}</Label>
              <Select
                value={form.keyMode}
                onValueChange={(value) =>
                  setForm({ ...form, keyMode: value as FormState['keyMode'] })
                }
              >
                <SelectTrigger id='channel-key-mode'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='single'>{t('console.channels.keyMode.single')}</SelectItem>
                  <SelectItem value='multi_to_single'>{t('console.channels.keyMode.multi')}</SelectItem>
                </SelectContent>
              </Select>
              <p className='mt-1 text-[10.5px] leading-5 text-muted'>
                {t('console.channels.keyModeHint')}
              </p>
            </div>
            {form.keyMode === 'multi_to_single' ? (
              <>
                <div className='grid gap-3 sm:grid-cols-2'>
                  <div>
                    <Label htmlFor='channel-multi-key-mode'>{t('console.channels.multiKeyType')}</Label>
                    <Select
                      value={form.multiKeyMode}
                      onValueChange={(value) =>
                        setForm({ ...form, multiKeyMode: value as FormState['multiKeyMode'] })
                      }
                    >
                      <SelectTrigger id='channel-multi-key-mode'>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value='polling'>{t('console.channels.multiKeyPolling')}</SelectItem>
                        <SelectItem value='random'>{t('console.channels.multiKeyRandom')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {editing ? (
                    <div>
                      <Label htmlFor='channel-key-edit-mode'>{t('console.channels.multiKeyEditMode')}</Label>
                      <Select
                        value={form.keyEditMode}
                        onValueChange={(value) =>
                          setForm({ ...form, keyEditMode: value as FormState['keyEditMode'] })
                        }
                      >
                        <SelectTrigger id='channel-key-edit-mode'>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value='append'>{t('console.channels.keyModeAppend')}</SelectItem>
                          <SelectItem value='overwrite'>{t('console.channels.keyModeOverwrite')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  ) : null}
                </div>
                <div>
                  <Label htmlFor='channel-keys'>{t('console.channels.keys')}</Label>
                  <Textarea
                    id='channel-keys'
                    value={form.key}
                    onChange={(event) => setForm({ ...form, key: event.target.value })}
                    placeholder={
                      editing && form.keyEditMode === 'append'
                        ? t('console.channels.appendKeysPlaceholder')
                        : 'sk-...\nsk-...\nsk-...'
                    }
                    className='min-h-28 font-mono text-[11px]'
                    required={!editing || !editing.channel_info?.is_multi_key}
                  />
                  <p className='mt-1 text-[10.5px] leading-5 text-muted'>
                    {editing && form.keyEditMode === 'append'
                      ? t('console.channels.appendKeysHint')
                      : t('console.channels.keysHint')}
                  </p>
                </div>
              </>
            ) : (
              <div>
                <Label htmlFor='channel-key'>{t('console.channels.key')}</Label>
                <Input
                  id='channel-key'
                  type='password'
                  value={form.key}
                  onChange={(event) => setForm({ ...form, key: event.target.value })}
                  placeholder={editing ? t('console.channels.keepKey') : 'sk-...'}
                  required={!editing || (editing.channel_info?.is_multi_key === true && form.keyMode === 'single')}
                />
              </div>
            )}
            <label className='flex items-start justify-between gap-4 rounded-sm border border-line bg-canvas/30 px-3 py-2.5'>
              <span>
                <span className='block text-[12px] font-medium'>{t('console.channels.autoBan')}</span>
                <span className='mt-0.5 block text-[10.5px] leading-5 text-muted'>
                  {t('console.channels.autoBanHint')}
                </span>
              </span>
              <Switch
                checked={form.autoBan}
                onCheckedChange={(checked) => setForm({ ...form, autoBan: checked })}
                aria-label={t('console.channels.autoBan')}
              />
            </label>
            <ChannelModelsField
              id='channel-models'
              value={form.models}
              onChange={(value) => setForm({ ...form, models: value })}
              type={form.type}
              baseUrl={form.baseUrl}
              keyText={form.key}
              channelId={editing?.id}
              savedType={editing?.type}
              savedBaseUrl={editing?.base_url}
              onOptionsChange={setFetchedModels}
            />
            <div className='rounded-sm border border-line bg-canvas/30 p-3'>
              <div className='flex items-start justify-between gap-3'>
                <div>
                  <p className='text-[12px] font-medium'>{t('console.channels.modelMapping')}</p>
                  <p className='mt-0.5 text-[10px] leading-4 text-muted'>
                    {t('console.channels.modelMappingHint')}
                  </p>
                </div>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  className='h-7 shrink-0 px-2 text-[10px]'
                  onClick={addModelMapping}
                >
                  <Plus className='size-3' />
                  {t('console.channels.addModelMapping')}
                </Button>
              </div>
              {form.modelMappings.length === 0 ? (
                <p className='mt-2 text-[10px] leading-4 text-subtle'>
                  {t('console.channels.modelMappingEmpty')}
                </p>
              ) : (
                <div className='mt-3 space-y-2'>
                  <div className='hidden grid-cols-[1fr_16px_1fr_32px] items-center gap-2 text-[10px] text-subtle sm:grid'>
                    <span>{t('console.channels.modelMappingExternal')}</span>
                    <span />
                    <span>{t('console.channels.modelMappingUpstream')}</span>
                    <span />
                  </div>
                  {form.modelMappings.map((mapping, index) => (
                    <div
                      key={index}
                      className='grid gap-2 sm:grid-cols-[1fr_16px_1fr_32px] sm:items-center'
                    >
                      <Input
                        id={`channel-model-mapping-from-${index}`}
                        value={mapping.from}
                        onChange={(event) =>
                          updateModelMapping(index, { from: event.target.value })
                        }
                        placeholder={t('console.channels.modelMappingExternal')}
                      />
                      <span className='hidden text-center text-subtle sm:block'>→</span>
                      <SearchableCombobox
                        id={`channel-model-mapping-to-${index}`}
                        value={mapping.to}
                        options={fetchedModels}
                        onChange={(value) => updateModelMapping(index, { to: value })}
                        placeholder={t('console.channels.modelMappingUpstream')}
                        emptyText={t('console.models.noModelOptions')}
                      />
                      <Button
                        type='button'
                        variant='ghost'
                        size='sm'
                        className='size-8 justify-self-end p-0 text-danger'
                        aria-label={t('common.delete')}
                        onClick={() => removeModelMapping(index)}
                      >
                        <Trash2 className='size-3.5' />
                      </Button>
                    </div>
                  ))}
                  <p className='text-[10px] leading-4 text-subtle'>
                    {t('console.channels.modelMappingNote')}
                  </p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button type='button' variant='outline' size='sm' onClick={() => setOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type='submit' size='sm' disabled={busy}>
                {busy ? <Loader2 className='size-3.5 animate-spin' /> : null}
                {t('common.save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <MultiKeyManager
        channel={keyManagerTarget}
        open={Boolean(keyManagerTarget)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setKeyManagerTarget(null)
        }}
        onChanged={remote.refresh}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('common.delete')}
        description={t('console.channels.deleteConfirm')}
        danger
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          if (deleteTarget) remove(deleteTarget)
        }}
      />
    </div>
  )
}
