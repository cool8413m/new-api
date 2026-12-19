'use client'

import {
  Box,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import Link from 'next/link'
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
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { localePath } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { useRemote } from '@/lib/use-remote'

import { ModelRouteDialog } from './model-route-dialog'
import { SearchableCombobox, SearchableMultiSelect } from './model-selectors'

type ModelRow = {
  id: number
  model_name: string
  description?: string
  icon?: string
  tags?: string
  vendor_id?: number
  endpoints?: string
  status: number
  name_rule: number
  updated_time?: number
  bound_channels?: Array<{ name: string; type: number }>
  configured_channel_count?: number
}

type PageResponse = {
  items: ModelRow[]
  total: number
  page: number
  page_size: number
}

const emptyPage: PageResponse = { items: [], total: 0, page: 1, page_size: 20 }

type FormState = {
  name: string
  description: string
  tags: string
  icon: string
  rule: string
  status: string
}

const emptyForm: FormState = {
  name: '',
  description: '',
  tags: '',
  icon: '',
  rule: '0',
  status: '1',
}

const defaultTagOptions = ['reasoning', 'vision', 'tools', 'function-calling', 'image', 'audio', 'video', 'embedding']

function parseTags(value: string) {
  return value
    .split(',')
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export function ModelsPage() {
  const { t, locale } = useI18n()
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [applied, setApplied] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<ModelRow | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ModelRow | null>(null)
  const [routeModel, setRouteModel] = useState<string | null>(null)

  const path = applied
    ? `/api/models/search?keyword=${encodeURIComponent(applied)}&p=${page}&page_size=20`
    : `/api/models/?p=${page}&page_size=20`
  const remote = useRemote<PageResponse>(path, emptyPage)
  const missingModels = useRemote<string[]>('/api/models/missing', [])
  const enabledModels = useRemote<string[]>('/api/channel/models_enabled', [])
  const allModels = useRemote<PageResponse>('/api/models/?p=1&page_size=100', emptyPage)
  const rows = useMemo(() => remote.data.items ?? [], [remote.data.items])
  const total = remote.data.total ?? 0
  const pageSize = remote.data.page_size || 20
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const existingModelNames = useMemo(
    () => new Set((allModels.data.items ?? []).map((item) => item.model_name)),
    [allModels.data.items]
  )
  const modelOptions = useMemo(() => {
    const names = new Set<string>()
    for (const name of [...(missingModels.data ?? []), ...(enabledModels.data ?? [])]) {
      if (name && (editing || !existingModelNames.has(name))) names.add(name)
    }
    return [...names].sort((left, right) => left.localeCompare(right))
  }, [editing, enabledModels.data, existingModelNames, missingModels.data])
  const tagOptions = useMemo(() => {
    const tags = new Set<string>(defaultTagOptions)
    for (const row of [...(allModels.data.items ?? []), ...rows]) {
      for (const tag of parseTags(row.tags ?? '')) tags.add(tag)
    }
    for (const tag of parseTags(form.tags)) tags.add(tag)
    return [...tags].sort((left, right) => left.localeCompare(right))
  }, [allModels.data.items, form.tags, rows])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  function openEdit(model: ModelRow) {
    setEditing(model)
    setForm({
      name: model.model_name,
      description: model.description ?? '',
      tags: model.tags ?? '',
      icon: model.icon ?? '',
      rule: String(model.name_rule ?? 0),
      status: String(model.status ?? 1),
    })
    setDialogOpen(true)
  }

  async function save() {
    if (!form.name.trim()) return
    setSaving(true)
    try {
      const payload = {
        id: editing?.id,
        model_name: form.name.trim(),
        description: form.description,
        tags: form.tags,
        icon: form.icon,
        name_rule: Number(form.rule),
        status: Number(form.status),
      }
      if (editing) {
        await api.put('/api/models/', payload)
      } else {
        await api.post('/api/models/', payload)
      }
      toast.success(t('common.success'))
      setDialogOpen(false)
      remote.refresh()
      allModels.refresh()
      missingModels.refresh()
      enabledModels.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  async function toggleStatus(model: ModelRow) {
    try {
      await api.put('/api/models/?status_only=true', {
        id: model.id,
        status: model.status === 1 ? 0 : 1,
      })
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function remove(model: ModelRow) {
    try {
      await api.delete(`/api/models/${model.id}`)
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
        title={t('console.models.title')}
        description={t('console.models.subtitle')}
        actions={
          <>
            <Button asChild variant='outline' size='sm'>
              <Link href={localePath(locale, '/console/settings?section=model-pricing')}>
                <SlidersHorizontal className='size-3.5' />
                {t('console.modelPricing.open')}
              </Link>
            </Button>
            <Button variant='outline' size='sm' onClick={remote.refresh} disabled={remote.loading}>
              <RefreshCw className={remote.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              {t('common.refresh')}
            </Button>
            <Button size='sm' onClick={openCreate}>
              <Plus className='size-3.5' />
              {t('console.models.add')}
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
            placeholder={t('console.models.searchPlaceholder')}
            className='h-9 pl-9 text-[12px]'
          />
        </form>
        <Badge variant='outline' className='gap-1'>
          <Box className='size-3' />
          {total}
        </Badge>
      </div>

      <div className='mt-3 overflow-hidden rounded-md border border-line bg-surface/50 backdrop-blur-xl'>
        <Table>
          <TableHeader>
            <TableRow className='hover:bg-transparent'>
              <TableHead className='pl-5'>{t('console.models.name')}</TableHead>
              <TableHead className='hidden md:table-cell'>{t('console.models.tags')}</TableHead>
              <TableHead className='hidden lg:table-cell'>{t('console.models.nameRule')}</TableHead>
              <TableHead className='hidden text-right lg:table-cell'>{t('console.models.channels')}</TableHead>
              <TableHead className='hidden xl:table-cell'>{t('common.updatedAt')}</TableHead>
              <TableHead>{t('common.status')}</TableHead>
              <TableHead className='text-right'>{t('common.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className='py-12 text-center text-[11px] text-subtle'>
                  {remote.loading ? t('common.loading') : t('console.models.empty')}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((model) => (
                <TableRow key={model.id}>
                  <TableCell className='pl-5'>
                    <p className='text-[12px] font-medium'>{model.model_name}</p>
                    {model.description ? (
                      <p className='mt-0.5 max-w-[360px] truncate text-[10px] text-subtle'>{model.description}</p>
                    ) : null}
                  </TableCell>
                  <TableCell className='hidden text-[10px] text-muted md:table-cell'>
                    {model.tags || '—'}
                  </TableCell>
                  <TableCell className='hidden text-[10px] text-muted lg:table-cell'>
                    {model.name_rule === 1
                      ? t('console.models.rulePrefix')
                      : model.name_rule === 2
                        ? t('console.models.ruleContains')
                        : model.name_rule === 3
                          ? t('console.models.ruleSuffix')
                          : t('console.models.ruleExact')}
                  </TableCell>
                  <TableCell className='hidden text-right font-mono text-[10.5px] text-muted lg:table-cell'>
                    {model.configured_channel_count ?? model.bound_channels?.length ?? 0}
                  </TableCell>
                  <TableCell className='hidden text-[10px] text-subtle xl:table-cell'>
                    {model.updated_time ? formatDate(model.updated_time * 1000, locale) : '—'}
                  </TableCell>
                  <TableCell>
                    <Badge variant={model.status === 1 ? 'success' : 'outline'}>
                      {model.status === 1 ? t('common.enabled') : t('common.disabled')}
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
                        <DropdownMenuItem onClick={() => setRouteModel(model.model_name)}>
                          <GitBranch className='size-3.5' />
                          {t('console.models.modelRoutes')}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => openEdit(model)}>{t('common.edit')}</DropdownMenuItem>
                        <DropdownMenuItem onClick={() => toggleStatus(model)}>
                          {model.status === 1 ? t('common.disabled') : t('common.enabled')}
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className='text-danger' onClick={() => setDeleteTarget(model)}>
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
        <DialogContent className='max-w-xl'>
          <DialogHeader>
            <DialogTitle>{editing ? t('console.models.edit') : t('console.models.add')}</DialogTitle>
            <DialogDescription>{t('console.models.formHint')}</DialogDescription>
          </DialogHeader>
          <div className='max-h-[68vh] space-y-3 overflow-y-auto pr-1'>
            <div>
              <Label htmlFor='model-name'>{t('console.models.name')}</Label>
              <SearchableCombobox
                id='model-name'
                value={form.name}
                options={modelOptions}
                onChange={(value) => setForm({ ...form, name: value })}
                placeholder={t('console.models.namePlaceholder')}
                emptyText={t('console.models.noModelOptions')}
              />
              <p className='mt-1 text-[10.5px] leading-5 text-muted'>
                {t('console.models.nameHint')}
              </p>
            </div>
            <div>
              <Label htmlFor='model-description'>{t('console.models.description')}</Label>
              <Textarea
                id='model-description'
                rows={2}
                value={form.description}
                onChange={(event) => setForm({ ...form, description: event.target.value })}
              />
            </div>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div>
                <Label htmlFor='model-tags'>{t('console.models.tags')}</Label>
                <SearchableMultiSelect
                  id='model-tags'
                  values={parseTags(form.tags)}
                  options={tagOptions}
                  onChange={(values) => setForm({ ...form, tags: values.join(',') })}
                  placeholder={t('console.models.tagsPlaceholder')}
                  emptyText={t('console.models.noTagOptions')}
                />
                <p className='mt-1 text-[10.5px] leading-5 text-muted'>
                  {t('console.models.tagsHint')}
                </p>
              </div>
              <div>
                <Label htmlFor='model-icon'>{t('console.models.icon')}</Label>
                <Input
                  id='model-icon'
                  value={form.icon}
                  onChange={(event) => setForm({ ...form, icon: event.target.value })}
                  placeholder='https://…'
                />
              </div>
            </div>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div>
                <Label htmlFor='model-rule'>{t('console.models.nameRule')}</Label>
                <Select value={form.rule} onValueChange={(value) => setForm({ ...form, rule: value })}>
                  <SelectTrigger id='model-rule'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='0'>{t('console.models.ruleExact')}</SelectItem>
                    <SelectItem value='1'>{t('console.models.rulePrefix')}</SelectItem>
                    <SelectItem value='2'>{t('console.models.ruleContains')}</SelectItem>
                    <SelectItem value='3'>{t('console.models.ruleSuffix')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor='model-status'>{t('common.status')}</Label>
                <Select value={form.status} onValueChange={(value) => setForm({ ...form, status: value })}>
                  <SelectTrigger id='model-status'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='1'>{t('common.enabled')}</SelectItem>
                    <SelectItem value='0'>{t('common.disabled')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={save} disabled={saving || !form.name.trim()}>
              {saving ? <Loader2 className='size-3.5 animate-spin' /> : null}
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {routeModel ? (
        <ModelRouteDialog
          key={routeModel}
          modelName={routeModel}
          onClose={() => setRouteModel(null)}
          onSaved={() => {
            remote.refresh()
            allModels.refresh()
            enabledModels.refresh()
            missingModels.refresh()
          }}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('common.delete')}
        description={t('console.models.deleteConfirm')}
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
