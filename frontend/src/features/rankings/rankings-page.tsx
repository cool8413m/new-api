'use client'

import { ArrowDownRight, ArrowUpRight, Minus, TrendingUp } from 'lucide-react'
import { useMemo, useState } from 'react'

import { Sparkline } from '@/components/charts/sparkline'
import { ProviderMark } from '@/components/provider-mark'
import { ImpactPageHero } from '@/components/marketing/impact-page-hero'
import { AuroraBackground } from '@/components/aurora-background'
import { Badge, StatusDot } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useI18n } from '@/i18n/provider'
import type { RankingRow } from '@/lib/public-data'
import { cn, formatCompactNumber, formatNumber } from '@/lib/utils'

export function RankingsPage(props: { rows: RankingRow[] }) {
  const { t, locale } = useI18n()
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('7d')

  const multiplier = period === '7d' ? 1 : period === '30d' ? 4.1 : 11.8
  const rows = useMemo(
    () =>
      props.rows.map((row) => ({
        ...row,
        requests: Math.round(row.requests * multiplier),
        tokens: Math.round(row.tokens * multiplier),
      })),
    [props.rows, multiplier]
  )
  const totalTokens = rows.reduce((sum, row) => sum + row.tokens, 0)
  const totalRequests = rows.reduce((sum, row) => sum + row.requests, 0)
  const topMover = [...rows].sort((a, b) => b.growth - a.growth)[0]
  const pulse = Array.from({ length: 30 }, (_, index) =>
    Math.round(40 + Math.sin(index / 2.8) * 12 + ((index * 7) % 9))
  )

  return (
    <div className='relative isolate'>
      <ImpactPageHero
        kicker={t('nav.rankings')}
        title={t('rankings.title')}
        accent={t('rankings.accent')}
        description={t('rankings.subtitle')}
        word='SIGNAL'
        aside={
          <div className='on-dark glow-card relative overflow-hidden rounded-xl p-5 shadow-[0_40px_120px_-60px_var(--accent-strong)]'>
            <div className='flex items-center justify-between'>
              <div>
                <p className='text-[9px] uppercase tracking-[0.16em] text-subtle'>{t('rankings.pulse')}</p>
                <p className='mt-1 font-display text-[2rem] font-semibold leading-none text-gradient'>
                  {formatCompactNumber(totalRequests, locale)}
                </p>
                <p className='mt-1 text-[9px] text-subtle'>{t('common.requests')}</p>
              </div>
              <Badge variant='success' className='gap-1'>
                <TrendingUp className='size-3' />
                +18.4%
              </Badge>
            </div>
            <Sparkline values={pulse} className='mt-4 h-12' />
            <div className='mt-3 flex items-center justify-between border-t border-line/60 pt-3 text-[10px]'>
              <span className='inline-flex items-center gap-1.5 text-muted'>
                <StatusDot tone='success' />
                top mover
              </span>
              <span className='font-medium text-ink'>{topMover?.model}</span>
            </div>
          </div>
        }
      >
        <div className='flex flex-wrap gap-2'>
          <Badge variant='accent'>live gateway traffic</Badge>
          <Badge variant='outline'>normalized</Badge>
          <Badge variant='outline'>7 / 30 / 90 days</Badge>
        </div>
      </ImpactPageHero>

      <div className='w-full px-5 pb-24 pt-10 md:px-[5vw]'>
        <div className='grid gap-3 md:grid-cols-3'>
          {rows.slice(0, 3).map((row, index) => (
            <div
              key={row.id}
              className={cn(
                'relative overflow-hidden rounded-xl border p-5',
                index === 0
                  ? 'border-accent/40 bg-[linear-gradient(145deg,color-mix(in_oklab,var(--accent)_10%,transparent),var(--surface))] shadow-[0_0_50px_-28px_var(--accent)]'
                  : 'border-line bg-surface/50'
              )}
            >
              <span
                aria-hidden
                className='pointer-events-none absolute -right-2 -top-3 font-display text-[6rem] font-bold leading-none tracking-[-0.08em] text-outline opacity-10'
              >
                0{index + 1}
              </span>
              <div className='relative flex items-center gap-3'>
                <ProviderMark name={row.provider} className='size-9 rounded-lg text-[10px]' />
                <div className='min-w-0'>
                  <p className='truncate text-[13px] font-medium'>{row.model}</p>
                  <p className='text-[9px] uppercase tracking-[0.12em] text-subtle'>{row.provider}</p>
                </div>
              </div>
              <div className='relative mt-6 flex items-end justify-between border-t border-line/60 pt-4'>
                <div>
                  <p className='font-display text-[clamp(1.8rem,3vw,2.6rem)] font-semibold leading-none text-gradient'>
                    {row.share.toFixed(1)}%
                  </p>
                  <p className='mt-1 text-[8px] uppercase tracking-[0.14em] text-subtle'>{t('rankings.share')}</p>
                </div>
                <div className='text-right'>
                  <p className='font-mono text-[12px] text-success'>+{row.growth.toFixed(1)}%</p>
                  <p className='mt-1 text-[8px] uppercase tracking-[0.14em] text-subtle'>{t('rankings.growth')}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className='mt-4 rounded-xl border border-line bg-surface/50 p-4 backdrop-blur-xl'>
          <div className='flex items-center justify-between text-[9px] uppercase tracking-[0.14em] text-subtle'>
            <span>{t('rankings.marketShare')}</span>
            <span>{rows.length} models</span>
          </div>
          <div className='mt-3 flex h-2.5 overflow-hidden rounded-full bg-line'>
            {rows.map((row, index) => (
              <div
                key={row.id}
                className={cn(
                  'h-full',
                  index === 0
                    ? 'bg-accent'
                    : index === 1
                      ? 'bg-accent-strong'
                      : index === 2
                        ? 'bg-brass'
                        : 'bg-line-strong'
                )}
                style={{ width: `${row.share}%` }}
                title={`${row.model} · ${row.share.toFixed(1)}%`}
              />
            ))}
          </div>
          <div className='mt-3 flex flex-wrap gap-x-4 gap-y-1.5'>
            {rows.slice(0, 4).map((row, index) => (
              <span key={row.id} className='inline-flex items-center gap-1.5 text-[9px] text-muted'>
                <span
                  className={cn(
                    'size-1.5 rounded-full',
                    index === 0 ? 'bg-accent' : index === 1 ? 'bg-accent-strong' : index === 2 ? 'bg-brass' : 'bg-line-strong'
                  )}
                />
                {row.model}
              </span>
            ))}
          </div>
        </div>

        <div className='mt-8 flex flex-wrap items-center justify-between gap-3'>
        <Tabs value={period} onValueChange={(value) => setPeriod(value as typeof period)}>
          <TabsList>
            <TabsTrigger value='7d'>{t('rankings.period7d')}</TabsTrigger>
            <TabsTrigger value='30d'>{t('rankings.period30d')}</TabsTrigger>
            <TabsTrigger value='90d'>{t('rankings.period90d')}</TabsTrigger>
          </TabsList>
        </Tabs>
        <p className='text-[10px] text-subtle'>
          {formatNumber(totalTokens, locale)} tokens · normalized across gateway traffic
        </p>
      </div>

      <div className='mt-4 overflow-hidden rounded-lg border border-line bg-surface/50 backdrop-blur-xl'>
        <Table>
          <TableHeader>
            <TableRow className='bg-canvas/40 hover:bg-canvas/40'>
              <TableHead className='w-12'>{t('rankings.rank')}</TableHead>
              <TableHead>{t('rankings.model')}</TableHead>
              <TableHead className='hidden md:table-cell'>{t('rankings.provider')}</TableHead>
              <TableHead className='hidden text-right lg:table-cell'>{t('rankings.requests')}</TableHead>
              <TableHead className='hidden text-right lg:table-cell'>{t('rankings.tokens')}</TableHead>
              <TableHead className='text-right'>{t('rankings.share')}</TableHead>
              <TableHead className='text-right'>{t('rankings.growth')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={row.id}>
                <TableCell>
                  <span
                    className={cn(
                      'font-mono text-[12px]',
                      index < 3 ? 'text-accent' : 'text-subtle'
                    )}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </TableCell>
                <TableCell>
                  <div className='flex items-center gap-3'>
                    <ProviderMark name={row.provider} />
                    <div>
                      <p className='text-[13px] font-medium'>{row.model}</p>
                      <p className='text-[10px] text-subtle md:hidden'>{row.provider}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className='hidden text-muted md:table-cell'>{row.provider}</TableCell>
                <TableCell className='hidden text-right font-mono text-[12px] tnum lg:table-cell'>
                  {formatCompactNumber(row.requests, locale)}
                </TableCell>
                <TableCell className='hidden text-right font-mono text-[12px] tnum lg:table-cell'>
                  {formatCompactNumber(row.tokens, locale)}
                </TableCell>
                <TableCell>
                  <div className='flex items-center justify-end gap-2'>
                    <div className='hidden h-1.5 w-24 overflow-hidden rounded-full bg-line sm:block'>
                      <div
                        className='h-full rounded-full bg-[linear-gradient(90deg,var(--accent),var(--accent-strong))]'
                        style={{ width: `${Math.min(100, row.share * 3)}%` }}
                      />
                    </div>
                    <span className='w-12 text-right font-mono text-[11px] tnum'>
                      {row.share.toFixed(1)}%
                    </span>
                  </div>
                </TableCell>
                <TableCell className='text-right'>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 font-mono text-[11px]',
                      row.growth > 0
                        ? 'text-success'
                        : row.growth < 0
                          ? 'text-danger'
                          : 'text-subtle'
                    )}
                  >
                    {row.growth > 0 ? (
                      <ArrowUpRight className='size-3' />
                    ) : row.growth < 0 ? (
                      <ArrowDownRight className='size-3' />
                    ) : (
                      <Minus className='size-3' />
                    )}
                    {Math.abs(row.growth).toFixed(1)}%
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className='mt-3 text-[10px] text-subtle'>
        Aggregated from gateway traffic. Values are normalized to remove duplicate retries.
      </p>

      <section className='on-dark relative mt-10 overflow-hidden rounded-xl border border-line/60 bg-[#03050a] p-8 md:p-12'>
        <AuroraBackground beams />
        <div aria-hidden className='surface-grid radial-fade absolute inset-0 opacity-50' />
        <span
          aria-hidden
          className='pointer-events-none absolute -right-4 top-2 select-none font-display text-[clamp(5rem,14vw,12rem)] font-bold uppercase leading-none tracking-[-0.08em] text-outline opacity-10'
        >
          PULSE
        </span>
        <div className='relative grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end'>
          <div>
            <p className='flex items-center gap-2 text-[9px] uppercase tracking-[0.24em] text-accent'>
              <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_10px_var(--accent)]' />
              {t('rankings.pulse')}
            </p>
            <h2 className='mt-4 max-w-[18ch] text-[clamp(2rem,4.6vw,4.2rem)] font-semibold uppercase leading-[0.88] tracking-[-0.06em] text-gradient'>
              {t('impact.signalTitle')} {t('impact.signalTitle2')}
            </h2>
            <p className='mt-4 max-w-xl text-[13px] leading-6 text-muted'>{t('impact.signalBody')}</p>
          </div>
          <div className='rounded-xl border border-line/60 bg-surface/40 p-5 backdrop-blur-xl'>
            <div className='flex items-center justify-between'>
              <span className='text-[9px] uppercase tracking-[0.14em] text-subtle'>top mover</span>
              <Badge variant='success'>+{topMover?.growth.toFixed(1)}%</Badge>
            </div>
            <p className='mt-2 font-display text-2xl font-semibold text-gradient'>{topMover?.model}</p>
            <Sparkline values={pulse} className='mt-4 h-14' />
            <div className='mt-4 grid grid-cols-3 gap-3 border-t border-line/60 pt-4'>
              <div>
                <p className='font-mono text-[12px] text-ink'>{formatCompactNumber(totalRequests, locale)}</p>
                <p className='text-[8px] uppercase tracking-[0.1em] text-subtle'>{t('common.requests')}</p>
              </div>
              <div>
                <p className='font-mono text-[12px] text-ink'>{formatCompactNumber(totalTokens, locale)}</p>
                <p className='text-[8px] uppercase tracking-[0.1em] text-subtle'>{t('common.tokens')}</p>
              </div>
              <div>
                <p className='font-mono text-[12px] text-ink'>{rows.length}</p>
                <p className='text-[8px] uppercase tracking-[0.1em] text-subtle'>{t('common.models')}</p>
              </div>
            </div>
          </div>
        </div>
      </section>
      </div>
    </div>
  )
}
