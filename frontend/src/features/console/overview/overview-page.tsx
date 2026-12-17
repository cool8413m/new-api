'use client'

import {
  Activity,
  ArrowUpRight,
  CircleDollarSign,
  Cpu,
  RefreshCw,
  ScrollText,
  Ticket,
  Users,
  Zap,
} from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'

import { AreaChart } from '@/components/charts/area-chart'
import { ConsolePageHeader, StatCard } from '@/components/console/page-header'
import { StatusDot } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import {
  aggregateDays,
  aggregateModels,
  formatDayLabel,
  quotaToUsd,
  sharePercent,
  sumTotals,
} from '@/features/console/analytics/analytics-data'
import { useQuotaPerUnit, useQuotaRows } from '@/features/console/analytics/analytics-hooks'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { formatCompactNumber, formatCurrency, formatNumber } from '@/lib/utils'
import { useRemote } from '@/lib/use-remote'

type LogRecord = {
  id: number
  created_at: number
  model_name: string
  token_name: string
  prompt_tokens: number
  completion_tokens: number
  quota: number
  use_time: number
  type: number
}

type LogPage = { items: LogRecord[]; total: number }

export function ConsoleOverviewPage(props: { locale: Locale }) {
  const { t, locale } = useI18n()
  const [days, setDays] = useState(30)
  const { rows, loading, refresh, demo } = useQuotaRows(days)
  const quotaPerUnit = useQuotaPerUnit()
  const self = useRemote<{ quota?: number; used_quota?: number }>('/api/user/self', {})
  const recent = useRemote<LogPage>('/api/log/self?p=1&size=6', { items: [], total: 0 })

  const models = useMemo(() => aggregateModels(rows), [rows])
  const daily = useMemo(() => aggregateDays(rows, days), [rows, days])
  const totals = useMemo(() => sumTotals(models), [models])
  const hasData = rows.length > 0
  const rangeKey =
    days === 7
      ? 'rankings.period7d'
      : days === 30
        ? 'rankings.period30d'
        : 'rankings.period90d'

  const logs = useMemo(
    () => (Array.isArray(recent.data.items) ? recent.data.items : []),
    [recent.data.items]
  )

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.overview')}
        title={t('console.overview.title')}
        description={t('console.overview.subtitle')}
        actions={
          <>
            <Select value={String(days)} onValueChange={(value) => setDays(Number(value))}>
              <SelectTrigger className='h-9 w-[130px] bg-surface text-[12px]'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='7'>{t('rankings.period7d')}</SelectItem>
                <SelectItem value='30'>{t('rankings.period30d')}</SelectItem>
                <SelectItem value='90'>{t('rankings.period90d')}</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant='outline'
              size='sm'
              onClick={() => {
                refresh()
                self.refresh()
                recent.refresh()
              }}
              disabled={loading}
            >
              <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              {t('common.refresh')}
            </Button>
          </>
        }
      />

      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          label={t('console.overview.requests')}
          value={formatNumber(totals.requests, locale)}
          hint={t(rangeKey)}
          icon={<Activity className='size-4' />}
        />
        <StatCard
          label={t('console.overview.tokens')}
          value={formatCompactNumber(totals.tokens, locale)}
          hint={demo ? 'demo' : t(rangeKey)}
          icon={<Cpu className='size-4' />}
        />
        <StatCard
          label={t('console.overview.quota')}
          value={formatCurrency(quotaToUsd(totals.quota, quotaPerUnit), 'USD', locale)}
          hint={t('console.analytics.cost')}
          icon={<CircleDollarSign className='size-4' />}
        />
        <StatCard
          label={t('console.wallet.balance')}
          value={formatCurrency(
            (self.data.quota ?? 0) / quotaPerUnit,
            'USD',
            locale
          )}
          icon={<Users className='size-4' />}
        />
      </div>

      <div className='mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.overview.traffic')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.analytics.volumeDesc')}</p>
            </div>
          </CardHeader>
          <CardContent>
            {hasData ? (
              <div className='h-[240px] w-full'>
                <AreaChart
                  data={daily.map((point, index) => ({
                    label:
                      index % Math.max(1, Math.ceil(daily.length / 7)) === 0
                        ? formatDayLabel(point.ts, locale)
                        : '',
                    value: point.requests,
                  }))}
                  valueFormatter={(value) => formatCompactNumber(value, locale)}
                />
              </div>
            ) : (
              <div className='grid h-[240px] place-items-center rounded-sm border border-dashed border-line text-[11px] text-subtle'>
                {t('console.analytics.noData')}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.overview.spendByModel')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.analytics.modelMixDesc')}</p>
            </div>
          </CardHeader>
          <CardContent>
            {hasData ? (
              <div className='space-y-3'>
                {models.slice(0, 5).map((model) => {
                  const share = sharePercent(model.quota, totals.quota)
                  return (
                    <div key={model.name}>
                      <div className='flex items-center justify-between gap-3 text-[11px]'>
                        <span className='truncate text-muted'>{model.name}</span>
                        <span className='font-mono tnum'>
                          {formatCurrency(quotaToUsd(model.quota, quotaPerUnit), 'USD', locale)}
                        </span>
                      </div>
                      <div className='mt-1.5 h-1.5 overflow-hidden rounded-full bg-line'>
                        <div
                          className='h-full rounded-full bg-accent/70'
                          style={{ width: `${Math.min(100, Math.max(2, share))}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className='grid h-[180px] place-items-center rounded-sm border border-dashed border-line text-[11px] text-subtle'>
                {t('console.analytics.noData')}
              </div>
            )}
            <div className='mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4'>
              <Link
                href={localePath(props.locale, '/console/channels')}
                className='rounded-[6px] border border-line px-3 py-2 text-center text-[10px] text-muted transition-colors hover:border-accent/30 hover:text-ink'
              >
                {t('console.overview.manageChannels')}
              </Link>
              <Link
                href={localePath(props.locale, '/console/logs')}
                className='rounded-[6px] border border-line px-3 py-2 text-center text-[10px] text-muted transition-colors hover:border-accent/30 hover:text-ink'
              >
                {t('console.overview.viewLogs')}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className='mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.overview.recent')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.overview.recentHint')}</p>
            </div>
            <Link
              href={localePath(props.locale, '/console/logs')}
              className='inline-flex items-center gap-1 text-[10px] text-accent hover:underline'
            >
              {t('common.view')}
              <ArrowUpRight className='size-3' />
            </Link>
          </CardHeader>
          <CardContent className='p-0'>
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='pl-5'>{t('common.requestId')}</TableHead>
                  <TableHead>{t('common.model')}</TableHead>
                  <TableHead className='text-right'>{t('common.tokens')}</TableHead>
                  <TableHead className='text-right'>{t('console.logs.cost')}</TableHead>
                  <TableHead className='text-right'>{t('console.logs.latency')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className='py-10 text-center text-[11px] text-subtle'>
                      {t('console.overview.noRecent')}
                    </TableCell>
                  </TableRow>
                ) : (
                  logs.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell className='pl-5 font-mono text-[10px] text-muted'>#{row.id}</TableCell>
                      <TableCell>
                        <div className='flex items-center gap-2'>
                          <StatusDot tone={row.type === 2 ? 'success' : 'danger'} />
                          <span className='text-[12px]'>{row.model_name || '—'}</span>
                        </div>
                      </TableCell>
                      <TableCell className='text-right font-mono text-[11px] tnum'>
                        {formatNumber((row.prompt_tokens || 0) + (row.completion_tokens || 0), locale)}
                      </TableCell>
                      <TableCell className='text-right font-mono text-[11px] tnum'>
                        {formatCurrency(quotaToUsd(row.quota || 0, quotaPerUnit), 'USD', locale)}
                      </TableCell>
                      <TableCell className='text-right font-mono text-[11px] text-muted tnum'>
                        {row.use_time ? `${row.use_time.toFixed(2)} s` : '—'}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('console.overview.quickActions')}</CardTitle>
          </CardHeader>
          <CardContent className='grid grid-cols-2 gap-2'>
            <QuickAction icon={<Zap />} label={t('console.overview.createKey')} href={localePath(props.locale, '/console/keys')} />
            <QuickAction icon={<ScrollText />} label={t('console.overview.viewLogs')} href={localePath(props.locale, '/console/logs')} />
            <QuickAction icon={<Ticket />} label={t('console.nav.redemption')} href={localePath(props.locale, '/console/redemption')} />
            <QuickAction icon={<Users />} label={t('console.nav.users')} href={localePath(props.locale, '/console/users')} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function QuickAction(props: { icon: React.ReactElement; label: string; href: string }) {
  return (
    <Link
      href={props.href}
      className='group flex flex-col gap-2 rounded-[6px] border border-line bg-canvas/40 p-3 text-[10.5px] text-muted transition-colors hover:border-accent/30 hover:text-ink'
    >
      <span className='text-subtle transition-colors group-hover:text-accent [&_svg]:size-4'>
        {props.icon}
      </span>
      {props.label}
    </Link>
  )
}
