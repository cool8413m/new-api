'use client'

import { Activity, Cpu, Gauge, RefreshCw, Waypoints } from 'lucide-react'
import { useMemo, useState } from 'react'

import { ConsolePageHeader, EmptyPanel, StatCard } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useI18n } from '@/i18n/provider'
import { formatCompactNumber, formatCurrency, formatNumber } from '@/lib/utils'

import {
  aggregateFlowBy,
  aggregateFlowPaths,
  quotaToUsd,
  sharePercent,
  sumTotals,
} from './analytics-data'
import { useFlowRows, useQuotaPerUnit } from './analytics-hooks'
import { RangeSelect, ShareBars } from './analytics-ui'

export function AnalyticsFlow() {
  const { t, locale } = useI18n()
  const [days, setDays] = useState(30)
  const { rows, loading, error, refresh, demo } = useFlowRows(days)
  const quotaPerUnit = useQuotaPerUnit()

  const totals = useMemo(
    () => sumTotals(rows.map((row) => ({ requests: row.count, tokens: row.token_used, quota: row.quota }))),
    [rows]
  )
  const paths = useMemo(() => aggregateFlowPaths(rows), [rows])
  const groups = useMemo(() => aggregateFlowBy(rows, 'use_group'), [rows])
  const channels = useMemo(() => aggregateFlowBy(rows, 'channel_name'), [rows])
  const hasData = rows.length > 0

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.dashboard')}
        title={t('console.analytics.tabs.flow')}
        description={t('console.analytics.flowDesc')}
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
              icon={<Activity className='size-4' />}
            />
            <StatCard
              label={t('common.tokens')}
              value={formatCompactNumber(totals.tokens, locale)}
              icon={<Cpu className='size-4' />}
            />
            <StatCard
              label={t('console.analytics.cost')}
              value={formatCurrency(quotaToUsd(totals.quota, quotaPerUnit), 'USD', locale)}
              icon={<Gauge className='size-4' />}
            />
            <StatCard
              label={t('console.analytics.flowPaths')}
              value={formatNumber(paths.length, locale)}
              icon={<Waypoints className='size-4' />}
            />
          </div>

          <div className='mt-4 grid gap-4 lg:grid-cols-2'>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t('console.analytics.byGroup')}</CardTitle>
                </div>
                {demo ? <Badge variant='outline'>demo</Badge> : null}
              </CardHeader>
              <CardContent>
                {hasData ? (
                  <ShareBars
                    items={groups.slice(0, 6).map((group) => ({
                      name: group.name,
                      share: sharePercent(group.quota, totals.quota),
                      value: `${sharePercent(group.quota, totals.quota).toFixed(1)}%`,
                    }))}
                  />
                ) : (
                  <div className='grid h-[180px] place-items-center rounded-sm border border-dashed border-line text-[11px] text-subtle'>
                    {t('console.analytics.noData')}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t('console.analytics.byChannel')}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                {hasData ? (
                  <ShareBars
                    items={channels.slice(0, 6).map((channel) => ({
                      name: channel.name,
                      share: sharePercent(channel.quota, totals.quota),
                      value: `${sharePercent(channel.quota, totals.quota).toFixed(1)}%`,
                    }))}
                  />
                ) : (
                  <div className='grid h-[180px] place-items-center rounded-sm border border-dashed border-line text-[11px] text-subtle'>
                    {t('console.analytics.noData')}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className='mt-4'>
            <CardHeader>
              <div>
                <CardTitle>{t('console.analytics.flowPaths')}</CardTitle>
                <p className='mt-1 text-[11px] text-muted'>{t('console.analytics.flowPathsDesc')}</p>
              </div>
            </CardHeader>
            <CardContent className='p-0'>
              <Table>
                <TableHeader>
                  <TableRow className='hover:bg-transparent'>
                    <TableHead className='pl-5'>{t('console.analytics.user')}</TableHead>
                    <TableHead>{t('common.group')}</TableHead>
                    <TableHead>{t('common.model')}</TableHead>
                    <TableHead className='hidden md:table-cell'>{t('console.analytics.channel')}</TableHead>
                    <TableHead className='hidden text-right lg:table-cell'>{t('common.requests')}</TableHead>
                    <TableHead className='hidden text-right lg:table-cell'>{t('common.tokens')}</TableHead>
                    <TableHead className='text-right'>{t('console.analytics.cost')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paths.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className='py-10 text-center text-[11px] text-subtle'>
                        {t('console.analytics.noData')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    paths.map((path) => (
                      <TableRow key={`${path.user}-${path.group}-${path.model}-${path.channel}`}>
                        <TableCell className='pl-5 text-[11.5px] font-medium'>{path.user}</TableCell>
                        <TableCell className='text-[11px] text-muted'>{path.group}</TableCell>
                        <TableCell className='text-[11.5px]'>{path.model}</TableCell>
                        <TableCell className='hidden text-[11px] text-muted md:table-cell'>{path.channel}</TableCell>
                        <TableCell className='hidden text-right font-mono text-[10.5px] tnum lg:table-cell'>
                          {formatNumber(path.requests, locale)}
                        </TableCell>
                        <TableCell className='hidden text-right font-mono text-[10.5px] tnum lg:table-cell'>
                          {formatCompactNumber(path.tokens, locale)}
                        </TableCell>
                        <TableCell className='text-right font-mono text-[10.5px] tnum'>
                          {formatCurrency(quotaToUsd(path.quota, quotaPerUnit), 'USD', locale)}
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
