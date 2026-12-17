'use client'

import { useState } from 'react'
import { toast } from 'sonner'

import { EmptyPanel } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatDate, formatNumber } from '@/lib/utils'

import type { SelfSubscription, SubscriptionSelf } from './types'

type Translate = (key: string, values?: Record<string, string | number>) => string

type BillingPreference = 'subscription_first' | 'wallet_first' | 'subscription_only' | 'wallet_only'

function normalizePreference(value: string | undefined): BillingPreference {
  if (value === 'wallet_first' || value === 'subscription_only' || value === 'wallet_only') {
    return value
  }
  return 'subscription_first'
}

function effectiveStatus(sub: SelfSubscription, nowSeconds: number): string {
  if (sub.status === 'cancelled') return 'cancelled'
  if (sub.status === 'active') {
    if (sub.end_time > 0 && sub.end_time <= nowSeconds) return 'expired'
    return 'active'
  }
  return sub.status || 'expired'
}

function statusLabel(status: string, t: Translate): { label: string; variant: 'success' | 'outline' | 'default' } {
  if (status === 'active') {
    return { label: t('console.subscriptions.statusActive'), variant: 'success' }
  }
  if (status === 'cancelled') {
    return { label: t('console.subscriptions.statusCancelled'), variant: 'outline' }
  }
  if (status === 'expired') {
    return { label: t('console.subscriptions.statusExpired'), variant: 'default' }
  }
  return { label: status || '—', variant: 'outline' }
}

function sourceLabel(source: string | undefined, t: Translate): string {
  if (source === 'order') return t('console.subscriptions.sourceOrder')
  if (source === 'admin') return t('console.subscriptions.sourceAdmin')
  return source || '—'
}

export function MySubscriptions(props: {
  data: SubscriptionSelf
  loading: boolean
  error: string | null
  planTitles: Map<number, string>
  onRefresh: () => void
}) {
  const { t, locale } = useI18n()
  const [savingPreference, setSavingPreference] = useState(false)
  // eslint-disable-next-line react-hooks/purity
  const now = Math.floor(Date.now() / 1000)
  const active = (props.data.subscriptions ?? []).filter(
    (row) => effectiveStatus(row.subscription, now) === 'active'
  )
  const all = props.data.all_subscriptions ?? []
  const preference = normalizePreference(props.data.billing_preference)

  async function updatePreference(value: string) {
    const next = normalizePreference(value)
    if (next === preference) return
    setSavingPreference(true)
    try {
      await api.put('/api/subscription/self/preference', { billing_preference: next })
      toast.success(t('console.subscriptions.preferenceSaved'))
      props.onRefresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingPreference(false)
    }
  }

  function planTitle(planId: number) {
    return props.planTitles.get(planId) || `#${planId}`
  }

  function quotaSummary(sub: SelfSubscription) {
    const total = Number(sub.amount_total || 0)
    const used = Number(sub.amount_used || 0)
    if (total <= 0) {
      return `${formatNumber(used, locale)} / ${t('console.subscriptions.unlimited')}`
    }
    return `${formatNumber(used, locale)} / ${formatNumber(total, locale)}`
  }

  return (
    <Card>
      <CardHeader className='flex flex-wrap items-start justify-between gap-3'>
        <div>
          <CardTitle>{t('console.subscriptions.mySubscriptions')}</CardTitle>
          <p className='mt-1 text-[11px] text-muted'>
            {t('console.subscriptions.mySubscriptionsHint')}
          </p>
        </div>
        <div className='flex items-center gap-2'>
          <Label htmlFor='billing-preference' className='mb-0 text-[11px] text-muted'>
            {t('console.subscriptions.billingPreference')}
          </Label>
          <Select value={preference} onValueChange={updatePreference} disabled={savingPreference || props.loading}>
            <SelectTrigger id='billing-preference' className='h-8 w-[150px] text-[12px]'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='subscription_first'>
                {t('console.subscriptions.prefSubscriptionFirst')}
              </SelectItem>
              <SelectItem value='wallet_first'>
                {t('console.subscriptions.prefWalletFirst')}
              </SelectItem>
              <SelectItem value='subscription_only'>
                {t('console.subscriptions.prefSubscriptionOnly')}
              </SelectItem>
              <SelectItem value='wallet_only'>
                {t('console.subscriptions.prefWalletOnly')}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent className='space-y-5'>
        {props.error ? (
          <EmptyPanel
            title={t('console.analytics.error')}
            description={props.error}
            action={
              <Button variant='outline' size='sm' onClick={props.onRefresh}>
                {t('common.retry')}
              </Button>
            }
          />
        ) : props.loading && all.length === 0 ? (
          <p className='text-[11px] text-subtle'>{t('common.loading')}</p>
        ) : all.length === 0 ? (
          <EmptyPanel
            title={t('console.subscriptions.noSubscriptions')}
            description={t('console.subscriptions.noSubscriptionsHint')}
          />
        ) : (
          <>
            <div>
              <p className='mb-2 text-[11px] uppercase tracking-[0.12em] text-subtle'>
                {t('console.subscriptions.activeSubscriptions')}
              </p>
              {active.length === 0 ? (
                <p className='text-[11px] text-muted'>
                  {t('console.subscriptions.noActiveSubscriptions')}
                </p>
              ) : (
                <div className='grid gap-3 md:grid-cols-2'>
                  {active.map(({ subscription }) => {
                    const status = statusLabel(effectiveStatus(subscription, now), t)
                    const remainingDays =
                      subscription.end_time > 0
                        ? Math.max(0, Math.ceil((subscription.end_time - now) / 86400))
                        : 0
                    return (
                      <div
                        key={subscription.id}
                        className='rounded-sm border border-line bg-canvas/40 p-3.5'
                      >
                        <div className='flex items-start justify-between gap-2'>
                          <div className='min-w-0'>
                            <p className='truncate text-[12px] font-medium'>
                              {planTitle(subscription.plan_id)}
                            </p>
                            <p className='mt-0.5 font-mono text-[10px] text-subtle'>
                              #{subscription.id}
                            </p>
                          </div>
                          <Badge variant={status.variant}>{status.label}</Badge>
                        </div>
                        <dl className='mt-3 space-y-1.5 border-t border-line/70 pt-2.5 text-[11px]'>
                          <div className='flex items-center justify-between gap-2'>
                            <dt className='text-subtle'>{t('console.subscriptions.quota')}</dt>
                            <dd className='font-mono tnum'>{quotaSummary(subscription)}</dd>
                          </div>
                          <div className='flex items-center justify-between gap-2'>
                            <dt className='text-subtle'>{t('console.subscriptions.start')}</dt>
                            <dd>
                              {subscription.start_time
                                ? formatDate(subscription.start_time * 1000, locale)
                                : '—'}
                            </dd>
                          </div>
                          <div className='flex items-center justify-between gap-2'>
                            <dt className='text-subtle'>{t('console.subscriptions.end')}</dt>
                            <dd>
                              {subscription.end_time
                                ? formatDate(subscription.end_time * 1000, locale)
                                : '—'}
                            </dd>
                          </div>
                          <div className='flex items-center justify-between gap-2'>
                            <dt className='text-subtle'>{t('console.subscriptions.source')}</dt>
                            <dd>{sourceLabel(subscription.source, t)}</dd>
                          </div>
                          {subscription.next_reset_time ? (
                            <div className='flex items-center justify-between gap-2'>
                              <dt className='text-subtle'>{t('console.subscriptions.nextReset')}</dt>
                              <dd>{formatDate(subscription.next_reset_time * 1000, locale)}</dd>
                            </div>
                          ) : null}
                        </dl>
                        {remainingDays > 0 ? (
                          <p className='mt-2 text-[10px] text-subtle'>
                            {t('console.subscriptions.daysRemaining', { count: remainingDays })}
                          </p>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div>
              <p className='mb-2 text-[11px] uppercase tracking-[0.12em] text-subtle'>
                {t('console.subscriptions.allSubscriptions')}
              </p>
              <div className='overflow-hidden rounded-sm border border-line'>
                <Table>
                  <TableHeader>
                    <TableRow className='hover:bg-transparent'>
                      <TableHead>{t('console.subscriptions.plan')}</TableHead>
                      <TableHead>{t('console.subscriptions.status')}</TableHead>
                      <TableHead>{t('console.subscriptions.quota')}</TableHead>
                      <TableHead>{t('console.subscriptions.start')}</TableHead>
                      <TableHead>{t('console.subscriptions.end')}</TableHead>
                      <TableHead>{t('console.subscriptions.source')}</TableHead>
                      <TableHead>{t('console.subscriptions.nextReset')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {all.map(({ subscription }) => {
                      const status = statusLabel(effectiveStatus(subscription, now), t)
                      return (
                        <TableRow key={subscription.id}>
                          <TableCell className='text-[11px]'>
                            <div className='font-medium'>{planTitle(subscription.plan_id)}</div>
                            <div className='font-mono text-[10px] text-subtle'>
                              #{subscription.id}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={status.variant}>{status.label}</Badge>
                          </TableCell>
                          <TableCell className='font-mono text-[11px] tnum'>
                            {quotaSummary(subscription)}
                          </TableCell>
                          <TableCell className='text-[10.5px] text-subtle'>
                            {subscription.start_time
                              ? formatDate(subscription.start_time * 1000, locale)
                              : '—'}
                          </TableCell>
                          <TableCell className='text-[10.5px] text-subtle'>
                            {subscription.end_time
                              ? formatDate(subscription.end_time * 1000, locale)
                              : '—'}
                          </TableCell>
                          <TableCell className='text-[11px]'>
                            {sourceLabel(subscription.source, t)}
                          </TableCell>
                          <TableCell className='text-[10.5px] text-subtle'>
                            {subscription.next_reset_time
                              ? formatDate(subscription.next_reset_time * 1000, locale)
                              : '—'}
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
