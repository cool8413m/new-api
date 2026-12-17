'use client'

import { Activity, RefreshCw } from 'lucide-react'

import { ConsolePageHeader, StatCard } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { toBcp47, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { useRemote } from '@/lib/use-remote'
import { formatDate, formatNumber } from '@/lib/utils'

type PerfPoint = {
  bucket_ts: number
  requests: number
  success_rate: number
  avg_latency_ms: number
  avg_ttft_ms: number
}

type HealthState = {
  channel_id: number
  consecutive_failures: number
  cooldown_until: number
  last_http_status: number
  last_failure_at: number
}

type Overview = {
  generated_at: number
  system: {
    version: string
    start_time: number
    cpu_usage: number
    memory_usage: number
    disk_usage: number
    cpu_overloaded: boolean
    memory_overloaded: boolean
    disk_overloaded: boolean
    goroutines: number
    alloc_bytes: number
    num_gc: number
  }
  nodes: { total: number; online: number }
  queue: {
    unfinished_tasks: number
    oldest_task_age_sec: number
    system_pending: number
    system_running: number
    transfer_pending: number
    transfer_failed: number
    task_failure_total: number
  }
  storage: { assets: number; total_size: number; backends: number; routes: number }
  failures: { total: number; unknown: number; top: Array<{ code: string; count: number }> }
  health: HealthState[]
  perf: PerfPoint[]
}

const emptyOverview: Overview = {
  generated_at: 0,
  system: {
    version: '',
    start_time: 0,
    cpu_usage: 0,
    memory_usage: 0,
    disk_usage: 0,
    cpu_overloaded: false,
    memory_overloaded: false,
    disk_overloaded: false,
    goroutines: 0,
    alloc_bytes: 0,
    num_gc: 0,
  },
  nodes: { total: 0, online: 0 },
  queue: {
    unfinished_tasks: 0,
    oldest_task_age_sec: 0,
    system_pending: 0,
    system_running: 0,
    transfer_pending: 0,
    transfer_failed: 0,
    task_failure_total: 0,
  },
  storage: { assets: 0, total_size: 0, backends: 0, routes: 0 },
  failures: { total: 0, unknown: 0, top: [] },
  health: [],
  perf: [],
}

function formatBytes(value: number) {
  if (!value) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let size = value
  let idx = 0
  while (size >= 1024 && idx < units.length - 1) {
    size /= 1024
    idx++
  }
  return `${size.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`
}

function formatPercent(value: number) {
  return `${value.toFixed(1)}%`
}

function formatDuration(seconds: number) {
  if (seconds <= 0) return '0s'
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`
}

function RequestBars(props: { points: PerfPoint[]; emptyLabel: string }) {
  const max = Math.max(1, ...props.points.map((point) => point.requests))
  if (props.points.length === 0) {
    return <div className='grid h-36 place-items-center text-[11px] text-subtle'>{props.emptyLabel}</div>
  }
  return (
    <div className='flex h-36 items-end gap-1'>
      {props.points.map((point) => (
        <div
          key={point.bucket_ts}
          className='group relative flex h-full flex-1 flex-col justify-end'
          title={`${point.bucket_ts}: ${point.requests}`}
        >
          <div
            className='w-full rounded-t-[2px] bg-accent/75 transition-colors group-hover:bg-accent'
            style={{ height: `${Math.max(2, (point.requests / max) * 100)}%` }}
          />
        </div>
      ))}
    </div>
  )
}

function SuccessLine(props: { points: PerfPoint[]; emptyLabel: string }) {
  if (props.points.length === 0) {
    return <div className='grid h-36 place-items-center text-[11px] text-subtle'>{props.emptyLabel}</div>
  }
  const width = 600
  const height = 144
  const pad = 8
  const max = 100
  const step = props.points.length > 1 ? (width - pad * 2) / (props.points.length - 1) : 0
  const coords = props.points
    .map((point, index) => {
      const x = pad + index * step
      const y = height - pad - (Math.min(max, Math.max(0, point.success_rate)) / max) * (height - pad * 2)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  return (
    <svg viewBox={`0 0 ${width} ${height}`} className='h-36 w-full' role='img' aria-label='Success rate'>
      <line x1={pad} y1={height - pad} x2={width - pad} y2={height - pad} stroke='currentColor' className='text-line' />
      <line x1={pad} y1={pad} x2={width - pad} y2={pad} stroke='currentColor' className='text-line/50' strokeDasharray='3 4' />
      <polyline fill='none' stroke='var(--accent)' strokeWidth='2.5' points={coords} />
      {props.points.map((point, index) => {
        const x = pad + index * step
        const y = height - pad - (Math.min(max, Math.max(0, point.success_rate)) / max) * (height - pad * 2)
        return (
          <circle key={point.bucket_ts} cx={x} cy={y} r='2.5' fill='var(--accent)'>
            <title>{`${point.bucket_ts}: ${point.success_rate.toFixed(1)}%`}</title>
          </circle>
        )
      })}
    </svg>
  )
}

export function MonitorPage(props: { locale: Locale }) {
  const { t } = useI18n()
  const locale = toBcp47(props.locale)
  const remote = useRemote<Overview>('/api/custom/monitor/overview', emptyOverview)
  const data = remote.data
  const system = data.system ?? emptyOverview.system
  const perf = Array.isArray(data.perf) ? data.perf : []
  const failures = data.failures ?? emptyOverview.failures
  const failuresTop = Array.isArray(failures.top) ? failures.top : []
  const health = Array.isArray(data.health) ? data.health : []
  const latestPerf = perf[perf.length - 1]
  const maxFailure = Math.max(1, ...failuresTop.map((item) => item.count))

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.monitor.title')}
        description={t('console.monitor.subtitle')}
        actions={
          <Button variant='outline' size='sm' onClick={remote.refresh} disabled={remote.loading}>
            <RefreshCw className={remote.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
            {t('common.refresh')}
          </Button>
        }
      />

      {remote.error ? (
        <div className='mb-4 rounded-sm border border-danger/25 bg-danger-soft px-3 py-2 text-[11.5px] text-danger'>
          {remote.error}
        </div>
      ) : null}

      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          label={t('console.monitor.stats.cpu')}
          value={formatPercent(system.cpu_usage)}
          hint={system.cpu_overloaded ? t('console.monitor.overloaded') : undefined}
          icon={<Activity className='size-4' />}
        />
        <StatCard
          label={t('console.monitor.stats.memory')}
          value={formatPercent(system.memory_usage)}
          hint={system.memory_overloaded ? t('console.monitor.overloaded') : undefined}
        />
        <StatCard
          label={t('console.monitor.stats.disk')}
          value={formatPercent(system.disk_usage)}
          hint={system.disk_overloaded ? t('console.monitor.overloaded') : undefined}
        />
        <StatCard
          label={t('console.monitor.stats.goroutines')}
          value={formatNumber(system.goroutines, locale)}
          hint={`v${system.version}`}
        />
        <StatCard
          label={t('console.monitor.stats.nodes')}
          value={`${data.nodes.online}/${data.nodes.total}`}
        />
        <StatCard
          label={t('console.monitor.stats.unfinishedTasks')}
          value={formatNumber(data.queue.unfinished_tasks, locale)}
          hint={`${t('console.monitor.stats.oldestTask')} ${formatDuration(data.queue.oldest_task_age_sec)}`}
        />
        <StatCard
          label={t('console.monitor.stats.systemQueue')}
          value={`${data.queue.system_pending}/${data.queue.system_running}`}
          hint={t('console.monitor.stats.pendingRunning')}
        />
        <StatCard
          label={t('console.monitor.stats.storage')}
          value={formatBytes(data.storage.total_size)}
          hint={`${formatNumber(data.storage.assets, locale)} ${t('console.monitor.stats.files')}`}
        />
      </div>

      <div className='mt-4 grid gap-4 xl:grid-cols-2'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.monitor.charts.requests')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>
                {t('console.monitor.charts.requestsHint')}
              </p>
            </div>
            {latestPerf ? <Badge variant='outline'>{formatNumber(latestPerf.requests, locale)} / h</Badge> : null}
          </CardHeader>
          <CardContent>
            <RequestBars points={perf} emptyLabel={t('console.monitor.charts.empty')} />
            {perf.length > 0 ? (
              <div className='mt-2 flex justify-between text-[10px] text-subtle'>
                <span>{formatDate(perf[0].bucket_ts * 1000, locale)}</span>
                <span>{formatDate(perf[perf.length - 1].bucket_ts * 1000, locale)}</span>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.monitor.charts.success')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.monitor.charts.successHint')}</p>
            </div>
            {latestPerf ? (
              <Badge variant={latestPerf.success_rate >= 95 ? 'success' : latestPerf.success_rate >= 80 ? 'warning' : 'danger'}>
                {formatPercent(latestPerf.success_rate)}
              </Badge>
            ) : null}
          </CardHeader>
          <CardContent>
            <SuccessLine points={perf} emptyLabel={t('console.monitor.charts.empty')} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.monitor.charts.failures')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.monitor.charts.failuresHint')}</p>
            </div>
            <Badge variant='outline'>{formatNumber(failures.total, locale)}</Badge>
          </CardHeader>
          <CardContent className='space-y-2.5'>
            {failuresTop.length === 0 ? (
              <div className='grid h-32 place-items-center text-[11px] text-subtle'>
                {t('console.monitor.charts.noFailures')}
              </div>
            ) : (
              failuresTop.map((item) => (
                <div key={item.code}>
                  <div className='mb-1 flex items-center justify-between gap-2 text-[10.5px]'>
                    <span className='truncate font-mono text-muted'>{item.code}</span>
                    <span className='font-mono text-ink'>{formatNumber(item.count, locale)}</span>
                  </div>
                  <div className='h-1.5 overflow-hidden rounded-full bg-ink/[0.06]'>
                    <div
                      className='h-full rounded-full bg-danger/75'
                      style={{ width: `${Math.max(2, (item.count / maxFailure) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.monitor.health.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.monitor.health.description')}</p>
            </div>
          </CardHeader>
          <CardContent className='p-0'>
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='pl-5'>{t('console.monitor.health.channel')}</TableHead>
                  <TableHead>{t('console.monitor.health.failures')}</TableHead>
                  <TableHead>{t('console.monitor.health.lastStatus')}</TableHead>
                  <TableHead className='text-right'>{t('console.monitor.health.cooldown')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {health.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className='py-8 text-center text-[11px] text-subtle'>
                      {t('console.monitor.health.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  health.map((item) => (
                    <TableRow key={item.channel_id}>
                      <TableCell className='pl-5 font-mono text-[11px]'>#{item.channel_id}</TableCell>
                      <TableCell className='font-mono text-[11px]'>{item.consecutive_failures}</TableCell>
                      <TableCell className='font-mono text-[11px]'>{item.last_http_status || '-'}</TableCell>
                      <TableCell className='text-right text-[10.5px] text-subtle'>
                        {item.cooldown_until > 0 ? formatDate(item.cooldown_until * 1000, locale) : '-'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
