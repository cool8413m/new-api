'use client'

import { ChartArea, ChartColumn, ChartPie, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'

import { DonutChart } from '@/components/charts/donut-chart'
import { MultiSeriesChart } from '@/components/charts/multi-series-chart'
import { ConsolePageHeader, EmptyPanel } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useI18n } from '@/i18n/provider'
import { formatCompactNumber, formatCurrency, formatNumber } from '@/lib/utils'

import {
  aggregateModels,
  buildDailySeries,
  formatDayLabel,
  quotaToUsd,
  sharePercent,
  sumTotals,
} from './analytics-data'
import { useQuotaRows, useQuotaPerUnit } from './analytics-hooks'
import { RangeSelect, SERIES_COLORS } from './analytics-ui'

type ChartMode = 'bar' | 'area'

function RankingList(props: {
  items: Array<{ name: string; value: number; color: string }>
  locale: string
}) {
  const max = Math.max(...props.items.map((item) => item.value), 1)
  return (
    <div className='space-y-2.5'>
      {props.items.map((item, index) => (
        <div key={item.name} className='flex items-center gap-3'>
          <span className='w-4 shrink-0 font-mono text-[10px] text-subtle'>
            {String(index + 1).padStart(2, '0')}
          </span>
          <div className='min-w-0 flex-1'>
            <div className='flex items-baseline justify-between gap-3 text-[10.5px]'>
              <span className='truncate text-muted'>{item.name}</span>
              <span className='shrink-0 font-mono text-ink'>{formatNumber(item.value, props.locale)}</span>
            </div>
            <div className='mt-1 h-1.5 overflow-hidden rounded-full bg-line'>
              <div
                className='h-full rounded-full'
                style={{
                  width: `${Math.max(2, (item.value / max) * 100)}%`,
                  background: item.color,
                }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function AnalyticsModels() {
  const { t, locale } = useI18n()
  const [days, setDays] = useState(30)
  const [mode, setMode] = useState<ChartMode>('bar')
  const { rows, loading, error, refresh, demo } = useQuotaRows(days)
  const quotaPerUnit = useQuotaPerUnit()

  const models = useMemo(() => aggregateModels(rows), [rows])
  const totals = useMemo(() => sumTotals(models), [models])
  const hasData = rows.length > 0

  const consumption = useMemo(
    () => buildDailySeries(rows, days, 'quota', { limit: 6, otherLabel: t('console.analytics.other') }),
    [rows, days, t]
  )
  const calls = useMemo(
    () => buildDailySeries(rows, days, 'count', { limit: 6, otherLabel: t('console.analytics.other') }),
    [rows, days, t]
  )

  const daysLabels = useMemo(
    () =>
      consumption.days.map((ts, index) =>
        index % Math.max(1, Math.ceil(consumption.days.length / 7)) === 0
          ? formatDayLabel(ts, locale)
          : ''
      ),
    [consumption.days, locale]
  )

  const consumptionSeries = consumption.series.map((series, index) => ({
    name: series.name,
    color: SERIES_COLORS[index % SERIES_COLORS.length],
    values: series.values.map((value) => quotaToUsd(value, quotaPerUnit)),
  }))
  const callSeries = calls.series.map((series, index) => ({
    name: series.name,
    color: SERIES_COLORS[index % SERIES_COLORS.length],
    values: series.values,
  }))

  const topCalls = [...models].sort((a, b) => b.requests - a.requests).slice(0, 6)
  const otherCalls = models
    .slice()
    .sort((a, b) => b.requests - a.requests)
    .slice(6)
    .reduce((sum, model) => sum + model.requests, 0)
  const donutData = [
    ...topCalls.map((model, index) => ({
      name: model.name,
      value: model.requests,
      color: SERIES_COLORS[index % SERIES_COLORS.length],
    })),
    ...(otherCalls > 0
      ? [
          {
            name: t('console.analytics.other'),
            value: otherCalls,
            color: SERIES_COLORS[SERIES_COLORS.length - 1],
          },
        ]
      : []),
  ]
  const ranking = donutData
  const formatCost = (value: number) => `$${formatCompactNumber(value, locale)}`

  if (error) {
    return (
      <div>
        <ConsolePageHeader
          eyebrow={t('console.nav.dashboard')}
          title={t('console.analytics.tabs.models')}
          description={t('console.analytics.modelsDesc')}
          actions={
            <Button variant='outline' size='sm' onClick={refresh}>
              {t('common.retry')}
            </Button>
          }
        />
        <EmptyPanel title={t('console.analytics.error')} description={error} />
      </div>
    )
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.dashboard')}
        title={t('console.analytics.tabs.models')}
        description={t('console.analytics.modelsDesc')}
        actions={
          <>
            <RangeSelect value={days} onChange={setDays} />
            <Button variant='outline' size='sm' onClick={refresh} disabled={loading}>
              <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              {t('common.refresh')}
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t('console.analytics.consumption')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>
              {t('common.total')}:{' '}
              <span className='font-mono text-ink'>
                {formatCurrency(quotaToUsd(totals.quota, quotaPerUnit), 'USD', locale)}
              </span>
            </p>
          </div>
          <div className='flex items-center gap-2'>
            {demo ? <Badge variant='outline'>demo</Badge> : null}
            <Tabs value={mode} onValueChange={(value) => setMode(value as ChartMode)}>
              <TabsList>
                <TabsTrigger value='bar' className='gap-1.5'>
                  <ChartColumn className='size-3' />
                  {t('console.analytics.barChart')}
                </TabsTrigger>
                <TabsTrigger value='area' className='gap-1.5'>
                  <ChartArea className='size-3' />
                  {t('console.analytics.areaChart')}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </CardHeader>
        <CardContent>
          {hasData ? (
            <MultiSeriesChart
              labels={daysLabels}
              series={consumptionSeries}
              mode={mode}
              valueFormatter={formatCost}
            />
          ) : (
            <div className='grid h-[240px] place-items-center rounded-sm border border-dashed border-line text-[11px] text-subtle'>
              {t('console.analytics.noData')}
            </div>
          )}
        </CardContent>
      </Card>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.analytics.callAnalytics')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>
              {t('common.total')}:{' '}
              <span className='font-mono text-ink'>{formatNumber(totals.requests, locale)}</span>
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <p className='text-[9px] uppercase tracking-[0.12em] text-subtle'>
            {t('console.analytics.callTrend')}
          </p>
          {hasData ? (
            <MultiSeriesChart
              labels={daysLabels}
              series={callSeries}
              mode='area'
              valueFormatter={(value) => formatCompactNumber(value, locale)}
            />
          ) : (
            <div className='mt-2 grid h-[240px] place-items-center rounded-sm border border-dashed border-line text-[11px] text-subtle'>
              {t('console.analytics.noData')}
            </div>
          )}

          <div className='mt-6 grid gap-6 border-t border-line/70 pt-5 lg:grid-cols-2'>
            <div>
              <p className='mb-3 flex items-center gap-1.5 text-[9px] uppercase tracking-[0.12em] text-subtle'>
                <ChartPie className='size-3' />
                {t('console.analytics.callDistribution')}
              </p>
              {hasData ? (
                <DonutChart
                  data={donutData}
                  centerLabel={t('common.requests')}
                  centerValue={formatCompactNumber(totals.requests, locale)}
                  valueFormatter={(value) => formatNumber(value, locale)}
                />
              ) : (
                <div className='grid h-[190px] place-items-center rounded-sm border border-dashed border-line text-[11px] text-subtle'>
                  {t('console.analytics.noData')}
                </div>
              )}
            </div>
            <div>
              <p className='mb-3 text-[9px] uppercase tracking-[0.12em] text-subtle'>
                {t('console.analytics.callRanking')}
              </p>
              {hasData ? (
                <RankingList items={ranking} locale={locale} />
              ) : (
                <div className='grid h-[190px] place-items-center rounded-sm border border-dashed border-line text-[11px] text-subtle'>
                  {t('console.analytics.noData')}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.analytics.topModels')}</CardTitle>
          </div>
          <div className='flex items-center gap-3 text-[10px] text-subtle'>
            <span>
              {t('common.requests')} {formatNumber(totals.requests, locale)}
            </span>
            <span>
              {t('common.tokens')} {formatCompactNumber(totals.tokens, locale)}
            </span>
            <span>
              {t('console.analytics.cost')}{' '}
              {formatCurrency(quotaToUsd(totals.quota, quotaPerUnit), 'USD', locale)}
            </span>
          </div>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('common.model')}</TableHead>
                <TableHead className='text-right'>{t('common.requests')}</TableHead>
                <TableHead className='hidden text-right md:table-cell'>{t('common.tokens')}</TableHead>
                <TableHead className='text-right'>{t('console.analytics.share')}</TableHead>
                <TableHead className='text-right'>{t('console.analytics.cost')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {models.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className='py-10 text-center text-[11px] text-subtle'>
                    {t('console.analytics.noData')}
                  </TableCell>
                </TableRow>
              ) : (
                models.map((model) => (
                  <TableRow key={model.name}>
                    <TableCell className='pl-5 text-[12px] font-medium'>{model.name}</TableCell>
                    <TableCell className='text-right font-mono text-[11px] tnum'>
                      {formatNumber(model.requests, locale)}
                    </TableCell>
                    <TableCell className='hidden text-right font-mono text-[11px] tnum md:table-cell'>
                      {formatCompactNumber(model.tokens, locale)}
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='flex items-center justify-end gap-2'>
                        <div className='hidden h-1.5 w-20 overflow-hidden rounded-full bg-line sm:block'>
                          <div
                            className='h-full rounded-full bg-accent'
                            style={{ width: `${Math.min(100, sharePercent(model.quota, totals.quota) * 2.4)}%` }}
                          />
                        </div>
                        <span className='font-mono text-[10px]'>
                          {sharePercent(model.quota, totals.quota).toFixed(1)}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className='text-right font-mono text-[11px] tnum'>
                      {formatCurrency(quotaToUsd(model.quota, quotaPerUnit), 'USD', locale)}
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
