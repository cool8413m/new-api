'use client'

import { Loader2, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FieldError, FieldHint, Input, Label } from '@/components/ui/input'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'

type MarketplaceSource = {
  name: string
  index_url: string
}

type DraftRow = MarketplaceSource & {
  rowId: string
}

function isHttpUrl(value: string) {
  try {
    const parsed = new URL(value)
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(parsed.host)
    )
  } catch {
    return false
  }
}

export function MarketplaceSourcesDialog(props: { onClose: () => void }) {
  const { t } = useI18n()
  const nextRowId = useRef(0)
  const [rows, setRows] = useState<DraftRow[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [reload, setReload] = useState(0)

  function makeRowId() {
    nextRowId.current += 1
    return `row-${nextRowId.current}`
  }

  useEffect(() => {
    let cancelled = false
    api
      .get<MarketplaceSource[]>('/api/plugin/task/marketplace/sources')
      .then((sources) => {
        if (cancelled) return
        setRows(
          (sources ?? []).map((source) => {
            nextRowId.current += 1
            return {
              name: source.name,
              index_url: source.index_url,
              rowId: `row-${nextRowId.current}`,
            }
          })
        )
        setLoadError('')
      })
      .catch((caught) => {
        if (cancelled) return
        setLoadError(caught instanceof Error ? caught.message : t('common.error'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reload, t])

  function retry() {
    setLoading(true)
    setRows(null)
    setLoadError('')
    setReload((value) => value + 1)
  }

  async function save() {
    if (!rows || saving) return
    setSaving(true)
    setError('')
    try {
      const payload = rows.map((row) => ({
        name: row.name.trim(),
        index_url: row.index_url.trim(),
      }))
      await api.put<MarketplaceSource[]>('/api/plugin/task/marketplace/sources', payload)
      toast.success(t('console.plugins.marketplaceSaved'))
      props.onClose()
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : t('common.error')
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  function updateRow(index: number, patch: Partial<MarketplaceSource>) {
    setRows((current) =>
      current ? current.map((row, position) => (position === index ? { ...row, ...patch } : row)) : current
    )
  }

  let validationMessage = ''
  if (rows?.some((row) => !row.name.trim())) {
    validationMessage = t('console.plugins.sourceNameRequired')
  } else if (rows?.some((row) => !isHttpUrl(row.index_url.trim()))) {
    validationMessage = t('console.plugins.sourceUrlInvalid')
  }
  const saveDisabled =
    loading || Boolean(loadError) || !rows || Boolean(validationMessage) || saving

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) props.onClose()
      }}
    >
      <DialogContent className='max-h-[90vh] max-w-2xl overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>{t('console.plugins.marketplaceSources')}</DialogTitle>
          <DialogDescription>{t('console.plugins.marketplaceHint')}</DialogDescription>
        </DialogHeader>

        <div className='space-y-3'>
          {loading ? (
            <p className='py-8 text-center text-[12px] text-subtle'>{t('common.loading')}</p>
          ) : loadError ? (
            <div className='space-y-3 py-4 text-center'>
              <FieldError className='mt-0'>{loadError}</FieldError>
              <Button type='button' variant='outline' size='sm' onClick={retry}>
                {t('common.retry')}
              </Button>
            </div>
          ) : rows ? (
            <>
              {rows.length === 0 ? (
                <p className='rounded-sm border border-dashed border-line px-3 py-6 text-center text-[11.5px] text-subtle'>
                  {t('console.plugins.noMarketplaceSources')}
                </p>
              ) : (
                rows.map((row, index) => (
                  <div key={row.rowId} className='space-y-3 rounded-sm border border-line p-3'>
                    <div className='flex items-start gap-3'>
                      <div className='min-w-0 flex-1'>
                        <Label htmlFor={`marketplace-source-name-${row.rowId}`}>
                          {t('console.plugins.sourceName')}
                        </Label>
                        <Input
                          id={`marketplace-source-name-${row.rowId}`}
                          value={row.name}
                          disabled={saving}
                          onChange={(event) => updateRow(index, { name: event.target.value })}
                        />
                      </div>
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon-sm'
                        className='mt-6 text-danger'
                        disabled={saving}
                        aria-label={t('console.plugins.removeSource')}
                        title={t('console.plugins.removeSource')}
                        onClick={() =>
                          setRows((current) =>
                            current ? current.filter((_, position) => position !== index) : current
                          )
                        }
                      >
                        <Trash2 className='size-3.5' />
                      </Button>
                    </div>
                    <div>
                      <Label htmlFor={`marketplace-source-url-${row.rowId}`}>
                        {t('console.plugins.sourceUrl')}
                      </Label>
                      <Input
                        id={`marketplace-source-url-${row.rowId}`}
                        type='url'
                        inputMode='url'
                        value={row.index_url}
                        disabled={saving}
                        placeholder='https://example.com/index.json'
                        onChange={(event) => updateRow(index, { index_url: event.target.value })}
                      />
                    </div>
                  </div>
                ))
              )}
              <Button
                type='button'
                variant='outline'
                size='sm'
                disabled={saving}
                onClick={() =>
                  setRows((current) => [
                    ...(current ?? []),
                    { name: '', index_url: '', rowId: makeRowId() },
                  ])
                }
              >
                <Plus className='size-3.5' />
                {t('console.plugins.addSource')}
              </Button>
              <FieldHint>{t('console.plugins.marketplaceRisk')}</FieldHint>
            </>
          ) : null}

          {validationMessage ? <FieldError>{validationMessage}</FieldError> : null}
          {error ? (
            <div
              role='alert'
              className='whitespace-pre-wrap rounded-sm border border-danger/30 bg-danger-soft px-3 py-2 text-[11.5px] leading-5 text-danger'
            >
              {error}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button type='button' variant='outline' size='sm' disabled={saving} onClick={props.onClose}>
            {t('common.cancel')}
          </Button>
          <Button type='button' size='sm' disabled={saveDisabled} onClick={() => void save()}>
            {saving ? <Loader2 className='size-3.5 animate-spin' /> : null}
            {saving ? t('common.saving') : t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
