'use client'

import { CreditCard, Loader2, Plus, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, EmptyPanel } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Switch } from '@/components/ui/switch'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatCurrency, formatDate } from '@/lib/utils'
import { useRemote } from '@/lib/use-remote'
import { isAdmin, useAuthStore } from '@/stores/auth'

import { MySubscriptions } from './my-subscriptions'
import { PurchaseDialog } from './purchase-dialog'
import type { Plan, PlanRow, SubscriptionSelf, TopupInfo } from './types'

type FormState = {
  title: string
  subtitle: string
  price: string
  unit: string
  value: string
  amount: string
  sort: string
  enabled: boolean
}

const emptyForm: FormState = {
  title: '',
  subtitle: '',
  price: '0',
  unit: 'month',
  value: '1',
  amount: '0',
  sort: '0',
  enabled: true,
}

export function SubscriptionsPage() {
  const { t, locale } = useI18n()
  const user = useAuthStore((state) => state.user)
  const admin = isAdmin(user)
  const adminRemote = useRemote<PlanRow[]>('/api/subscription/admin/plans', [], { enabled: admin })
  const publicRemote = useRemote<PlanRow[]>('/api/subscription/plans', [], { enabled: !admin })
  const self = useRemote<SubscriptionSelf>('/api/subscription/self', {})
  const topup = useRemote<TopupInfo>('/api/user/topup/info', {}, { enabled: !admin })
  const plans = useMemo(
    () => (admin ? adminRemote.data : publicRemote.data ?? []).map((row) => row.plan),
    [admin, adminRemote.data, publicRemote.data]
  )
  const planTitles = useMemo(() => {
    const map = new Map<number, string>()
    for (const plan of plans) {
      if (plan.id && plan.title) map.set(plan.id, plan.title)
    }
    return map
  }, [plans])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Plan | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [purchasePlan, setPurchasePlan] = useState<Plan | null>(null)
  const activeRemote = admin ? adminRemote : publicRemote

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  function openEdit(plan: Plan) {
    setEditing(plan)
    setForm({
      title: plan.title,
      subtitle: plan.subtitle ?? '',
      price: String(plan.price_amount ?? 0),
      unit: plan.duration_unit || 'month',
      value: String(plan.duration_value || 1),
      amount: String(plan.total_amount ?? 0),
      sort: String(plan.sort_order ?? 0),
      enabled: Boolean(plan.enabled),
    })
    setDialogOpen(true)
  }

  async function save() {
    if (!form.title.trim()) return
    setSaving(true)
    try {
      const plan = {
        title: form.title.trim(),
        subtitle: form.subtitle,
        price_amount: Number(form.price) || 0,
        currency: 'USD',
        duration_unit: form.unit,
        duration_value: Math.max(1, Number(form.value) || 1),
        total_amount: Math.round(Number(form.amount) || 0),
        sort_order: Number(form.sort) || 0,
        enabled: form.enabled,
        allow_balance_pay: true,
        allow_wallet_overflow: true,
      }
      if (editing) {
        await api.put(`/api/subscription/admin/plans/${editing.id}`, { plan })
      } else {
        await api.post('/api/subscription/admin/plans', { plan })
      }
      toast.success(t('common.success'))
      setDialogOpen(false)
      activeRemote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  async function toggle(plan: Plan) {
    try {
      await api.patch(`/api/subscription/admin/plans/${plan.id}`, { enabled: !plan.enabled })
      activeRemote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  function refreshAll() {
    activeRemote.refresh()
    self.refresh()
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t(admin ? 'console.nav.admin' : 'console.nav.personal')}
        title={t('console.subscriptions.title')}
        description={t('console.subscriptions.subtitle')}
        actions={
          <>
            <Button
              variant='outline'
              size='sm'
              onClick={refreshAll}
              disabled={activeRemote.loading || self.loading}
            >
              <RefreshCw className={activeRemote.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              {t('common.refresh')}
            </Button>
            {admin ? (
              <Button size='sm' onClick={openCreate}>
                <Plus className='size-3.5' />
                {t('console.subscriptions.create')}
              </Button>
            ) : null}
          </>
        }
      />

      <MySubscriptions
        data={self.data}
        loading={self.loading}
        error={self.error}
        planTitles={planTitles}
        onRefresh={self.refresh}
      />

      <h2 className='mb-3 mt-6 text-[14px] font-medium'>
        {t(admin ? 'console.subscriptions.adminPlans' : 'console.subscriptions.availablePlans')}
      </h2>

      {activeRemote.error ? (
        <EmptyPanel
          title={t('console.analytics.error')}
          description={activeRemote.error}
          action={
            <Button variant='outline' size='sm' onClick={activeRemote.refresh}>
              {t('common.retry')}
            </Button>
          }
        />
      ) : plans.length === 0 && !activeRemote.loading ? (
        <EmptyPanel
          title={t('console.subscriptions.empty')}
          description={t('console.subscriptions.emptyHint')}
          action={
            admin ? (
              <Button size='sm' onClick={openCreate}>
                <Plus className='size-3.5' />
                {t('console.subscriptions.create')}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className='grid gap-3 md:grid-cols-2 xl:grid-cols-3'>
          {plans.map((plan) => (
            <Card key={plan.id}>
              <CardHeader>
                <div>
                  <CardTitle className='flex items-center gap-2'>
                    <CreditCard className='size-4 text-accent' />
                    {plan.title}
                  </CardTitle>
                  {plan.subtitle ? <p className='mt-1 text-[11px] text-muted'>{plan.subtitle}</p> : null}
                </div>
                {admin ? (
                  <Badge variant={plan.enabled ? 'success' : 'outline'}>
                    {plan.enabled ? t('common.enabled') : t('common.disabled')}
                  </Badge>
                ) : null}
              </CardHeader>
              <CardContent>
                <p className='font-mono text-[24px] font-medium text-gradient'>
                  {formatCurrency(plan.price_amount, plan.currency || 'USD', locale)}
                </p>
                <p className='mt-1 text-[10.5px] text-subtle'>
                  {plan.duration_value} {plan.duration_unit}
                </p>
                <dl className='mt-4 space-y-1.5 border-t border-line/70 pt-3 text-[11px]'>
                  <div className='flex items-center justify-between'>
                    <dt className='text-subtle'>{t('console.subscriptions.totalAmount')}</dt>
                    <dd className='font-mono'>
                      {plan.total_amount ? plan.total_amount.toLocaleString() : t('console.subscriptions.unlimited')}
                    </dd>
                  </div>
                  {admin ? (
                    <>
                      <div className='flex items-center justify-between'>
                        <dt className='text-subtle'>{t('console.subscriptions.sortOrder')}</dt>
                        <dd className='font-mono'>{plan.sort_order}</dd>
                      </div>
                      <div className='flex items-center justify-between'>
                        <dt className='text-subtle'>{t('common.createdAt')}</dt>
                        <dd>{plan.created_at ? formatDate(plan.created_at * 1000, locale) : '—'}</dd>
                      </div>
                    </>
                  ) : null}
                </dl>
                <div className='mt-4 flex items-center justify-between gap-2 border-t border-line/70 pt-3'>
                  {admin ? (
                    <>
                      <Button variant='outline' size='sm' onClick={() => openEdit(plan)}>
                        {t('common.edit')}
                      </Button>
                      <Button variant='ghost' size='sm' onClick={() => toggle(plan)}>
                        {plan.enabled ? t('common.disabled') : t('common.enabled')}
                      </Button>
                    </>
                  ) : (
                    <Button
                      size='sm'
                      className='w-full'
                      onClick={() => setPurchasePlan(plan)}
                    >
                      {t('console.subscriptions.subscribe')}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {!admin && purchasePlan ? (
        <PurchaseDialog
          key={purchasePlan.id}
          plan={purchasePlan}
          topupInfo={topup.data}
          topupLoading={topup.loading}
          topupError={topup.error}
          onRetryTopup={topup.refresh}
          onClose={() => setPurchasePlan(null)}
          onPurchased={self.refresh}
        />
      ) : null}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className='max-w-lg'>
          <DialogHeader>
            <DialogTitle>{editing ? t('console.subscriptions.edit') : t('console.subscriptions.create')}</DialogTitle>
            <DialogDescription>{t('console.subscriptions.formHint')}</DialogDescription>
          </DialogHeader>
          <div className='space-y-3'>
            <div>
              <Label htmlFor='plan-title'>{t('console.subscriptions.planTitle')}</Label>
              <Input
                id='plan-title'
                value={form.title}
                onChange={(event) => setForm({ ...form, title: event.target.value })}
              />
            </div>
            <div>
              <Label htmlFor='plan-subtitle'>{t('console.subscriptions.subtitleField')}</Label>
              <Input
                id='plan-subtitle'
                value={form.subtitle}
                onChange={(event) => setForm({ ...form, subtitle: event.target.value })}
              />
            </div>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div>
                <Label htmlFor='plan-price'>{t('console.subscriptions.price')}</Label>
                <Input
                  id='plan-price'
                  type='number'
                  min={0}
                  step='0.01'
                  value={form.price}
                  onChange={(event) => setForm({ ...form, price: event.target.value })}
                />
              </div>
              <div>
                <Label htmlFor='plan-amount'>{t('console.subscriptions.totalAmount')}</Label>
                <Input
                  id='plan-amount'
                  type='number'
                  min={0}
                  value={form.amount}
                  onChange={(event) => setForm({ ...form, amount: event.target.value })}
                />
              </div>
            </div>
            <div className='grid gap-3 sm:grid-cols-3'>
              <div>
                <Label htmlFor='plan-unit'>{t('console.subscriptions.durationUnit')}</Label>
                <Select value={form.unit} onValueChange={(value) => setForm({ ...form, unit: value })}>
                  <SelectTrigger id='plan-unit'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='day'>{t('console.subscriptions.day')}</SelectItem>
                    <SelectItem value='week'>{t('console.subscriptions.week')}</SelectItem>
                    <SelectItem value='month'>{t('console.subscriptions.month')}</SelectItem>
                    <SelectItem value='year'>{t('console.subscriptions.year')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor='plan-value'>{t('console.subscriptions.duration')}</Label>
                <Input
                  id='plan-value'
                  type='number'
                  min={1}
                  value={form.value}
                  onChange={(event) => setForm({ ...form, value: event.target.value })}
                />
              </div>
              <div>
                <Label htmlFor='plan-sort'>{t('console.subscriptions.sortOrder')}</Label>
                <Input
                  id='plan-sort'
                  type='number'
                  value={form.sort}
                  onChange={(event) => setForm({ ...form, sort: event.target.value })}
                />
              </div>
            </div>
            <label className='flex items-center justify-between rounded-sm border border-line px-3 py-2.5'>
              <span className='text-[12px]'>{t('console.subscriptions.enabledLabel')}</span>
              <Switch
                checked={form.enabled}
                onCheckedChange={(checked) => setForm({ ...form, enabled: checked })}
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={save} disabled={saving || !form.title.trim()}>
              {saving ? <Loader2 className='size-3.5 animate-spin' /> : null}
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
