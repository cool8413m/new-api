'use client'

import {
  DatabaseZap,
  FileWarning,
  Loader2,
  RefreshCw,
  ServerCog,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader } from '@/components/console/page-header'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { useRemote } from '@/lib/use-remote'

type LogFiles = {
  enabled: boolean
  log_dir?: string
  file_count?: number
  total_size?: number
}

export function MaintenancePage() {
  const { t } = useI18n()
  const logs = useRemote<LogFiles | null>('/api/performance/logs', null)
  const [date, setDate] = useState('')
  const [busy, setBusy] = useState('')
  const [clearLogsOpen, setClearLogsOpen] = useState(false)

  async function startCleanup() {
    if (!date) return
    const timestamp = Math.floor(new Date(`${date}T00:00:00`).getTime() / 1000)
    setBusy('cleanup')
    try {
      await api.post(`/api/system-task/log-cleanup?target_timestamp=${timestamp}`)
      toast.success(t('console.maintenance.cleanupStarted'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy('')
    }
  }

  async function run(action: 'disk_cache' | 'reset_stats' | 'gc') {
    setBusy(action)
    try {
      if (action === 'disk_cache') await api.delete('/api/performance/disk_cache')
      if (action === 'reset_stats') await api.post('/api/performance/reset_stats')
      if (action === 'gc') await api.post('/api/performance/gc')
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy('')
    }
  }

  async function clearLogs() {
    try {
      await api.delete('/api/performance/logs')
      toast.success(t('common.success'))
      logs.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.maintenance.title')}
        description={t('console.maintenance.subtitle')}
        actions={
          <Button variant='outline' size='sm' onClick={logs.refresh} disabled={logs.loading}>
            <RefreshCw className={logs.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
            {t('common.refresh')}
          </Button>
        }
      />

      <div className='grid gap-4 lg:grid-cols-2'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle className='flex items-center gap-2'>
                <DatabaseZap className='size-4 text-accent' />
                {t('console.maintenance.logCleanup')}
              </CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.maintenance.logCleanupHint')}</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className='space-y-3'>
              <div>
                <Label htmlFor='cleanup-date'>{t('console.maintenance.beforeDate')}</Label>
                <Input
                  id='cleanup-date'
                  type='date'
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                />
              </div>
              <Button size='sm' onClick={startCleanup} disabled={busy === 'cleanup' || !date}>
                {busy === 'cleanup' ? <Loader2 className='size-3.5 animate-spin' /> : <Trash2 className='size-3.5' />}
                {t('console.maintenance.startCleanup')}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle className='flex items-center gap-2'>
                <ServerCog className='size-4 text-accent' />
                {t('console.maintenance.performance')}
              </CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.maintenance.performanceHint')}</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className='flex flex-wrap gap-2'>
              <Button variant='outline' size='sm' onClick={() => run('disk_cache')} disabled={Boolean(busy)}>
                {t('console.maintenance.clearDiskCache')}
              </Button>
              <Button variant='outline' size='sm' onClick={() => run('reset_stats')} disabled={Boolean(busy)}>
                {t('console.maintenance.resetStats')}
              </Button>
              <Button variant='outline' size='sm' onClick={() => run('gc')} disabled={Boolean(busy)}>
                {t('console.maintenance.forceGc')}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle className='flex items-center gap-2'>
              <FileWarning className='size-4 text-accent' />
              {t('console.maintenance.logFiles')}
            </CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.maintenance.logFilesHint')}</p>
          </div>
          <div className='flex items-center gap-2'>
            {logs.data?.enabled ? (
              <Badge variant='outline'>
                {logs.data.file_count ?? 0} · {Math.round((logs.data.total_size ?? 0) / 1024)} KB
              </Badge>
            ) : null}
            <Button
              variant='outline'
              size='sm'
              className='text-danger'
              onClick={() => setClearLogsOpen(true)}
              disabled={!logs.data?.enabled}
            >
              <Trash2 className='size-3.5' />
              {t('common.delete')}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {logs.data?.enabled ? (
            <p className='font-mono text-[10.5px] text-subtle'>{logs.data.log_dir}</p>
          ) : (
            <p className='text-[11px] text-subtle'>{t('console.maintenance.noLogDir')}</p>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={clearLogsOpen}
        onOpenChange={setClearLogsOpen}
        title={t('console.maintenance.logFiles')}
        description={t('console.maintenance.clearLogsConfirm')}
        danger
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={clearLogs}
      />
    </div>
  )
}
