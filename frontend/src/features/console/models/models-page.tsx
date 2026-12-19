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
  Trash2,
} from 'lucide-react'
import Link from 'next/link'
import { useMemo, useRef, useState } from 'react'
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

type ModelDocExample = {
  title: string
  language: string
  code: string
}

type ModelDocFaq = {
  question: string
  answer: string
}

type ModelDocState = {
  content: string
  examples: ModelDocExample[]
  seoTitle: string
  seoDescription: string
  seoKeywords: string
  geoSummary: string
  faq: ModelDocFaq[]
}

type ModelDocResponse = {
  model_name: string
  content?: string
  examples?: ModelDocExample[]
  seo_title?: string
  seo_description?: string
  seo_keywords?: string
  geo_summary?: string
  faq?: ModelDocFaq[]
}

const emptyDocState: ModelDocState = {
  content: '',
  examples: [],
  seoTitle: '',
  seoDescription: '',
  seoKeywords: '',
  geoSummary: '',
  faq: [],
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
  const [docForm, setDocForm] = useState<ModelDocState>(emptyDocState)
  const [docLoading, setDocLoading] = useState(false)
  const docRequestSeq = useRef(0)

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
    docRequestSeq.current += 1
    setEditing(null)
    setForm(emptyForm)
    setDocForm({ ...emptyDocState, examples: [], faq: [] })
    setDocLoading(false)
    setDialogOpen(true)
  }

  function openEdit(model: ModelRow) {
    const sequence = ++docRequestSeq.current
    setEditing(model)
    setForm({
      name: model.model_name,
      description: model.description ?? '',
      tags: model.tags ?? '',
      icon: model.icon ?? '',
      rule: String(model.name_rule ?? 0),
      status: String(model.status ?? 1),
    })
    setDocForm({ ...emptyDocState, examples: [], faq: [] })
    setDocLoading(true)
    setDialogOpen(true)
    api
      .get<ModelDocResponse>(`/api/custom/model-docs?model=${encodeURIComponent(model.model_name)}`)
      .then((result) => {
        if (sequence !== docRequestSeq.current) return
        setDocForm({
          content: result.content ?? '',
          examples: (result.examples ?? []).map((item) => ({
            title: item.title ?? '',
            language: item.language ?? '',
            code: item.code ?? '',
          })),
          seoTitle: result.seo_title ?? '',
          seoDescription: result.seo_description ?? '',
          seoKeywords: result.seo_keywords ?? '',
          geoSummary: result.geo_summary ?? '',
          faq: (result.faq ?? []).map((item) => ({
            question: item.question ?? '',
            answer: item.answer ?? '',
          })),
        })
      })
      .catch((caught) => {
        if (sequence !== docRequestSeq.current) return
        toast.error(caught instanceof Error ? caught.message : t('common.error'))
      })
      .finally(() => {
        if (sequence !== docRequestSeq.current) return
        setDocLoading(false)
      })
  }

  function addDocExample() {
    setDocForm((current) => ({
      ...current,
      examples: [...current.examples, { title: '', language: 'curl', code: '' }],
    }))
  }

  function updateDocExample(index: number, patch: Partial<ModelDocExample>) {
    setDocForm((current) => ({
      ...current,
      examples: current.examples.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item
      ),
    }))
  }

  function removeDocExample(index: number) {
    setDocForm((current) => ({
      ...current,
      examples: current.examples.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  function addDocFaq() {
    setDocForm((current) => ({
      ...current,
      faq: [...current.faq, { question: '', answer: '' }],
    }))
  }

  function updateDocFaq(index: number, patch: Partial<ModelDocFaq>) {
    setDocForm((current) => ({
      ...current,
      faq: current.faq.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item
      ),
    }))
  }

  function removeDocFaq(index: number) {
    setDocForm((current) => ({
      ...current,
      faq: current.faq.filter((_, itemIndex) => itemIndex !== index),
    }))
  }

  async function save() {
    if (!form.name.trim()) return
    setSaving(true)
    try {
      const modelName = form.name.trim()
      const payload = {
        id: editing?.id,
        model_name: modelName,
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
      const hasDocContent =
        docForm.content.trim() !== '' ||
        docForm.examples.some((item) => item.title.trim() || item.code.trim()) ||
        docForm.faq.some((item) => item.question.trim() || item.answer.trim()) ||
        docForm.geoSummary.trim() !== '' ||
        docForm.seoTitle.trim() !== '' ||
        docForm.seoDescription.trim() !== '' ||
        docForm.seoKeywords.trim() !== ''
      if (editing || hasDocContent) {
        await api.put('/api/custom/model-docs', {
          model_name: modelName,
          content: docForm.content,
          examples: docForm.examples,
          seo_title: docForm.seoTitle,
          seo_description: docForm.seoDescription,
          seo_keywords: docForm.seoKeywords,
          geo_summary: docForm.geoSummary,
          faq: docForm.faq,
        })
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
        <DialogContent className='max-w-3xl'>
          <DialogHeader>
            <DialogTitle>{editing ? t('console.models.edit') : t('console.models.add')}</DialogTitle>
            <DialogDescription>{t('console.models.formHint')}</DialogDescription>
          </DialogHeader>
          <div className='max-h-[68vh] space-y-4 overflow-y-auto pr-1'>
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

            <div className='space-y-3 border-t border-line pt-4'>
              <div>
                <p className='text-[12px] font-medium'>{t('console.models.docsSection')}</p>
                <p className='mt-1 text-[10.5px] leading-5 text-muted'>
                  {t('console.models.docsSectionHint')}
                </p>
              </div>

              <div className='flex items-center justify-between gap-3 rounded-sm border border-line bg-canvas/30 px-3 py-2.5'>
                <div>
                  <p className='text-[11.5px] font-medium'>{t('console.models.pricingLinkTitle')}</p>
                  <p className='mt-0.5 text-[10px] leading-4 text-muted'>
                    {t('console.models.pricingLinkHint')}
                  </p>
                </div>
                <Button asChild variant='outline' size='sm' className='h-7 shrink-0 px-2 text-[10px]'>
                  <Link href={localePath(locale, '/console/settings?section=model-pricing')}>
                    <SlidersHorizontal className='size-3' />
                    {t('console.modelPricing.open')}
                  </Link>
                </Button>
              </div>

              {docLoading ? (
                <div className='flex items-center gap-2 rounded-sm border border-line bg-canvas/30 px-3 py-6 text-[11.5px] text-subtle'>
                  <Loader2 className='size-3.5 animate-spin' />
                  {t('common.loading')}
                </div>
              ) : (
                <div className='space-y-4'>
                  <div>
                    <Label htmlFor='model-doc-content'>{t('console.models.docContent')}</Label>
                    <Textarea
                      id='model-doc-content'
                      rows={7}
                      value={docForm.content}
                      onChange={(event) =>
                        setDocForm((current) => ({ ...current, content: event.target.value }))
                      }
                      placeholder={t('console.models.docContentPlaceholder')}
                      className='font-mono text-[11px]'
                    />
                    <p className='mt-1 text-[10px] leading-4 text-subtle'>
                      {t('console.models.docContentHint')}
                    </p>
                  </div>

                  <div className='space-y-2'>
                    <div className='flex items-center justify-between gap-2'>
                      <Label>{t('console.models.examples')}</Label>
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        className='h-7 px-2 text-[10px]'
                        onClick={addDocExample}
                      >
                        <Plus className='size-3' />
                        {t('console.models.addExample')}
                      </Button>
                    </div>
                    {docForm.examples.length === 0 ? (
                      <p className='text-[10px] leading-4 text-subtle'>
                        {t('console.models.examplesEmpty')}
                      </p>
                    ) : (
                      docForm.examples.map((example, index) => (
                        <div
                          key={index}
                          className='space-y-2 rounded-sm border border-line bg-canvas/30 p-3'
                        >
                          <div className='grid gap-2 sm:grid-cols-[1fr_140px_32px]'>
                            <Input
                              value={example.title}
                              onChange={(event) =>
                                updateDocExample(index, { title: event.target.value })
                              }
                              placeholder={t('console.models.exampleTitle')}
                            />
                            <Input
                              value={example.language}
                              onChange={(event) =>
                                updateDocExample(index, { language: event.target.value })
                              }
                              placeholder={t('console.models.exampleLanguage')}
                            />
                            <Button
                              type='button'
                              variant='ghost'
                              size='sm'
                              className='size-8 justify-self-end p-0 text-danger'
                              aria-label={t('common.delete')}
                              onClick={() => removeDocExample(index)}
                            >
                              <Trash2 className='size-3.5' />
                            </Button>
                          </div>
                          <Textarea
                            rows={4}
                            value={example.code}
                            onChange={(event) =>
                              updateDocExample(index, { code: event.target.value })
                            }
                            placeholder={t('console.models.exampleCode')}
                            className='min-h-24 font-mono text-[11px]'
                          />
                        </div>
                      ))
                    )}
                  </div>

                  <div>
                    <Label htmlFor='model-geo-summary'>{t('console.models.geoSummary')}</Label>
                    <Textarea
                      id='model-geo-summary'
                      rows={3}
                      value={docForm.geoSummary}
                      onChange={(event) =>
                        setDocForm((current) => ({ ...current, geoSummary: event.target.value }))
                      }
                    />
                    <p className='mt-1 text-[10px] leading-4 text-subtle'>
                      {t('console.models.geoSummaryHint')}
                    </p>
                  </div>

                  <div className='space-y-2'>
                    <div className='flex items-center justify-between gap-2'>
                      <Label>{t('console.models.faq')}</Label>
                      <Button
                        type='button'
                        variant='outline'
                        size='sm'
                        className='h-7 px-2 text-[10px]'
                        onClick={addDocFaq}
                      >
                        <Plus className='size-3' />
                        {t('console.models.addFaq')}
                      </Button>
                    </div>
                    {docForm.faq.length === 0 ? (
                      <p className='text-[10px] leading-4 text-subtle'>
                        {t('console.models.faqEmpty')}
                      </p>
                    ) : (
                      docForm.faq.map((item, index) => (
                        <div
                          key={index}
                          className='space-y-2 rounded-sm border border-line bg-canvas/30 p-3'
                        >
                          <div className='grid gap-2 sm:grid-cols-[1fr_32px]'>
                            <Input
                              value={item.question}
                              onChange={(event) =>
                                updateDocFaq(index, { question: event.target.value })
                              }
                              placeholder={t('console.models.faqQuestion')}
                            />
                            <Button
                              type='button'
                              variant='ghost'
                              size='sm'
                              className='size-8 justify-self-end p-0 text-danger'
                              aria-label={t('common.delete')}
                              onClick={() => removeDocFaq(index)}
                            >
                              <Trash2 className='size-3.5' />
                            </Button>
                          </div>
                          <Textarea
                            rows={2}
                            value={item.answer}
                            onChange={(event) =>
                              updateDocFaq(index, { answer: event.target.value })
                            }
                            placeholder={t('console.models.faqAnswer')}
                          />
                        </div>
                      ))
                    )}
                  </div>

                  <div className='grid gap-3 sm:grid-cols-2'>
                    <div>
                      <Label htmlFor='model-seo-title'>{t('console.models.seoTitle')}</Label>
                      <Input
                        id='model-seo-title'
                        value={docForm.seoTitle}
                        onChange={(event) =>
                          setDocForm((current) => ({ ...current, seoTitle: event.target.value }))
                        }
                      />
                    </div>
                    <div>
                      <Label htmlFor='model-seo-keywords'>{t('console.models.seoKeywords')}</Label>
                      <Input
                        id='model-seo-keywords'
                        value={docForm.seoKeywords}
                        onChange={(event) =>
                          setDocForm((current) => ({ ...current, seoKeywords: event.target.value }))
                        }
                        placeholder={t('console.models.seoKeywordsPlaceholder')}
                      />
                    </div>
                    <div className='sm:col-span-2'>
                      <Label htmlFor='model-seo-description'>
                        {t('console.models.seoDescription')}
                      </Label>
                      <Textarea
                        id='model-seo-description'
                        rows={2}
                        value={docForm.seoDescription}
                        onChange={(event) =>
                          setDocForm((current) => ({
                            ...current,
                            seoDescription: event.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              size='sm'
              onClick={() => void save()}
              disabled={saving || docLoading || !form.name.trim()}
            >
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
