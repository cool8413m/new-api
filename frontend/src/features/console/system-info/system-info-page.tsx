'use client'

import { RefreshCw, ServerCog, Trash2 } from 'lucide-react'
import { useMemo } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, StatCard } from '@/components/console/page-header'
import { StatusDot } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { useRemote } from '@/lib/use-remote'

type SystemInstance = {
  node_name: string
  status: string
  started_at: number
  last_seen_at: number
  info?: Record<string, unknown> | null
}

type PublicStatus = {
  version?: string
  start_time?: number
}

function instanceExtra(instance: SystemInstance) {
  const info = instance.info
  if (!info || typeof info !== 'object') return {}
  const extra = (info as { extra?: unknown }).extra
  if (!extra || typeof extra !== 'object') return {}
  const record = extra as Record<string, unknown>
  return {
    region: typeof record.region === 'string' ? record.region : '',
    zone: typeof record.zone === 'string' ? record.zone : '',
  }
}

export function SystemInfoPage() {
  const { t, locale } = useI18n()
  const instances = useRemote<SystemInstance[]>('/api/system-info/instances', [])
  const status = useRemote<PublicStatus>('/api/status', {})

  const online = useMemo(
    () => instances.data.filter((instance) => instance.status === 'online').length,
    [instances.data]
  )

  async function cleanupStale() {
    try {
      const result = await api.delete<{ deleted_count: number }>('/api/system-info/stale-instances')
      toast.success(`${t('console.systemInfo.cleaned')} ${result?.deleted_count ?? 0}`)
      instances.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.nav.systemInfo')}
        description={t('console.systemInfo.subtitle')}
        actions={
          <>
            <Button variant='outline' size='sm' onClick={instances.refresh} disabled={instances.loading}>
              <RefreshCw className={instances.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              {t('common.refresh')}
            </Button>
            <Button variant='outline' size='sm' onClick={cleanupStale}>
              <Trash2 className='size-3.5' />
              {t('console.systemInfo.cleanStale')}
            </Button>
          </>
        }
      />

      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          label={t('common.version')}
          value={status.data.version ?? '—'}
          icon={<ServerCog className='size-4' />}
        />
        <StatCard label={t('console.systemInfo.instances')} value={String(instances.data.length)} />
        <StatCard label={t('console.systemInfo.online')} value={String(online)} />
        <StatCard
          label={t('console.systemInfo.startedAt')}
          value={status.data.start_time ? formatDate(status.data.start_time * 1000, locale) : '—'}
        />
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.systemInfo.instances')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.systemInfo.instancesHint')}</p>
          </div>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.systemInfo.node')}</TableHead>
                <TableHead>{t('common.status')}</TableHead>
                <TableHead>{t('console.systemInfo.region')}</TableHead>
                <TableHead>{t('console.systemInfo.zone')}</TableHead>
                <TableHead className='hidden md:table-cell'>{t('console.systemInfo.startedAt')}</TableHead>
                <TableHead className='text-right'>{t('console.systemInfo.lastSeen')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {instances.data.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className='py-10 text-center text-[11px] text-subtle'>
                    {instances.loading ? t('common.loading') : t('console.systemInfo.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                instances.data.map((instance) => (
                  <TableRow key={instance.node_name}>
                    <TableCell className='pl-5 font-mono text-[11px]'>{instance.node_name}</TableCell>
                    <TableCell>
                      <span className='inline-flex items-center gap-1.5 text-[10.5px] text-muted'>
                        <StatusDot tone={instance.status === 'online' ? 'success' : 'warning'} />
                        {instance.status}
                      </span>
                    </TableCell>
                    <TableCell className='text-[10.5px] text-subtle'>
                      {instanceExtra(instance).region || '-'}
                    </TableCell>
                    <TableCell className='text-[10.5px] text-subtle'>
                      {instanceExtra(instance).zone || '-'}
                    </TableCell>
                    <TableCell className='hidden text-[10.5px] text-subtle md:table-cell'>
                      {instance.started_at ? formatDate(instance.started_at * 1000, locale) : '—'}
                    </TableCell>
                    <TableCell className='text-right text-[10.5px] text-subtle'>
                      {instance.last_seen_at ? formatDate(instance.last_seen_at * 1000, locale) : '—'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
