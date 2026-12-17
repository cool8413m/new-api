'use client'

import { RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/provider'
import { formatDate } from '@/lib/utils'
import { useRemote } from '@/lib/use-remote'

type StatusResponse = {
  version?: string
  start_time?: number
}

export function MaintenancePanel() {
  const { t, locale } = useI18n()
  const status = useRemote<StatusResponse>('/api/status', {})

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <p className='text-[11px] leading-5 text-muted'>
          {t('Runtime version and start time reported by the gateway. Update checks are not available in this console yet.')}
        </p>
        <Button variant='outline' size='sm' onClick={status.refresh} disabled={status.loading}>
          <RefreshCw className={status.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
          {t('common.refresh')}
        </Button>
      </div>
      <div className='grid gap-3 sm:grid-cols-2'>
        <div className='rounded-sm border border-line bg-canvas/30 px-3 py-2.5'>
          <p className='text-[10px] uppercase tracking-[0.12em] text-subtle'>{t('common.version')}</p>
          <p className='mt-1 break-all font-mono text-[13px]'>{status.data.version || '—'}</p>
        </div>
        <div className='rounded-sm border border-line bg-canvas/30 px-3 py-2.5'>
          <p className='text-[10px] uppercase tracking-[0.12em] text-subtle'>{t('Started at')}</p>
          <p className='mt-1 text-[13px]'>
            {status.data.start_time ? formatDate(status.data.start_time * 1000, locale) : '—'}
          </p>
        </div>
      </div>
    </div>
  )
}
