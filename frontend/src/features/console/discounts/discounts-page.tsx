'use client'

import { BadgePercent, Plus, RefreshCw, Save } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, StatCard } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { toBcp47, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { useRemote } from '@/lib/use-remote'
import { formatDate } from '@/lib/utils'

type SettingEntry = {
  key: string
  value: string
  default: string
  description: string
}

type DiscountRule = {
  id: number
  name: string
  target_type: string
  target_value: string
  scene: string
  model_pattern: string
  multiplier: number
  effective_from: number
  effective_to: number
  priority: number
  enabled: boolean
  remark: string
  created_by: number
  created_at: number
  updated_at: number
}

type DiscountAudit = {
  id: number
  rule_id: number
  operator_id: number
  action: string
  before_json: string
  after_json: string
  created_at: number
}

type QuoteResult = {
  rule: {
    multiplier: number
    rule_id?: number
    rule_name?: string
    target_type?: string
    target_value?: string
    scene?: string
    priority?: number
  }
  multiplier: number
  base_group_ratio?: number
  effective_group_ratio?: number
  amount?: number
  discounted_amount?: number
}

const emptyRule = {
  id: 0,
  name: '',
  target_type: 'user',
  target_value: '',
  scene: 'consume',
  model_pattern: '*',
  multiplier: 0.9,
  effective_from: 0,
  effective_to: 0,
  priority: 100,
  enabled: true,
  remark: '',
  created_by: 0,
  created_at: 0,
  updated_at: 0,
}

const targetTypes = ['user', 'user_group']
const scenes = ['consume', 'topup', 'subscription', 'all']

function pad(value: number) {
  return String(value).padStart(2, '0')
}

function toDateTimeLocal(unix: number) {
  if (!unix || unix <= 0) return ''
  const date = new Date(unix * 1000)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function fromDateTimeLocal(value: string) {
  if (!value) return 0
  const ms = new Date(value).getTime()
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : 0
}

export function DiscountsPage(props: { locale: Locale }) {
  const { t } = useI18n()
  const locale = toBcp47(props.locale)
  const settingsRemote = useRemote<{ entries: SettingEntry[] }>('/api/custom/settings', { entries: [] })
  const rulesRemote = useRemote<{ items: DiscountRule[] }>('/api/custom/discount/rules', { items: [] })
  const auditRemote = useRemote<{ items: DiscountAudit[]; total: number }>(
    '/api/custom/discount/audit?limit=50',
    { items: [], total: 0 }
  )

  const [savingSetting, setSavingSetting] = useState(false)
  const [savedSettingValue, setSavedSettingValue] = useState<string | null>(null)
  const [ruleDialog, setRuleDialog] = useState(false)
  const [ruleDraft, setRuleDraft] = useState<DiscountRule>(emptyRule)
  const [savingRule, setSavingRule] = useState(false)
  const [deleteRule, setDeleteRule] = useState<DiscountRule | null>(null)

  const [quoteForm, setQuoteForm] = useState({
    user_id: '',
    user_group: '',
    using_group: '',
    scene: 'consume',
    model: '',
    amount: '100',
  })
  const [quoteResult, setQuoteResult] = useState<QuoteResult | null>(null)
  const [quoting, setQuoting] = useState(false)

  const discountSetting = useMemo(
    () => settingsRemote.data.entries.find((entry) => entry.key === 'discount.enabled'),
    [settingsRemote.data.entries]
  )
  const discountEnabled = savedSettingValue ?? discountSetting?.value ?? 'true'
  const enabledCount = useMemo(
    () => rulesRemote.data.items.filter((rule) => rule.enabled).length,
    [rulesRemote.data.items]
  )
  const consumeCount = useMemo(
    () => rulesRemote.data.items.filter((rule) => rule.scene === 'consume' || rule.scene === 'all').length,
    [rulesRemote.data.items]
  )
  const paymentCount = useMemo(
    () =>
      rulesRemote.data.items.filter(
        (rule) => rule.scene === 'topup' || rule.scene === 'subscription' || rule.scene === 'all'
      ).length,
    [rulesRemote.data.items]
  )

  function refreshAll() {
    settingsRemote.refresh()
    rulesRemote.refresh()
    auditRemote.refresh()
  }

  async function saveDiscountSetting(next: string) {
    setSavingSetting(true)
    try {
      await api.put('/api/custom/settings', { values: { 'discount.enabled': next } })
      setSavedSettingValue(next)
      settingsRemote.refresh()
      toast.success(t('console.discounts.settings.saved'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingSetting(false)
    }
  }

  function openCreateRule() {
    setRuleDraft({ ...emptyRule })
    setRuleDialog(true)
  }

  function openEditRule(rule: DiscountRule) {
    setRuleDraft({ ...rule })
    setRuleDialog(true)
  }

  async function saveRule() {
    setSavingRule(true)
    try {
      await api.post('/api/custom/discount/rules', ruleDraft)
      setRuleDialog(false)
      rulesRemote.refresh()
      auditRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingRule(false)
    }
  }

  async function removeRule() {
    if (!deleteRule) return
    try {
      await api.delete(`/api/custom/discount/rules/${deleteRule.id}`)
      setDeleteRule(null)
      rulesRemote.refresh()
      auditRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function runQuote() {
    setQuoting(true)
    try {
      const result = await api.post<QuoteResult>('/api/custom/discount/quote', {
        user_id: Number(quoteForm.user_id) || 0,
        user_group: quoteForm.user_group,
        using_group: quoteForm.using_group,
        scene: quoteForm.scene,
        model: quoteForm.model,
        amount: Number(quoteForm.amount) || 0,
      })
      setQuoteResult(result)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setQuoting(false)
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.discounts.title')}
        description={t('console.discounts.subtitle')}
        actions={
          <Button variant='outline' size='sm' onClick={refreshAll}>
            <RefreshCw className='size-3.5' />
            {t('common.refresh')}
          </Button>
        }
      />

      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          label={t('console.discounts.stats.rules')}
          value={String(rulesRemote.data.items.length)}
          icon={<BadgePercent className='size-4' />}
        />
        <StatCard label={t('console.discounts.stats.enabled')} value={String(enabledCount)} />
        <StatCard label={t('console.discounts.stats.consume')} value={String(consumeCount)} />
        <StatCard label={t('console.discounts.stats.payment')} value={String(paymentCount)} />
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.discounts.settings.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.discounts.settings.description')}</p>
          </div>
          <div className='flex items-center gap-3'>
            <Badge variant={discountEnabled === 'true' ? 'success' : 'default'}>
              {discountEnabled === 'true' ? t('common.enabled') : t('common.disabled')}
            </Badge>
            <Switch
              checked={discountEnabled === 'true'}
              disabled={savingSetting}
              onCheckedChange={(checked) => saveDiscountSetting(checked ? 'true' : 'false')}
            />
            <Button
              size='sm'
              variant='outline'
              disabled={savingSetting}
              onClick={() => saveDiscountSetting(discountEnabled)}
            >
              <Save className='size-3.5' />
              {t('common.save')}
            </Button>
          </div>
        </CardHeader>
      </Card>

      <div className='mt-4 grid gap-4 xl:grid-cols-[1.2fr_0.8fr]'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.discounts.rules.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.discounts.rules.description')}</p>
            </div>
            <Button size='sm' onClick={openCreateRule}>
              <Plus className='size-3.5' />
              {t('console.discounts.rules.add')}
            </Button>
          </CardHeader>
          <CardContent className='p-0'>
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='pl-5'>{t('console.discounts.rules.name')}</TableHead>
                  <TableHead>{t('console.discounts.rules.target')}</TableHead>
                  <TableHead>{t('console.discounts.rules.scene')}</TableHead>
                  <TableHead>{t('console.discounts.rules.model')}</TableHead>
                  <TableHead>{t('console.discounts.rules.multiplier')}</TableHead>
                  <TableHead>{t('console.discounts.rules.priority')}</TableHead>
                  <TableHead>{t('console.discounts.rules.effective')}</TableHead>
                  <TableHead>{t('console.discounts.rules.enabled')}</TableHead>
                  <TableHead className='text-right'>{t('console.discounts.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rulesRemote.data.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className='py-8 text-center text-[11px] text-subtle'>
                      {t('console.discounts.rules.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  rulesRemote.data.items.map((rule) => (
                    <TableRow key={rule.id}>
                      <TableCell className='pl-5 text-[11.5px]'>{rule.name}</TableCell>
                      <TableCell className='text-[11px]'>
                        {t(`console.discounts.target.${rule.target_type}`)}: {rule.target_value}
                      </TableCell>
                      <TableCell className='text-[11px]'>{t(`console.discounts.scene.${rule.scene}`)}</TableCell>
                      <TableCell className='font-mono text-[10.5px]'>{rule.model_pattern || '*'}</TableCell>
                      <TableCell className='font-mono text-[11px]'>{rule.multiplier}</TableCell>
                      <TableCell className='font-mono text-[11px]'>{rule.priority}</TableCell>
                      <TableCell className='text-[10px] text-subtle'>
                        {rule.effective_from > 0 ? formatDate(rule.effective_from * 1000, locale) : t('console.discounts.rules.always')}
                        {' → '}
                        {rule.effective_to > 0 ? formatDate(rule.effective_to * 1000, locale) : t('console.discounts.rules.forever')}
                      </TableCell>
                      <TableCell>
                        <Badge variant={rule.enabled ? 'success' : 'default'}>
                          {rule.enabled ? t('common.enabled') : t('common.disabled')}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='inline-flex gap-1'>
                          <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px]' onClick={() => openEditRule(rule)}>
                            {t('common.edit')}
                          </Button>
                          <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px] text-danger' onClick={() => setDeleteRule(rule)}>
                            {t('console.discounts.rules.delete')}
                          </Button>
                        </div>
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
            <div>
              <CardTitle>{t('console.discounts.quote.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.discounts.quote.description')}</p>
            </div>
          </CardHeader>
          <CardContent className='space-y-3'>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div>
                <Label>{t('console.discounts.quote.userId')}</Label>
                <Input
                  value={quoteForm.user_id}
                  onChange={(event) => setQuoteForm((current) => ({ ...current, user_id: event.target.value }))}
                />
              </div>
              <div>
                <Label>{t('console.discounts.quote.userGroup')}</Label>
                <Input
                  value={quoteForm.user_group}
                  onChange={(event) => setQuoteForm((current) => ({ ...current, user_group: event.target.value }))}
                />
              </div>
              <div>
                <Label>{t('console.discounts.quote.usingGroup')}</Label>
                <Input
                  value={quoteForm.using_group}
                  onChange={(event) => setQuoteForm((current) => ({ ...current, using_group: event.target.value }))}
                />
              </div>
              <div>
                <Label>{t('console.discounts.rules.scene')}</Label>
                <Select
                  value={quoteForm.scene}
                  onValueChange={(value) => setQuoteForm((current) => ({ ...current, scene: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {scenes.map((scene) => (
                      <SelectItem key={scene} value={scene}>
                        {t(`console.discounts.scene.${scene}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t('console.discounts.quote.model')}</Label>
                <Input
                  value={quoteForm.model}
                  onChange={(event) => setQuoteForm((current) => ({ ...current, model: event.target.value }))}
                />
              </div>
              <div>
                <Label>{t('console.discounts.quote.amount')}</Label>
                <Input
                  type='number'
                  value={quoteForm.amount}
                  onChange={(event) => setQuoteForm((current) => ({ ...current, amount: event.target.value }))}
                />
              </div>
            </div>
            <Button size='sm' onClick={runQuote} disabled={quoting}>
              {quoting ? t('common.saving') : t('console.discounts.quote.run')}
            </Button>
            {quoteResult ? (
              <div className='space-y-1.5 rounded-sm border border-accent/20 bg-accent/5 p-3 text-[11px]'>
                <div className='flex flex-wrap items-center gap-2'>
                  <Badge variant='accent'>{t('console.discounts.quote.multiplier')}: {quoteResult.multiplier}</Badge>
                  {quoteResult.rule.rule_name ? (
                    <Badge variant='outline'>{quoteResult.rule.rule_name}</Badge>
                  ) : (
                    <Badge variant='default'>{t('console.discounts.quote.noRule')}</Badge>
                  )}
                </div>
                {quoteResult.base_group_ratio !== undefined ? (
                  <p className='text-muted'>
                    {t('console.discounts.quote.groupRatio')}: {quoteResult.base_group_ratio} →{' '}
                    {quoteResult.effective_group_ratio}
                  </p>
                ) : null}
                {quoteResult.discounted_amount !== undefined ? (
                  <p className='text-muted'>
                    {t('console.discounts.quote.payable')}: {quoteResult.amount} → {quoteResult.discounted_amount}
                  </p>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.discounts.audit.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.discounts.audit.description')}</p>
          </div>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.discounts.audit.action')}</TableHead>
                <TableHead>{t('console.discounts.audit.rule')}</TableHead>
                <TableHead>{t('console.discounts.audit.operator')}</TableHead>
                <TableHead>{t('console.discounts.audit.changes')}</TableHead>
                <TableHead className='text-right'>{t('console.discounts.audit.time')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {auditRemote.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className='py-8 text-center text-[11px] text-subtle'>
                    {t('console.discounts.audit.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                auditRemote.data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className='pl-5 text-[11px]'>{t(`console.discounts.audit.${item.action}`)}</TableCell>
                    <TableCell className='font-mono text-[11px]'>#{item.rule_id}</TableCell>
                    <TableCell className='font-mono text-[11px]'>{item.operator_id || '-'}</TableCell>
                    <TableCell className='max-w-[360px] truncate font-mono text-[10px] text-subtle' title={`${item.before_json} ${item.after_json}`}>
                      {item.after_json || item.before_json || '-'}
                    </TableCell>
                    <TableCell className='text-right text-[10.5px] text-subtle'>
                      {item.created_at ? formatDate(item.created_at * 1000, locale) : '-'}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={ruleDialog} onOpenChange={setRuleDialog}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>
              {ruleDraft.id ? t('console.discounts.rules.edit') : t('console.discounts.rules.add')}
            </DialogTitle>
            <DialogDescription>{t('console.discounts.rules.dialogDescription')}</DialogDescription>
          </DialogHeader>
          <div className='grid gap-3 sm:grid-cols-2'>
            <div className='sm:col-span-2'>
              <Label>{t('console.discounts.rules.name')}</Label>
              <Input
                value={ruleDraft.name}
                onChange={(event) => setRuleDraft((current) => ({ ...current, name: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.discounts.rules.targetType')}</Label>
              <Select
                value={ruleDraft.target_type}
                onValueChange={(value) => setRuleDraft((current) => ({ ...current, target_type: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {targetTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {t(`console.discounts.target.${type}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('console.discounts.rules.targetValue')}</Label>
              <Input
                value={ruleDraft.target_value}
                placeholder={ruleDraft.target_type === 'user' ? '123' : 'vip'}
                onChange={(event) => setRuleDraft((current) => ({ ...current, target_value: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.discounts.rules.scene')}</Label>
              <Select
                value={ruleDraft.scene}
                onValueChange={(value) => setRuleDraft((current) => ({ ...current, scene: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {scenes.map((scene) => (
                    <SelectItem key={scene} value={scene}>
                      {t(`console.discounts.scene.${scene}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('console.discounts.rules.model')}</Label>
              <Input
                value={ruleDraft.model_pattern}
                placeholder='* or gpt-*'
                onChange={(event) => setRuleDraft((current) => ({ ...current, model_pattern: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.discounts.rules.multiplier')}</Label>
              <Input
                type='number'
                step='0.01'
                min='0.01'
                max='1'
                value={ruleDraft.multiplier}
                onChange={(event) =>
                  setRuleDraft((current) => ({ ...current, multiplier: Number(event.target.value) || 1 }))
                }
              />
            </div>
            <div>
              <Label>{t('console.discounts.rules.priority')}</Label>
              <Input
                type='number'
                value={ruleDraft.priority}
                onChange={(event) =>
                  setRuleDraft((current) => ({ ...current, priority: Number(event.target.value) || 100 }))
                }
              />
            </div>
            <div>
              <Label>{t('console.discounts.rules.effectiveFrom')}</Label>
              <Input
                type='datetime-local'
                value={toDateTimeLocal(ruleDraft.effective_from)}
                onChange={(event) =>
                  setRuleDraft((current) => ({
                    ...current,
                    effective_from: fromDateTimeLocal(event.target.value),
                  }))
                }
              />
            </div>
            <div>
              <Label>{t('console.discounts.rules.effectiveTo')}</Label>
              <Input
                type='datetime-local'
                value={toDateTimeLocal(ruleDraft.effective_to)}
                onChange={(event) =>
                  setRuleDraft((current) => ({
                    ...current,
                    effective_to: fromDateTimeLocal(event.target.value),
                  }))
                }
              />
            </div>
            <div className='sm:col-span-2'>
              <Label>{t('console.discounts.rules.remark')}</Label>
              <Textarea
                value={ruleDraft.remark}
                onChange={(event) => setRuleDraft((current) => ({ ...current, remark: event.target.value }))}
              />
            </div>
            <div className='flex items-end'>
              <div className='flex w-full items-center justify-between rounded-sm border border-line/70 px-3 py-2'>
                <span className='text-[11px]'>{t('console.discounts.rules.enabled')}</span>
                <Switch
                  checked={ruleDraft.enabled}
                  onCheckedChange={(checked) => setRuleDraft((current) => ({ ...current, enabled: checked }))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setRuleDialog(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={saveRule} disabled={savingRule}>
              {savingRule ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteRule)}
        onOpenChange={(open) => {
          if (!open) setDeleteRule(null)
        }}
        title={t('console.discounts.rules.deleteTitle')}
        description={t('console.discounts.rules.deleteDescription')}
        confirmLabel={t('console.discounts.rules.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onConfirm={removeRule}
      />
    </div>
  )
}
