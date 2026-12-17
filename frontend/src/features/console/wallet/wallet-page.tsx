'use client'

import {
  CalendarCheck,
  Copy,
  CreditCard,
  Gift,
  Loader2,
  Plus,
  Share2,
  Ticket,
  Wallet,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, StatCard } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useQuotaPerUnit } from '@/features/console/analytics/analytics-hooks'
import { localePath } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useRemote } from '@/lib/use-remote'

type PayMethod = {
  name: string
  type: string
  color?: string
  min_topup?: string
}

type TopUpInfo = {
  payment_compliance_confirmed?: boolean
  enable_redemption?: boolean
  pay_methods?: PayMethod[]
  amount_options?: number[]
  discount?: Record<string, number>
  min_topup?: number
  topup_link?: string
  creem_products?: string
}

type CreemProduct = {
  productId: string
  name: string
  price: number
  currency: string
  quota: number
}

type SelfInfo = {
  quota?: number
  aff_quota?: number
  aff_history_quota?: number
  aff_code?: string
}

type TopUpRecord = {
  id: number
  amount: number
  money: number
  trade_no: string
  payment_method: string
  payment_provider?: string
  create_time: number
  complete_time: number
  status: string
}

type TopUpPage = {
  items: TopUpRecord[]
  total: number
  page: number
  page_size: number
}

type CheckinStatus = {
  enabled: boolean
  min_quota: number
  max_quota: number
  stats?: { has_checked_today?: boolean; total_days?: number; total_quota?: number }
}

const emptyTopUpPage: TopUpPage = { items: [], total: 0, page: 1, page_size: 20 }

export function WalletPage() {
  const { t, locale } = useI18n()
  const quotaPerUnit = useQuotaPerUnit()
  const self = useRemote<SelfInfo>('/api/user/self', {})
  const info = useRemote<TopUpInfo>('/api/user/topup/info', {})
  const history = useRemote<TopUpPage>('/api/user/topup/self?p=1&page_size=50', emptyTopUpPage)
  const checkin = useRemote<CheckinStatus | null>('/api/user/checkin', null)
  const aff = useRemote<string>('/api/user/aff', '')

  const balance = (self.data.quota ?? 0) / quotaPerUnit
  const methods = useMemo(
    () => (info.data.pay_methods ?? []).filter((method) => method.type),
    [info.data.pay_methods]
  )
  const amountOptions = useMemo(
    () => (info.data.amount_options ?? []).filter((value) => value > 0),
    [info.data.amount_options]
  )
  const creemProducts = useMemo<CreemProduct[]>(() => {
    try {
      const parsed = JSON.parse(info.data.creem_products ?? '[]')
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }, [info.data.creem_products])

  const [topupOpen, setTopupOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('')
  const [productId, setProductId] = useState('')
  const [busy, setBusy] = useState(false)

  const [transferOpen, setTransferOpen] = useState(false)
  const [transferValue, setTransferValue] = useState('')

  const [redeemOpen, setRedeemOpen] = useState(false)
  const [redeemCode, setRedeemCode] = useState('')

  const inviteCode = aff.data || self.data.aff_code || ''

  function openTopup() {
    setAmount(String(amountOptions[0] ?? info.data.min_topup ?? 10))
    setMethod(methods[0]?.type ?? '')
    setProductId(creemProducts[0]?.productId ?? '')
    setTopupOpen(true)
  }

  function openUrl(url?: string) {
    if (!url) {
      toast.error(t('common.error'))
      return
    }
    window.open(url, '_blank', 'noopener,noreferrer')
    toast.info(t('console.wallet.paymentPending'))
  }

  async function startPayment() {
    const selected = methods.find((item) => item.type === method)
    if (!selected) {
      toast.error(t('console.wallet.noMethods'))
      return
    }
    setBusy(true)
    try {
      if (selected.type === 'creem') {
        if (!productId) throw new Error(t('console.wallet.selectProduct'))
        const result = await api.post<{ checkout_url: string }>('/api/user/creem/pay', {
          product_id: productId,
          payment_method: 'creem',
        })
        openUrl(result.checkout_url)
      } else if (selected.type === 'stripe') {
        const result = await api.post<{ pay_link: string }>('/api/user/stripe/pay', {
          amount: Number(amount),
          payment_method: 'stripe',
        })
        openUrl(result.pay_link)
      } else if (selected.type === 'waffo') {
        const result = await api.post<{ payment_url: string }>('/api/user/waffo/pay', {
          amount: Number(amount),
        })
        openUrl(result.payment_url)
      } else if (selected.type === 'waffo_pancake') {
        const result = await api.post<{ checkout_url: string }>('/api/user/waffo-pancake/pay', {
          amount: Number(amount),
        })
        openUrl(result.checkout_url)
      } else {
        const result = await api.post<{ url?: string; data?: Record<string, string> }>(
          '/api/user/pay',
          {
            amount: Number(amount),
            payment_method: selected.type,
          }
        )
        const base = result.url
        const params = result.data ?? {}
        const query = new URLSearchParams(params).toString()
        openUrl(base ? `${base}${base.includes('?') ? '&' : '?'}${query}` : undefined)
      }
      setTopupOpen(false)
      history.refresh()
      self.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function redeem() {
    if (!redeemCode.trim()) return
    setBusy(true)
    try {
      const value = await api.post<number>('/api/user/topup', { key: redeemCode.trim() })
      toast.success(
        `${t('console.wallet.redeemed')} ${formatCurrency(value / quotaPerUnit, 'USD', locale)}`
      )
      setRedeemOpen(false)
      setRedeemCode('')
      self.refresh()
      history.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function checkIn() {
    try {
      const result = await api.post<{ quota_awarded: number }>('/api/user/checkin')
      toast.success(
        `${t('console.wallet.checkinDone')} ${formatCurrency((result.quota_awarded ?? 0) / quotaPerUnit, 'USD', locale)}`
      )
      checkin.refresh()
      self.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function transferAff() {
    const value = Math.round(Number(transferValue) || 0)
    if (value <= 0) return
    setBusy(true)
    try {
      await api.post('/api/user/aff_transfer', { quota: value })
      toast.success(t('common.success'))
      setTransferOpen(false)
      setTransferValue('')
      self.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      toast.success(t('common.copied'))
    } catch {
      toast.error(t('common.error'))
    }
  }

  function copyInvite() {
    if (!inviteCode) return
    void copy(
      `${window.location.origin}${localePath(locale, '/sign-up')}?aff=${inviteCode}`
    )
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.personal')}
        title={t('console.wallet.title')}
        description={t('console.wallet.subtitle')}
        actions={
          <>
            <Button variant='outline' size='sm' onClick={() => setRedeemOpen(true)}>
              <Ticket className='size-3.5' />
              {t('console.wallet.redeem')}
            </Button>
            <Button size='sm' onClick={openTopup} disabled={!info.data.payment_compliance_confirmed}>
              <Plus className='size-3.5' />
              {t('console.wallet.topUp')}
            </Button>
          </>
        }
      />

      <div className='grid gap-3 sm:grid-cols-3'>
        <StatCard
          label={t('console.wallet.balance')}
          value={formatCurrency(balance, 'USD', locale)}
          icon={<Wallet className='size-4' />}
        />
        <StatCard
          label={t('console.wallet.affQuota')}
          value={formatCurrency((self.data.aff_quota ?? 0) / quotaPerUnit, 'USD', locale)}
          hint={t('console.wallet.affQuotaHint')}
          icon={<Share2 className='size-4' />}
        />
        <StatCard
          label={t('console.wallet.totalTopup')}
          value={formatCurrency(
            (history.data.items ?? []).reduce((sum, item) => sum + (item.amount || 0), 0) / quotaPerUnit,
            'USD',
            locale
          )}
          icon={<CreditCard className='size-4' />}
        />
      </div>

      {info.data.payment_compliance_confirmed === false ? (
        <p className='mt-3 rounded-sm border border-warning/25 bg-warning-soft px-3 py-2 text-[11px] text-warning'>
          {t('console.wallet.complianceOff')}
        </p>
      ) : null}

      <div className='mt-4 grid gap-4 lg:grid-cols-2'>
        {checkin.data?.enabled ? (
          <div className='rounded-md border border-line bg-surface/50 p-5'>
            <div className='flex items-start justify-between gap-3'>
              <div>
                <p className='flex items-center gap-2 text-[13px] font-medium'>
                  <CalendarCheck className='size-4 text-accent' />
                  {t('console.wallet.checkin')}
                </p>
                <p className='mt-1 text-[11px] text-muted'>
                  {t('console.wallet.checkinHint')}
                </p>
              </div>
              <Badge variant={checkin.data.stats?.has_checked_today ? 'success' : 'outline'}>
                {checkin.data.stats?.has_checked_today
                  ? t('console.wallet.checkinAlready')
                  : t('console.wallet.checkinReady')}
              </Badge>
            </div>
            <div className='mt-4 flex items-center justify-between'>
              <p className='font-mono text-[11px] text-subtle'>
                {t('console.wallet.checkinStreak')}: {checkin.data.stats?.total_days ?? 0}
              </p>
              <Button
                size='sm'
                onClick={checkIn}
                disabled={Boolean(checkin.data.stats?.has_checked_today)}
              >
                <Gift className='size-3.5' />
                {t('console.wallet.checkin')}
              </Button>
            </div>
          </div>
        ) : null}

        <div className='rounded-md border border-line bg-surface/50 p-5'>
          <p className='flex items-center gap-2 text-[13px] font-medium'>
            <Share2 className='size-4 text-accent' />
            {t('console.wallet.affiliate')}
          </p>
          <p className='mt-1 text-[11px] text-muted'>{t('console.wallet.affHint')}</p>
          {inviteCode ? (
            <div className='mt-3 space-y-2'>
              <div className='flex items-center gap-2'>
                <code className='min-w-0 flex-1 truncate rounded-sm border border-line bg-canvas px-3 py-2 font-mono text-[11px]'>
                  {inviteCode}
                </code>
                <Button variant='outline' size='sm' onClick={() => copy(inviteCode)}>
                  <Copy className='size-3.5' />
                </Button>
              </div>
              <Button
                variant='ghost'
                size='sm'
                className='px-0 text-[11px]'
                onClick={copyInvite}
                disabled={!inviteCode}
              >
                {t('console.wallet.copyInviteLink')}
              </Button>
            </div>
          ) : null}
          <div className='mt-4 flex items-center justify-between border-t border-line/70 pt-3'>
            <p className='font-mono text-[11px] text-subtle'>
              {t('console.wallet.affQuota')}:{' '}
              {formatCurrency((self.data.aff_quota ?? 0) / quotaPerUnit, 'USD', locale)}
            </p>
            <Button variant='outline' size='sm' onClick={() => setTransferOpen(true)}>
              {t('console.wallet.transfer')}
            </Button>
          </div>
        </div>
      </div>

      <div className='mt-4 overflow-hidden rounded-md border border-line bg-surface/50'>
        <div className='border-b border-line px-5 py-3 text-[13px] font-medium'>
          {t('console.wallet.transactions')}
        </div>
        <Table>
          <TableHeader>
            <TableRow className='hover:bg-transparent'>
              <TableHead className='pl-5'>{t('common.createdAt')}</TableHead>
              <TableHead>{t('console.wallet.method')}</TableHead>
              <TableHead className='text-right'>{t('console.wallet.amount')}</TableHead>
              <TableHead className='hidden text-right md:table-cell'>{t('console.wallet.money')}</TableHead>
              <TableHead className='text-right'>{t('common.status')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(history.data.items ?? []).length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className='py-10 text-center text-[11px] text-subtle'>
                  {history.loading ? t('common.loading') : t('console.wallet.empty')}
                </TableCell>
              </TableRow>
            ) : (
              (history.data.items ?? []).map((item) => (
                <TableRow key={item.id}>
                  <TableCell className='pl-5 text-[10.5px] text-subtle'>
                    {formatDate(item.create_time * 1000, locale)}
                  </TableCell>
                  <TableCell className='text-[11px]'>{item.payment_method || item.payment_provider || '—'}</TableCell>
                  <TableCell className='text-right font-mono text-[11px] tnum'>
                    {formatCurrency(item.amount / quotaPerUnit, 'USD', locale)}
                  </TableCell>
                  <TableCell className='hidden text-right font-mono text-[11px] text-muted md:table-cell'>
                    {item.money ? formatCurrency(item.money, 'USD', locale) : '—'}
                  </TableCell>
                  <TableCell className='text-right'>
                    <Badge
                      variant={
                        item.status === 'success'
                          ? 'success'
                          : item.status === 'pending'
                            ? 'warning'
                            : 'outline'
                      }
                    >
                      {item.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={topupOpen} onOpenChange={setTopupOpen}>
        <DialogContent className='max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('console.wallet.topUp')}</DialogTitle>
            <DialogDescription>{t('console.wallet.topupHint')}</DialogDescription>
          </DialogHeader>
          <div className='space-y-3'>
            <div>
              <Label>{t('console.wallet.amount')}</Label>
              <div className='mt-1 flex flex-wrap gap-2'>
                {amountOptions.map((value) => (
                  <button
                    key={value}
                    type='button'
                    onClick={() => setAmount(String(value))}
                    className={
                      amount === String(value)
                        ? 'rounded-sm border border-accent bg-accent/10 px-3 py-1.5 font-mono text-[11px] text-accent'
                        : 'rounded-sm border border-line px-3 py-1.5 font-mono text-[11px] text-muted hover:border-accent/40'
                    }
                  >
                    {value}
                    {info.data.discount?.[value] ? ` · ${info.data.discount[value]}×` : ''}
                  </button>
                ))}
              </div>
              <Input
                className='mt-2'
                type='number'
                min={info.data.min_topup ?? 1}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
              {info.data.min_topup ? (
                <p className='mt-1 text-[10px] text-subtle'>
                  {t('console.wallet.minTopup')}: {info.data.min_topup}
                </p>
              ) : null}
            </div>

            <div>
              <Label>{t('console.wallet.paymentMethod')}</Label>
              <Select value={method} onValueChange={setMethod}>
                <SelectTrigger className='mt-1'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {methods.map((item) => (
                    <SelectItem key={item.type} value={item.type}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {methods.length === 0 ? (
                <p className='mt-1 text-[10px] text-warning'>{t('console.wallet.noMethods')}</p>
              ) : null}
            </div>

            {method === 'creem' ? (
              <div>
                <Label>{t('console.wallet.selectProduct')}</Label>
                <Select value={productId} onValueChange={setProductId}>
                  <SelectTrigger className='mt-1'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {creemProducts.map((product) => (
                      <SelectItem key={product.productId} value={product.productId}>
                        {product.name} · {product.price} {product.currency}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setTopupOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={startPayment} disabled={busy || !method}>
              {busy ? <Loader2 className='size-3.5 animate-spin' /> : null}
              {t('console.wallet.payNow')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className='max-w-sm'>
          <DialogHeader>
            <DialogTitle>{t('console.wallet.transfer')}</DialogTitle>
            <DialogDescription>{t('console.wallet.transferHint')}</DialogDescription>
          </DialogHeader>
          <Input
            type='number'
            min={1}
            value={transferValue}
            onChange={(event) => setTransferValue(event.target.value)}
            placeholder='0'
          />
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setTransferOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={transferAff} disabled={busy || !transferValue}>
              {t('common.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={redeemOpen} onOpenChange={setRedeemOpen}>
        <DialogContent className='max-w-sm'>
          <DialogHeader>
            <DialogTitle>{t('console.wallet.redeem')}</DialogTitle>
            <DialogDescription>{t('console.redemption.formHint')}</DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor='wallet-redeem'>{t('console.redemption.code')}</Label>
            <Input
              id='wallet-redeem'
              value={redeemCode}
              onChange={(event) => setRedeemCode(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setRedeemOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={redeem} disabled={busy || !redeemCode.trim()}>
              {t('console.wallet.redeem')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
