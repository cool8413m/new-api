'use client'

import { Loader2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatCurrency, formatNumber } from '@/lib/utils'

import type { Plan, TopupInfo } from './types'

const NON_EPAY_METHODS = new Set(['stripe', 'creem', 'waffo', 'waffo_pancake'])

type PaymentChoice = {
  value: 'balance' | 'epay' | 'stripe' | 'creem' | 'waffo_pancake'
  label: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function resolvePaymentUrl(payload: unknown, keys: string[]): string | undefined {
  if (!isRecord(payload)) return undefined
  for (const key of keys) {
    const value = payload[key]
    if (typeof value === 'string' && value) return value
  }
  if (isRecord(payload.data)) {
    for (const key of keys) {
      const value = payload.data[key]
      if (typeof value === 'string' && value) return value
    }
  }
  return undefined
}

function resolvePaymentError(payload: unknown, fallback: string): string {
  if (!isRecord(payload)) return fallback
  if (typeof payload.data === 'string' && payload.data) return payload.data
  if (
    typeof payload.message === 'string' &&
    payload.message &&
    payload.message !== 'success' &&
    payload.message !== 'error'
  ) {
    return payload.message
  }
  if (isRecord(payload.data)) {
    if (typeof payload.data.message === 'string' && payload.data.message) {
      return payload.data.message
    }
  }
  return fallback
}

function submitEpayForm(url: string, params: Record<string, unknown>) {
  const form = document.createElement('form')
  form.method = 'POST'
  form.action = url
  form.target = '_blank'
  form.rel = 'noopener noreferrer'
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = key
    input.value = String(value)
    form.appendChild(input)
  }
  document.body.appendChild(form)
  form.submit()
  form.remove()
}

export function PurchaseDialog(props: {
  plan: Plan
  topupInfo: TopupInfo
  topupLoading: boolean
  topupError: string | null
  onRetryTopup: () => void
  onClose: () => void
  onPurchased: () => void
}) {
  const { t, locale } = useI18n()
  const [busy, setBusy] = useState(false)
  const [methodState, setMethodState] = useState('')
  const [epayChannelState, setEpayChannelState] = useState('')

  const epayMethods = useMemo(
    () =>
      (props.topupInfo.pay_methods ?? []).flatMap((method) => {
        const type = method.type?.trim() ?? ''
        if (!type || NON_EPAY_METHODS.has(type)) return []
        return [{ type, name: method.name?.trim() || type }]
      }),
    [props.topupInfo.pay_methods]
  )

  const infoAvailable = !props.topupLoading && !props.topupError
  const hasEpay =
    infoAvailable && Boolean(props.topupInfo.enable_online_topup) && epayMethods.length > 0
  const hasStripe = infoAvailable
    ? Boolean(props.topupInfo.enable_stripe_topup) && Boolean(props.plan.stripe_price_id)
    : Boolean(props.plan.stripe_price_id)
  const hasCreem = infoAvailable
    ? Boolean(props.topupInfo.enable_creem_topup) && Boolean(props.plan.creem_product_id)
    : Boolean(props.plan.creem_product_id)
  const hasWaffoPancake = infoAvailable
    ? Boolean(props.topupInfo.enable_waffo_pancake_topup) &&
      Boolean(props.plan.waffo_pancake_product_id)
    : Boolean(props.plan.waffo_pancake_product_id)

  const methods: PaymentChoice[] = []
  if (props.plan.allow_balance_pay !== false) {
    methods.push({ value: 'balance', label: t('console.subscriptions.methodBalance') })
  }
  if (hasEpay) {
    methods.push({ value: 'epay', label: t('console.subscriptions.methodEpay') })
  }
  if (hasStripe) {
    methods.push({ value: 'stripe', label: t('console.subscriptions.methodStripe') })
  }
  if (hasCreem) {
    methods.push({ value: 'creem', label: t('console.subscriptions.methodCreem') })
  }
  if (hasWaffoPancake) {
    methods.push({
      value: 'waffo_pancake',
      label: t('console.subscriptions.methodWaffoPancake'),
    })
  }

  const selectedMethod = methods.some((item) => item.value === methodState)
    ? methodState
    : methods[0]?.value ?? ''
  const selectedEpayChannel = epayMethods.some((item) => item.type === epayChannelState)
    ? epayChannelState
    : epayMethods[0]?.type ?? ''

  function openHostedPayment(url: string) {
    window.open(url, '_blank', 'noopener,noreferrer')
    toast.info(t('console.subscriptions.paymentPending'))
  }

  async function pay() {
    if (!selectedMethod) return
    if (selectedMethod === 'epay' && !selectedEpayChannel) {
      toast.error(t('console.subscriptions.selectEpayChannel'))
      return
    }
    setBusy(true)
    let closeAfter = false
    try {
      if (selectedMethod === 'balance') {
        await api.post('/api/subscription/balance/pay', { plan_id: props.plan.id })
        toast.success(t('console.subscriptions.subscribed'))
        props.onPurchased()
        closeAfter = true
        return
      }
      if (selectedMethod === 'epay') {
        const result = await api.post<unknown>('/api/subscription/epay/pay', {
          plan_id: props.plan.id,
          payment_method: selectedEpayChannel,
        })
        const url = resolvePaymentUrl(result, ['url'])
        if (!url) {
          throw new Error(
            resolvePaymentError(result, t('console.subscriptions.paymentStartFailed'))
          )
        }
        const params = isRecord(result) && isRecord(result.data) ? result.data : {}
        submitEpayForm(url, params)
        toast.info(t('console.subscriptions.paymentPending'))
        closeAfter = true
        return
      }
      if (selectedMethod === 'stripe') {
        const result = await api.post<unknown>('/api/subscription/stripe/pay', {
          plan_id: props.plan.id,
        })
        const url = resolvePaymentUrl(result, ['pay_link'])
        if (!url) {
          throw new Error(
            resolvePaymentError(result, t('console.subscriptions.paymentStartFailed'))
          )
        }
        openHostedPayment(url)
        closeAfter = true
        return
      }
      if (selectedMethod === 'creem') {
        const result = await api.post<unknown>('/api/subscription/creem/pay', {
          plan_id: props.plan.id,
        })
        const url = resolvePaymentUrl(result, ['checkout_url'])
        if (!url) {
          throw new Error(
            resolvePaymentError(result, t('console.subscriptions.paymentStartFailed'))
          )
        }
        openHostedPayment(url)
        closeAfter = true
        return
      }
      if (selectedMethod === 'waffo_pancake') {
        const result = await api.post<unknown>('/api/subscription/waffo-pancake/pay', {
          plan_id: props.plan.id,
        })
        const url = resolvePaymentUrl(result, ['checkout_url'])
        if (!url) {
          throw new Error(
            resolvePaymentError(result, t('console.subscriptions.paymentStartFailed'))
          )
        }
        openHostedPayment(url)
        closeAfter = true
      }
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy(false)
      if (closeAfter) props.onClose()
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) props.onClose()
      }}
    >
      <DialogContent className='max-w-md'>
        <DialogHeader>
          <DialogTitle>{t('console.subscriptions.purchaseTitle')}</DialogTitle>
          <DialogDescription>{t('console.subscriptions.purchaseHint')}</DialogDescription>
        </DialogHeader>
        <div className='space-y-3'>
          <dl className='space-y-2 rounded-sm border border-line bg-canvas/40 p-3 text-[11px]'>
            <div className='flex items-center justify-between gap-3'>
              <dt className='text-subtle'>{t('console.subscriptions.plan')}</dt>
              <dd className='text-right font-medium'>{props.plan.title}</dd>
            </div>
            <div className='flex items-center justify-between gap-3'>
              <dt className='text-subtle'>{t('console.subscriptions.price')}</dt>
              <dd className='font-mono'>
                {formatCurrency(props.plan.price_amount, props.plan.currency || 'USD', locale)}
              </dd>
            </div>
            <div className='flex items-center justify-between gap-3'>
              <dt className='text-subtle'>{t('console.subscriptions.cycle')}</dt>
              <dd>
                {props.plan.duration_value} {props.plan.duration_unit}
              </dd>
            </div>
            <div className='flex items-center justify-between gap-3'>
              <dt className='text-subtle'>{t('console.subscriptions.totalAmount')}</dt>
              <dd className='font-mono'>
                {props.plan.total_amount
                  ? formatNumber(props.plan.total_amount, locale)
                  : t('console.subscriptions.unlimited')}
              </dd>
            </div>
          </dl>

          <div>
            <Label htmlFor='subscription-payment-method'>
              {t('console.subscriptions.paymentMethod')}
            </Label>
            <Select
              value={selectedMethod}
              onValueChange={setMethodState}
              disabled={busy || methods.length === 0}
            >
              <SelectTrigger id='subscription-payment-method'>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {methods.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedMethod === 'epay' ? (
            <div>
              <Label htmlFor='subscription-epay-channel'>
                {t('console.subscriptions.epayChannel')}
              </Label>
              <Select
                value={selectedEpayChannel}
                onValueChange={setEpayChannelState}
                disabled={busy || epayMethods.length === 0}
              >
                <SelectTrigger id='subscription-epay-channel'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {epayMethods.map((item) => (
                    <SelectItem key={item.type} value={item.type}>
                      {item.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {selectedMethod && selectedMethod !== 'balance' ? (
            <p className='text-[10.5px] leading-5 text-subtle'>
              {t('console.subscriptions.paymentRedirectHint')}
            </p>
          ) : null}

          {props.topupError ? (
            <p className='text-[10.5px] text-warning'>
              {t('console.subscriptions.paymentMethodsUnavailable')}{' '}
              <Button
                variant='link'
                size='sm'
                className='h-auto p-0 text-[10.5px]'
                onClick={props.onRetryTopup}
              >
                {t('common.retry')}
              </Button>
            </p>
          ) : null}

          {methods.length === 0 && !props.topupLoading ? (
            <p className='text-[10.5px] text-warning'>
              {t('console.subscriptions.noPaymentMethods')}
            </p>
          ) : null}
          {methods.length === 0 && props.topupLoading ? (
            <p className='text-[10.5px] text-subtle'>{t('common.loading')}</p>
          ) : null}
        </div>
        <DialogFooter>
          <Button variant='outline' size='sm' onClick={props.onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button
            size='sm'
            onClick={pay}
            disabled={
              busy ||
              !selectedMethod ||
              (selectedMethod === 'epay' && !selectedEpayChannel)
            }
          >
            {busy ? <Loader2 className='size-3.5 animate-spin' /> : null}
            {selectedMethod === 'balance'
              ? t('console.subscriptions.subscribeWithBalance')
              : t('console.subscriptions.payNow')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
