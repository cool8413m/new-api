'use client'

import {
  Copy,
  KeyRound,
  Loader2,
  MoreHorizontal,
  Plus,
  Search,
  ShieldOff,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, EmptyPanel } from '@/components/console/page-header'
import { StatusDot } from '@/components/ui/badge'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input, Label } from '@/components/ui/input'
import { Switch as SwitchControl } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { SearchableCombobox, type SearchableComboboxOption } from '@/features/console/models/model-selectors'
import { api } from '@/lib/api'
import { useI18n } from '@/i18n/provider'
import { useRemote } from '@/lib/use-remote'
import { useAuthStore } from '@/stores/auth'
import { formatDate, formatNumber } from '@/lib/utils'

type KeyRecord = {
  id: number
  name: string
  key: string
  status: number
  remain_quota: number
  used_quota: number
  unlimited_quota: boolean
  expired_time: number
  created_time: number
  accessed_time: number
  group?: string
  model_limits_enabled?: boolean
  model_limits?: string
  allow_ips?: string
}

const sampleKeys: KeyRecord[] = [
  {
    id: 1,
    name: 'Production assistant',
    key: 'sk-live-••••••••••••7f2c',
    status: 1,
    remain_quota: 18_420_000,
    used_quota: 6_820_000,
    unlimited_quota: false,
    expired_time: -1,
    created_time: 1762000000,
    accessed_time: 1764820000,
    group: 'default',
  },
  {
    id: 2,
    name: 'Research notebook',
    key: 'sk-live-••••••••••••1a9b',
    status: 1,
    remain_quota: 0,
    used_quota: 2_140_000,
    unlimited_quota: true,
    expired_time: 1796000000,
    created_time: 1761200000,
    accessed_time: 1764810000,
    group: 'premium',
  },
  {
    id: 3,
    name: 'Batch summaries',
    key: 'sk-live-••••••••••••88de',
    status: 2,
    remain_quota: 420_000,
    used_quota: 4_120_000,
    unlimited_quota: false,
    expired_time: 1764000000,
    created_time: 1760000000,
    accessed_time: 1763800000,
    group: 'economy',
  },
]

function statusFor(record: KeyRecord) {
  if (record.status === 2) return { label: 'Disabled', variant: 'default' as const, tone: 'muted' as const }
  if (record.status === 3) return { label: 'Expired', variant: 'warning' as const, tone: 'warning' as const }
  if (record.status === 4) return { label: 'Exhausted', variant: 'danger' as const, tone: 'danger' as const }
  return { label: 'Active', variant: 'success' as const, tone: 'success' as const }
}

export function KeysPage() {
  const { t, locale } = useI18n()
  const token = useAuthStore((state) => state.accessToken)
  const remote = useRemote<{ items: KeyRecord[]; total: number }>(
    '/api/token/?p=1&size=100',
    { items: sampleKeys, total: sampleKeys.length }
  )
  const [query, setQuery] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<KeyRecord | null>(null)
  const [editForm, setEditForm] = useState({ name: '', quota: '0', unlimited: false, expires: '', group: '' })
  const [secretOpen, setSecretOpen] = useState(false)
  const [secret, setSecret] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<KeyRecord | null>(null)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    name: '',
    quota: '10',
    unlimited: false,
    expires: '',
    group: '',
  })
  const groupsRemote = useRemote<Record<string, { ratio?: number | string; desc?: string }>>(
    '/api/user/self/groups',
    { default: { ratio: 1 } }
  )
  const tokenGroupOptions = useMemo<SearchableComboboxOption[]>(() => {
    const options: SearchableComboboxOption[] = [
      {
        value: '',
        label: t('console.keys.groupInherit'),
        description: t('console.keys.groupInheritDescription'),
      },
    ]
    const seen = new Set<string>([''])
    for (const group of Object.keys(groupsRemote.data ?? {}).sort((left, right) =>
      left.localeCompare(right)
    )) {
      if (!group || seen.has(group)) continue
      seen.add(group)
      options.push({ value: group, label: group })
    }
    for (const current of [form.group, editTarget?.group ?? '']) {
      const value = current.trim()
      if (!value || seen.has(value)) continue
      seen.add(value)
      options.push({ value, label: value })
    }
    return options
  }, [editTarget?.group, form.group, groupsRemote.data, t])

  const keys = useMemo(() => {
    const items = token && token !== 'demo' ? remote.data.items ?? [] : sampleKeys
    const normalized = query.trim().toLowerCase()
    if (!normalized) return items
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(normalized) ||
        item.key.toLowerCase().includes(normalized)
    )
  }, [remote.data.items, query, token])

  async function createKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!form.name.trim()) return
    setBusy(true)
    try {
      if (!token || token === 'demo') {
        const generated = `sk-demo-${Math.random().toString(36).slice(2, 10)}${Math.random().toString(36).slice(2, 10)}`
        setSecret(generated)
        setCreateOpen(false)
        setSecretOpen(true)
        toast.success(t('console.keys.created'))
        return
      }

      const payload = {
        name: form.name.trim(),
        remain_quota: form.unlimited ? 0 : Math.round(Number(form.quota || 0) * 500_000),
        unlimited_quota: form.unlimited,
        expired_time: form.expires ? Math.floor(new Date(form.expires).getTime() / 1000) : -1,
        model_limits_enabled: false,
        model_limits: '',
        allow_ips: '',
        allow_user_quota_query: false,
        group: form.group,
        auto_groups: [],
        cross_group_retry: false,
      }
      const result = await api.post<KeyRecord>('/api/token/', payload)
      let fullKey = result?.key ?? ''
      if (result?.id) {
        try {
          const keyResult = await api.post<{ key: string }>(`/api/token/${result.id}/key`)
          fullKey = keyResult?.key ?? fullKey
        } catch {
          // The list remains usable even when the one-time key endpoint is unavailable.
        }
      }
      setSecret(fullKey || 'Key created. Open the key menu to reveal it.')
      setCreateOpen(false)
      setSecretOpen(true)
      remote.refresh()
      toast.success(t('console.keys.created'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function deleteKey() {
    if (!deleteTarget) return
    try {
      if (token && token !== 'demo') {
        await api.delete(`/api/token/${deleteTarget.id}/`)
      }
      toast.success('Key revoked')
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function copyValue(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(t('common.copied'))
    } catch {
      toast.error(t('common.error'))
    }
  }

  function openEditKey(record: KeyRecord) {
    setEditTarget(record)
    setEditForm({
      name: record.name,
      quota: String(Math.round((record.remain_quota || 0) / 500_000)),
      unlimited: Boolean(record.unlimited_quota),
      expires:
        record.expired_time && record.expired_time > 0
          ? new Date(record.expired_time * 1000).toISOString().slice(0, 10)
          : '',
      group: record.group ?? '',
    })
  }

  async function saveEditKey() {
    if (!editTarget) return
    setBusy(true)
    try {
      await api.put('/api/token/', {
        id: editTarget.id,
        name: editForm.name.trim(),
        remain_quota: editForm.unlimited ? 0 : Math.round(Number(editForm.quota || 0) * 500_000),
        unlimited_quota: editForm.unlimited,
        expired_time: editForm.expires
          ? Math.floor(new Date(`${editForm.expires}T23:59:59`).getTime() / 1000)
          : -1,
        model_limits_enabled: false,
        model_limits: '',
        allow_ips: '',
        group: editForm.group,
        status: editTarget.status,
      })
      toast.success(t('common.success'))
      setEditTarget(null)
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function toggleKeyStatus(record: KeyRecord) {
    try {
      await api.put('/api/token/?status_only=1', {
        id: record.id,
        status: record.status === 1 ? 2 : 1,
      })
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.keys')}
        title={t('console.keys.title')}
        description={t('console.keys.subtitle')}
        actions={
          <Button size='sm' onClick={() => setCreateOpen(true)}>
            <Plus className='size-3.5' />
            {t('console.keys.create')}
          </Button>
        }
      />

      <div className='rounded-md border border-line bg-surface'>
        <div className='flex flex-col gap-3 border-b border-line p-3 sm:flex-row sm:items-center sm:justify-between'>
          <div className='relative w-full max-w-sm'>
            <Search className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle' />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('common.search')}
              className='pl-9'
            />
          </div>
          <div className='flex items-center gap-2 text-[10px] text-subtle'>
            <span>{keys.length} keys</span>
            <span className='text-line-strong'>·</span>
            <span>{remote.loading ? 'syncing…' : 'synced'}</span>
          </div>
        </div>

        {keys.length === 0 ? (
          <div className='p-4'>
            <EmptyPanel
              icon={<KeyRound className='size-4' />}
              title={t('console.keys.empty')}
              action={
                <Button size='sm' onClick={() => setCreateOpen(true)}>
                  {t('console.keys.create')}
                </Button>
              }
            />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-4'>{t('common.name')}</TableHead>
                <TableHead>{t('console.keys.key')}</TableHead>
                <TableHead className='hidden md:table-cell'>{t('common.group')}</TableHead>
                <TableHead className='hidden text-right lg:table-cell'>{t('common.quota')}</TableHead>
                <TableHead className='text-right'>{t('console.keys.lastUsed')}</TableHead>
                <TableHead className='hidden md:table-cell'>{t('console.keys.expires')}</TableHead>
                <TableHead className='w-10' />
              </TableRow>
            </TableHeader>
            <TableBody>
              {keys.map((record) => {
                const status = statusFor(record)
                return (
                  <TableRow key={record.id}>
                    <TableCell className='pl-4'>
                      <div className='flex items-center gap-2.5'>
                        <span className='grid size-7 place-items-center rounded-[6px] bg-accent-soft text-accent-strong'>
                          <KeyRound className='size-3.5' />
                        </span>
                        <div>
                          <p className='text-[12.5px] font-medium'>{record.name}</p>
                          <div className='mt-0.5 flex items-center gap-1.5 text-[9.5px] text-subtle'>
                            <StatusDot tone={status.tone} />
                            {status.label}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <button
                        type='button'
                        onClick={() => copyValue(record.key)}
                        className='inline-flex items-center gap-1.5 rounded-[4px] bg-canvas px-2 py-1 font-mono text-[10px] text-muted transition-colors hover:text-ink'
                      >
                        {record.key}
                        <Copy className='size-2.5' />
                      </button>
                    </TableCell>
                    <TableCell className='hidden md:table-cell'>
                      <span className='rounded-[4px] border border-line px-1.5 py-0.5 font-mono text-[9.5px] text-muted'>
                        {record.group || 'default'}
                      </span>
                    </TableCell>
                    <TableCell className='hidden text-right lg:table-cell'>
                      <p className='font-mono text-[11px] tnum'>
                        {record.unlimited_quota
                          ? t('console.keys.unlimited')
                          : formatNumber(Math.round(record.remain_quota / 500_000), locale)}
                      </p>
                      <p className='text-[9px] text-subtle'>
                        used {formatNumber(Math.round(record.used_quota / 500_000), locale)}
                      </p>
                    </TableCell>
                    <TableCell className='text-right text-[10px] text-muted'>
                      {record.accessed_time ? formatDate(record.accessed_time * 1000, locale) : t('common.never')}
                    </TableCell>
                    <TableCell className='hidden text-[10px] text-muted md:table-cell'>
                      {record.expired_time === -1
                        ? t('common.never')
                        : formatDate(record.expired_time * 1000, locale)}
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type='button'
                            aria-label='Key actions'
                            className='inline-flex size-7 items-center justify-center rounded-[4px] text-subtle transition-colors hover:bg-ink/5 hover:text-ink'
                          >
                            <MoreHorizontal className='size-4' />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align='end'>
                          <DropdownMenuItem onSelect={() => copyValue(record.key)}>
                            <Copy />
                            {t('common.copy')}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => openEditKey(record)}>
                            {t('common.edit')}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => toggleKeyStatus(record)}>
                            <ShieldOff />
                            {record.status === 1 ? t('common.disabled') : t('common.enabled')}
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onSelect={() => setDeleteTarget(record)}
                            className='text-danger'
                          >
                            <Trash2 />
                            {t('common.delete')}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('console.keys.create')}</DialogTitle>
            <DialogDescription>{t('console.keys.copyWarning')}</DialogDescription>
          </DialogHeader>
          <form onSubmit={createKey} className='space-y-4'>
            <div>
              <Label htmlFor='key-name'>{t('console.keys.name')}</Label>
              <Input
                id='key-name'
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder={t('console.keys.namePlaceholder')}
                required
              />
            </div>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div>
                <Label htmlFor='key-quota'>{t('console.keys.quota')}</Label>
                <Input
                  id='key-quota'
                  type='number'
                  min={0}
                  step='1'
                  value={form.quota}
                  disabled={form.unlimited}
                  onChange={(event) => setForm({ ...form, quota: event.target.value })}
                  placeholder='10'
                />
              </div>
              <div>
                <Label htmlFor='key-expires'>{t('console.keys.expires')}</Label>
                <Input
                  id='key-expires'
                  type='date'
                  value={form.expires}
                  onChange={(event) => setForm({ ...form, expires: event.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor='key-group'>{t('common.group')}</Label>
              <SearchableCombobox
                id='key-group'
                value={form.group}
                options={tokenGroupOptions}
                onChange={(value) => setForm({ ...form, group: value })}
                placeholder={t('common.searchGroup')}
                emptyText={t('common.noGroupOptions')}
                strict
                allowCustom={false}
              />
              <p className='mt-1 text-[10px] leading-4 text-subtle'>
                {t('console.keys.groupHint')}
              </p>
            </div>
            <label className='flex items-center justify-between rounded-sm border border-line bg-canvas/50 px-3 py-2.5'>
              <span>
                <span className='block text-[12px] font-medium'>{t('console.keys.unlimited')}</span>
                <span className='block text-[10px] text-muted'>No quota ceiling on this credential.</span>
              </span>
              <SwitchControl
                checked={form.unlimited}
                onCheckedChange={(checked) => setForm({ ...form, unlimited: checked })}
              />
            </label>
            <DialogFooter>
              <Button type='button' variant='outline' size='sm' onClick={() => setCreateOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type='submit' size='sm' disabled={busy}>
                {busy ? <Loader2 className='size-3.5 animate-spin' /> : null}
                {t('console.keys.create')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={secretOpen} onOpenChange={setSecretOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('console.keys.created')}</DialogTitle>
            <DialogDescription>{t('console.keys.copyWarning')}</DialogDescription>
          </DialogHeader>
          <div className='flex items-center gap-2 rounded-sm border border-line bg-canvas px-3 py-3'>
            <code className='min-w-0 flex-1 break-all font-mono text-[11px]'>{secret}</code>
            <Button variant='outline' size='sm' onClick={() => copyValue(secret)}>
              <Copy className='size-3.5' />
              {t('common.copy')}
            </Button>
          </div>
          <DialogFooter>
            <Button size='sm' onClick={() => setSecretOpen(false)}>
              {t('common.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editTarget)} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('console.keys.edit')}</DialogTitle>
            <DialogDescription>{t('console.keys.editHint')}</DialogDescription>
          </DialogHeader>
          <div className='space-y-4'>
            <div>
              <Label htmlFor='key-edit-name'>{t('console.keys.name')}</Label>
              <Input
                id='key-edit-name'
                value={editForm.name}
                onChange={(event) => setEditForm({ ...editForm, name: event.target.value })}
              />
            </div>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div>
                <Label htmlFor='key-edit-quota'>{t('console.keys.quota')}</Label>
                <Input
                  id='key-edit-quota'
                  type='number'
                  min={0}
                  value={editForm.quota}
                  disabled={editForm.unlimited}
                  onChange={(event) => setEditForm({ ...editForm, quota: event.target.value })}
                />
              </div>
              <div>
                <Label htmlFor='key-edit-expires'>{t('console.keys.expires')}</Label>
                <Input
                  id='key-edit-expires'
                  type='date'
                  value={editForm.expires}
                  onChange={(event) => setEditForm({ ...editForm, expires: event.target.value })}
                />
              </div>
            </div>
            <div>
              <Label htmlFor='key-edit-group'>{t('common.group')}</Label>
              <SearchableCombobox
                id='key-edit-group'
                value={editForm.group}
                options={tokenGroupOptions}
                onChange={(value) => setEditForm({ ...editForm, group: value })}
                placeholder={t('common.searchGroup')}
                emptyText={t('common.noGroupOptions')}
                strict
                allowCustom={false}
              />
              <p className='mt-1 text-[10px] leading-4 text-subtle'>
                {t('console.keys.groupHint')}
              </p>
            </div>
            <label className='flex items-center justify-between rounded-sm border border-line bg-canvas/50 px-3 py-2.5'>
              <span className='text-[12px] font-medium'>{t('console.keys.unlimited')}</span>
              <SwitchControl
                checked={editForm.unlimited}
                onCheckedChange={(checked) => setEditForm({ ...editForm, unlimited: checked })}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setEditTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={saveEditKey} disabled={busy || !editForm.name.trim()}>
              {busy ? <Loader2 className='size-3.5 animate-spin' /> : null}
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('console.keys.revoke')}
        description={t('console.keys.revokeConfirm')}
        confirmLabel={t('console.keys.revoke')}
        danger
        onConfirm={deleteKey}
      />
    </div>
  )
}
