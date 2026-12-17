'use client'

import { Loader2, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'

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
import { FieldError } from '@/components/ui/input'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/utils'

type RebuildOutcome = {
  status: string
  attempted_at?: string
  generation?: number
  database_revision?: string
  plugin_error_count?: number
  error?: string
}

type RuntimeStatus = {
  current_generation: number
  generation_published_at?: string
  database_revision?: string
  database_error?: string
  last_rebuild?: RebuildOutcome
  plugin_errors?: Record<string, string>
}

function formatWhen(value: string | undefined, locale: string) {
  if (!value || value.startsWith('0001-01-01')) return '—'
  return formatDate(value, locale)
}

function rebuildVariant(status: string | undefined) {
  if (status === 'success') return 'success' as const
  if (status === 'partial') return 'warning' as const
  if (status === 'failed') return 'danger' as const
  return 'outline' as const
}

export function RuntimeStatusDialog(props: { onClose: () => void }) {
  const { t, locale } = useI18n()
  const [status, setStatus] = useState<RuntimeStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let cancelled = false
    api
      .get<RuntimeStatus>('/api/plugin/task/runtime/status')
      .then((result) => {
        if (cancelled) return
        setStatus(result)
        setError('')
      })
      .catch((caught) => {
        if (cancelled) return
        setError(caught instanceof Error ? caught.message : t('common.error'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reload, t])

  function reloadStatus() {
    setLoading(true)
    setError('')
    setReload((value) => value + 1)
  }

  const rebuild = status?.last_rebuild
  const pluginErrors = Object.entries(status?.plugin_errors ?? {})

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
    >
      <DialogContent className='max-h-[90vh] max-w-2xl overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>{t('console.plugins.runtimeStatus')}</DialogTitle>
          <DialogDescription>{t('console.plugins.runtimeHint')}</DialogDescription>
        </DialogHeader>

        {loading ? (
          <p className='flex items-center justify-center gap-2 py-8 text-[12px] text-subtle'>
            <Loader2 className='size-3.5 animate-spin' />
            {t('common.loading')}
          </p>
        ) : error ? (
          <div className='space-y-3 py-4 text-center'>
            <FieldError className='mt-0'>{error}</FieldError>
            <Button type='button' variant='outline' size='sm' onClick={reloadStatus}>
              {t('common.retry')}
            </Button>
          </div>
        ) : status ? (
          <div className='space-y-4'>
            <div className='grid gap-3 sm:grid-cols-3'>
              <div className='rounded-sm border border-line px-3 py-2.5'>
                <p className='text-[10px] uppercase tracking-[0.12em] text-subtle'>
                  {t('console.plugins.currentGeneration')}
                </p>
                <p className='mt-1 font-mono text-[15px]'>{status.current_generation}</p>
              </div>
              <div className='rounded-sm border border-line px-3 py-2.5'>
                <p className='text-[10px] uppercase tracking-[0.12em] text-subtle'>
                  {t('console.plugins.publishedAt')}
                </p>
                <p className='mt-1 text-[12px]'>
                  {formatWhen(status.generation_published_at, locale)}
                </p>
              </div>
              <div className='rounded-sm border border-line px-3 py-2.5'>
                <p className='text-[10px] uppercase tracking-[0.12em] text-subtle'>
                  {t('console.plugins.databaseRevision')}
                </p>
                <p className='mt-1 truncate font-mono text-[11px]' title={status.database_revision}>
                  {status.database_revision || '—'}
                </p>
              </div>
            </div>

            {status.database_error ? (
              <div className='rounded-sm border border-danger/30 bg-danger-soft px-3 py-2 text-[11.5px] text-danger'>
                <p className='font-medium'>{t('console.plugins.databaseError')}</p>
                <p className='mt-1 break-words'>{status.database_error}</p>
              </div>
            ) : null}

            <section className='space-y-2 rounded-sm border border-line p-3'>
              <div className='flex items-center justify-between gap-2'>
                <h3 className='text-[12.5px] font-medium'>{t('console.plugins.lastRebuild')}</h3>
                <Badge variant={rebuildVariant(rebuild?.status)}>
                  {rebuild?.status || '—'}
                </Badge>
              </div>
              {rebuild ? (
                <div className='grid gap-2 text-[11.5px] sm:grid-cols-2'>
                  <div>
                    <span className='text-subtle'>{t('console.plugins.attemptedAt')}: </span>
                    <span>{formatWhen(rebuild.attempted_at, locale)}</span>
                  </div>
                  <div>
                    <span className='text-subtle'>{t('console.plugins.generation')}: </span>
                    <span className='font-mono'>{rebuild.generation ?? 0}</span>
                  </div>
                  <div>
                    <span className='text-subtle'>{t('console.plugins.pluginErrorCount')}: </span>
                    <span className='font-mono'>{rebuild.plugin_error_count ?? pluginErrors.length}</span>
                  </div>
                  {rebuild.database_revision ? (
                    <div>
                      <span className='text-subtle'>{t('console.plugins.databaseRevision')}: </span>
                      <span className='break-all font-mono'>{rebuild.database_revision}</span>
                    </div>
                  ) : null}
                  {rebuild.error ? (
                    <p className='whitespace-pre-wrap break-words text-danger sm:col-span-2'>
                      {rebuild.error}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </section>

            <section className='space-y-2 rounded-sm border border-line p-3'>
              <h3 className='text-[12.5px] font-medium'>{t('console.plugins.pluginErrors')}</h3>
              {pluginErrors.length === 0 ? (
                <p className='text-[11.5px] text-subtle'>{t('console.plugins.noPluginErrors')}</p>
              ) : (
                <div className='space-y-2'>
                  {pluginErrors.map(([key, message]) => (
                    <div key={key} className='rounded-sm border border-line-strong/60 px-3 py-2'>
                      <p className='font-mono text-[10.5px] text-muted'>{key}</p>
                      <p className='mt-1 whitespace-pre-wrap break-words text-[11.5px] text-danger'>
                        {message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : null}

        <DialogFooter>
          {status && !loading && !error ? (
            <Button type='button' variant='outline' size='sm' onClick={reloadStatus}>
              <RefreshCw className='size-3.5' />
              {t('common.refresh')}
            </Button>
          ) : null}
          <Button type='button' variant='outline' size='sm' onClick={props.onClose}>
            {t('common.close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
