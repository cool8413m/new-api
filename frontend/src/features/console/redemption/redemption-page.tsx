'use client'

import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Ticket,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader } from '@/components/console/page-header'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input, Label } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useQuotaPerUnit } from '@/features/console/analytics/analytics-hooks'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useRemote } from '@/lib/use-remote'

type Redemption = {
  id: number
  key: string
  name: string
  quota: number
  status: number
  created_time: number
  expired_time: number
  redeemed_time: number
  used_user_id: number
}

type PageResponse = {
  items: Redemption[]
  total: number
  page: number
  page_size: number
}

const emptyPage: PageResponse = { items: [], total: 0, page: 1, page_size: 20 }

function toDateInput(ts: number): string {
  if (!ts) return ''
  return new Date(ts * 1000).toISOString().slice(0, 10)
}

export function RedemptionPage() {
  const { t, locale } = useI18n()
  const quotaPerUnit = useQuotaPerUnit()
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [applied, setApplied] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Redemption | null>(null)
  const [form, setForm] = useState({ name: '', quota: '', count: '1', expires: '' })
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Redemption | null>(null)
  const [cleanOpen, setCleanOpen] = useState(false)
  const [createdKeys, setCreatedKeys] = useState<string[] | null>(null)

  const path = applied
    ? `/api/redemption/search?keyword=${encodeURIComponent(applied)}&p=${page}&page_size=20`
    : `/api/redemption/?p=${page}&page_size=20`
  const remote = useRemote<PageResponse>(path, emptyPage)
  const rows = useMemo(() => remote.data.items ?? [], [remote.data.items])
  const total = remote.data.total ?? 0
  const pageSize = remote.data.page_size || 20
  const pages = Math.max(1, Math.ceil(total / pageSize))

  function openCreate() {
    setEditing(null)
    setForm({ name: '', quota: '', count: '1', expires: '' })
    setDialogOpen(true)
  }

  function openEdit(item: Redemption) {
    setEditing(item)
    setForm({
      name: item.name,
      quota: String(item.quota),
      count: '1',
      expires: toDateInput(item.expired_time),
    })
    setDialogOpen(true)
  }

  async function save() {
    const quota = Math.round(Number(form.quota) || 0)
    if (!form.name.trim() || quota <= 0) return
    setSaving(true)
    try {
      const expiredTime = form.expires
        ? Math.floor(new Date(`${form.expires}T23:59:59`).getTime() / 1000)
        : 0
      if (editing) {
        await api.put('/api/redemption/', {
          id: editing.id,
          name: form.name.trim(),
          quota,
          expired_time: expiredTime,
        })
        toast.success(t('common.success'))
      } else {
        const keys = await api.post<string[]>('/api/redemption/', {
          name: form.name.trim(),
          quota,
          count: Math.max(1, Math.min(100, Number(form.count) || 1)),
          expired_time: expiredTime,
        })
        setCreatedKeys(Array.isArray(keys) ? keys : [])
      }
      setDialogOpen(false)
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  async function toggleStatus(item: Redemption) {
    try {
      await api.put(`/api/redemption/?status_only=1`, {
        id: item.id,
        status: item.status === 1 ? 2 : 1,
      })
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function remove(item: Redemption) {
    try {
      await api.delete(`/api/redemption/${item.id}`)
      toast.success(t('common.success'))
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function cleanInvalid() {
    try {
      await api.delete('/api/redemption/invalid')
      toast.success(t('common.success'))
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function copyKey(key: string) {
    try {
      await navigator.clipboard.writeText(key)
      toast.success(t('common.copied'))
    } catch {
      toast.error(t('common.error'))
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.redemption.title')}
        description={t('console.redemption.subtitle')}
        actions={
          <>
            <Button variant='outline' size='sm' onClick={remote.refresh} disabled={remote.loading}>
              <RefreshCw className={remote.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              {t('common.refresh')}
            </Button>
            <Button variant='outline' size='sm' onClick={() => setCleanOpen(true)}>
              <Trash2 className='size-3.5' />
              {t('console.redemption.cleanInvalid')}
            </Button>
            <Button size='sm' onClick={openCreate}>
              <Plus className='size-3.5' />
              {t('console.redemption.create')}
            </Button>
          </>
        }
      />

      <div className='flex flex-wrap items-center justify-between gap-3'>
        <form
          className='relative w-full max-w-[280px]'
          onSubmit={(event) => {
            event.preventDefault()
            setPage(1)
            setApplied(query.trim())
          }}
        >
          <Search className='absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-subtle' />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('console.redemption.searchPlaceholder')}
            className='h-9 pl-9 text-[12px]'
          />
        </form>
        <Badge variant='outline' className='gap-1'>
          <Ticket className='size-3' />
          {total}
        </Badge>
      </div>

      <div className='mt-3 overflow-hidden rounded-md border border-line bg-surface/50 backdrop-blur-xl'>
        <Table>
          <TableHeader>
            <TableRow className='hover:bg-transparent'>
              <TableHead className='pl-5'>{t('console.redemption.name')}</TableHead>
              <TableHead>{t('console.redemption.code')}</TableHead>
              <TableHead className='text-right'>{t('console.redemption.quota')}</TableHead>
              <TableHead className='hidden md:table-cell'>{t('console.redemption.expiredAt')}</TableHead>
              <TableHead className='hidden lg:table-cell'>{t('console.redemption.redeemedAt')}</TableHead>
              <TableHead>{t('common.status')}</TableHead>
              <TableHead className='text-right'>{t('common.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className='py-12 text-center text-[11px] text-subtle'>
                  {remote.loading ? t('common.loading') : t('console.redemption.empty')}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className='pl-5 text-[12px] font-medium'>{item.name}</TableCell>
                  <TableCell>
                    <button
                      type='button'
                      onClick={() => copyKey(item.key)}
                      className='inline-flex items-center gap-1.5 font-mono text-[10.5px] text-muted transition-colors hover:text-accent'
                    >
                      {item.key}
                      <Copy className='size-3' />
                    </button>
                  </TableCell>
                  <TableCell className='text-right font-mono text-[11px] tnum'>
                    {formatCurrency(item.quota / quotaPerUnit, 'USD', locale)}
                  </TableCell>
                  <TableCell className='hidden text-[10.5px] text-subtle md:table-cell'>
                    {item.expired_time ? formatDate(item.expired_time * 1000, locale) : t('console.redemption.never')}
                  </TableCell>
                  <TableCell className='hidden text-[10.5px] text-subtle lg:table-cell'>
                    {item.redeemed_time ? formatDate(item.redeemed_time * 1000, locale) : '—'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={item.status === 1 ? 'success' : 'outline'}>
                      {item.status === 1 ? t('common.enabled') : t('common.disabled')}
                    </Badge>
                  </TableCell>
                  <TableCell className='text-right'>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant='ghost' size='sm' className='size-7 p-0'>
                          <MoreHorizontal className='size-3.5' />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align='end'>
                        <DropdownMenuItem onClick={() => openEdit(item)}>{t('common.edit')}</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => toggleStatus(item)}>
                          {item.status === 1 ? t('common.disabled') : t('common.enabled')}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className='text-danger' onClick={() => setDeleteTarget(item)}>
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
      </div>

      <div className='mt-3 flex items-center justify-between text-[11px] text-subtle'>
        <span>
          {t('common.page')} {page} / {pages}
        </span>
        <div className='flex gap-2'>
          <Button variant='outline' size='sm' disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>
            <ChevronLeft className='size-3.5' />
            {t('common.previous')}
          </Button>
          <Button variant='outline' size='sm' disabled={page >= pages} onClick={() => setPage((value) => Math.min(pages, value + 1))}>
            {t('common.next')}
            <ChevronRight className='size-3.5' />
          </Button>
        </div>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className='max-w-md'>
          <DialogHeader>
            <DialogTitle>{editing ? t('console.redemption.editTitle') : t('console.redemption.createTitle')}</DialogTitle>
            <DialogDescription>{t('console.redemption.formHint')}</DialogDescription>
          </DialogHeader>
          <div className='space-y-3'>
            <div>
              <Label htmlFor='redemption-name'>{t('console.redemption.name')}</Label>
              <Input
                id='redemption-name'
                value={form.name}
                maxLength={20}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
              />
            </div>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div>
                <Label htmlFor='redemption-quota'>{t('console.redemption.quota')}</Label>
                <Input
                  id='redemption-quota'
                  type='number'
                  min={1}
                  value={form.quota}
                  onChange={(event) => setForm({ ...form, quota: event.target.value })}
                />
              </div>
              {editing ? null : (
                <div>
                  <Label htmlFor='redemption-count'>{t('console.redemption.count')}</Label>
                  <Input
                    id='redemption-count'
                    type='number'
                    min={1}
                    max={100}
                    value={form.count}
                    onChange={(event) => setForm({ ...form, count: event.target.value })}
                  />
                </div>
              )}
            </div>
            <div>
              <Label htmlFor='redemption-expires'>{t('console.redemption.expires')}</Label>
              <Input
                id='redemption-expires'
                type='date'
                value={form.expires}
                onChange={(event) => setForm({ ...form, expires: event.target.value })}
              />
              <p className='mt-1 text-[10px] text-subtle'>{t('console.redemption.expiresHint')}</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={save} disabled={saving || !form.name.trim() || !form.quota}>
              {saving ? <Loader2 className='size-3.5 animate-spin' /> : null}
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(createdKeys)} onOpenChange={(open) => !open && setCreatedKeys(null)}>
        <DialogContent className='max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('console.redemption.generated')}</DialogTitle>
            <DialogDescription>{t('console.redemption.generatedHint')}</DialogDescription>
          </DialogHeader>
          <div className='max-h-[280px] space-y-1.5 overflow-y-auto rounded-sm border border-line bg-canvas/50 p-3'>
            {(createdKeys ?? []).map((key) => (
              <button
                key={key}
                type='button'
                onClick={() => copyKey(key)}
                className='flex w-full items-center justify-between gap-2 font-mono text-[11px] text-muted hover:text-accent'
              >
                {key}
                <Copy className='size-3' />
              </button>
            ))}
          </div>
          <DialogFooter>
            <Button size='sm' onClick={() => setCreatedKeys(null)}>
              {t('common.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('common.delete')}
        description={t('console.redemption.deleteConfirm')}
        danger
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          if (deleteTarget) remove(deleteTarget)
        }}
      />

      <ConfirmDialog
        open={cleanOpen}
        onOpenChange={setCleanOpen}
        title={t('console.redemption.cleanInvalid')}
        description={t('console.redemption.cleanConfirm')}
        confirmLabel={t('common.confirm')}
        cancelLabel={t('common.cancel')}
        onConfirm={cleanInvalid}
      />
    </div>
  )
}
