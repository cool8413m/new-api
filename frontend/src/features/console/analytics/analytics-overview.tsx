'use client'

import { Activity, Cpu, Gauge, PieChart, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'

import { AreaChart } from '@/components/charts/area-chart'
import { ConsolePageHeader, EmptyPanel, StatCard } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useI18n } from '@/i18n/provider'
import {
  formatCompactNumber,
  formatCurrency,
  formatNumber,
} from '@/lib/utils'

import {
  aggregateDays,
  aggregateModels,
  formatDayLabel,
  quotaToUsd,
  sharePercent,
  sumTotals,
  toNumber,
} from './analytics-data'
import { useQuotaRows, useQuotaPerUnit } from './analytics-hooks'
import { RangeSelect, ShareBars } from './analytics-ui'

export function AnalyticsOverview() {
  const { t, locale } = useI18n()
  const [days, setDays] = useState(30)
  const { rows, loading, error, refresh, demo } = useQuotaRows(days)
  const quotaPerUnit = useQuotaPerUnit()

  const models = useMemo(() => aggregateModels(rows), [rows])
  const daily = useMemo(() => aggregateDays(rows, days), [rows, days])
  const totals = useMemo(
    () => sumTotals(models),
    [models]
  )
  const cacheRead = useMemo(
    () => rows.reduce((sum, row) => sum + toNumber(row.cache_read_tokens), 0),
    [rows]
  )
  const cacheRate =
    cacheRead + totals.tokens > 0 ? (cacheRead / (cacheRead + totals.tokens)) * 100 : 0
  const cost = quotaToUsd(totals.quota, quotaPerUnit)
  const hasData = rows.length > 0
  const rangeKey =
    days === 7
      ? 'rankings.period7d'
      : days === 30
        ? 'rankings.period30d'
        : 'rankings.period90d'

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.dashboard')}
        title={t('console.analytics.tabs.overview')}
        description={t('console.analytics.overviewDesc')}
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

      {error ? (
        <EmptyPanel
          title={t('console.analytics.error')}
          description={error}
          action={
            <Button variant='outline' size='sm' onClick={refresh}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : (
        <>
          <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
            <StatCard
              label={t('common.requests')}
              value={formatNumber(totals.requests, locale)}
              hint={t(rangeKey)}
              icon={<Activity className='size-4' />}
            />
            <StatCard
              label={t('common.tokens')}
              value={formatCompactNumber(totals.tokens, locale)}
              hint={`${t('console.analytics.cacheRead')} ${formatCompactNumber(cacheRead, locale)}`}
              icon={<Cpu className='size-4' />}
            />
            <StatCard
              label={t('console.analytics.cost')}
              value={formatCurrency(cost, 'USD', locale)}
              icon={<Gauge className='size-4' />}
            />
            <StatCard
              label={t('console.analytics.cacheHit')}
              value={`${cacheRate.toFixed(1)}%`}
              icon={<PieChart className='size-4' />}
            />
          </div>

          <div className='mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]'>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t('console.analytics.volume')}</CardTitle>
                  <p className='mt-1 text-[11px] text-muted'>{t('console.analytics.volumeDesc')}</p>
                </div>
                {demo ? <Badge variant='outline'>demo</Badge> : null}
              </CardHeader>
              <CardContent>
                {hasData ? (
                  <div className='h-[260px]'>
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
                  <div className='grid h-[260px] place-items-center rounded-sm border border-dashed border-line text-[11px] text-subtle'>
                    {t('console.analytics.noData')}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t('console.analytics.modelMix')}</CardTitle>
                  <p className='mt-1 text-[11px] text-muted'>{t('console.analytics.modelMixDesc')}</p>
                </div>
              </CardHeader>
              <CardContent>
                {hasData ? (
                  <ShareBars
                    items={models.slice(0, 6).map((model) => ({
                      name: model.name,
                      share: sharePercent(model.quota, totals.quota),
                      value: `${sharePercent(model.quota, totals.quota).toFixed(1)}%`,
                    }))}
                  />
                ) : (
                  <div className='grid h-[260px] place-items-center rounded-sm border border-dashed border-line text-[11px] text-subtle'>
                    {t('console.analytics.noData')}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className='mt-4'>
            <CardHeader>
              <div>
                <CardTitle>{t('console.analytics.topModels')}</CardTitle>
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
                    models.slice(0, 12).map((model) => (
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
        </>
      )}
    </div>
  )
}
