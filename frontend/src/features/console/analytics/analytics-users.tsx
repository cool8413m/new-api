'use client'

import { Activity, Cpu, Gauge, RefreshCw, Users } from 'lucide-react'
import { useMemo, useState } from 'react'

import { AreaChart } from '@/components/charts/area-chart'
import { ConsolePageHeader, EmptyPanel, StatCard } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useI18n } from '@/i18n/provider'
import { formatCompactNumber, formatCurrency, formatNumber } from '@/lib/utils'
import { isAdmin, useAuthStore } from '@/stores/auth'

import {
  aggregateDays,
  aggregateUsers,
  formatDayLabel,
  quotaToUsd,
  sharePercent,
  sumTotals,
} from './analytics-data'
import { useQuotaPerUnit, useUserRows } from './analytics-hooks'
import { RangeSelect, ShareBars } from './analytics-ui'

export function AnalyticsUsers() {
  const { t, locale } = useI18n()
  const user = useAuthStore((state) => state.user)
  const admin = isAdmin(user)
  const [days, setDays] = useState(30)
  const { rows, loading, error, refresh, demo } = useUserRows(days)
  const quotaPerUnit = useQuotaPerUnit()

  const users = useMemo(() => aggregateUsers(rows), [rows])
  const daily = useMemo(() => aggregateDays(rows, days), [rows, days])
  const totals = useMemo(() => sumTotals(users), [users])
  const hasData = rows.length > 0

  if (!admin) {
    return (
      <div>
        <ConsolePageHeader
          eyebrow={t('console.nav.dashboard')}
          title={t('console.analytics.tabs.users')}
          description={t('console.analytics.usersDesc')}
        />
        <EmptyPanel
          title={t('console.analytics.adminOnly')}
          description={t('console.analytics.adminOnlyHint')}
        />
      </div>
    )
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.dashboard')}
        title={t('console.analytics.tabs.users')}
        description={t('console.analytics.usersDesc')}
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
              label={t('console.analytics.activeUsers')}
              value={formatNumber(users.length, locale)}
              icon={<Users className='size-4' />}
            />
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
          </div>

          <div className='mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]'>
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>{t('console.analytics.userTrend')}</CardTitle>
                  <p className='mt-1 text-[11px] text-muted'>{t('console.analytics.userTrendDesc')}</p>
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
                  <CardTitle>{t('console.analytics.topUsers')}</CardTitle>
                  <p className='mt-1 text-[11px] text-muted'>{t('console.analytics.topUsersDesc')}</p>
                </div>
              </CardHeader>
              <CardContent>
                {hasData ? (
                  <ShareBars
                    items={users.slice(0, 8).map((item) => ({
                      name: item.name,
                      share: sharePercent(item.quota, totals.quota),
                      value: formatCurrency(quotaToUsd(item.quota, quotaPerUnit), 'USD', locale),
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
                <CardTitle>{t('console.analytics.userBreakdown')}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className='p-0'>
              <Table>
                <TableHeader>
                  <TableRow className='hover:bg-transparent'>
                    <TableHead className='pl-5'>{t('console.analytics.user')}</TableHead>
                    <TableHead className='text-right'>{t('common.requests')}</TableHead>
                    <TableHead className='hidden text-right md:table-cell'>{t('common.tokens')}</TableHead>
                    <TableHead className='text-right'>{t('console.analytics.share')}</TableHead>
                    <TableHead className='text-right'>{t('console.analytics.cost')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className='py-10 text-center text-[11px] text-subtle'>
                        {t('console.analytics.noData')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    users.map((item) => (
                      <TableRow key={item.name}>
                        <TableCell className='pl-5 text-[11.5px] font-medium'>{item.name}</TableCell>
                        <TableCell className='text-right font-mono text-[10.5px] tnum'>
                          {formatNumber(item.requests, locale)}
                        </TableCell>
                        <TableCell className='hidden text-right font-mono text-[10.5px] tnum md:table-cell'>
                          {formatCompactNumber(item.tokens, locale)}
                        </TableCell>
                        <TableCell className='text-right font-mono text-[10.5px]'>
                          {sharePercent(item.quota, totals.quota).toFixed(1)}%
                        </TableCell>
                        <TableCell className='text-right font-mono text-[10.5px] tnum'>
                          {formatCurrency(quotaToUsd(item.quota, quotaPerUnit), 'USD', locale)}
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
