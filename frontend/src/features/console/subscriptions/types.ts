export type Plan = {
  id: number
  title: string
  subtitle?: string
  price_amount: number
  currency: string
  duration_unit: string
  duration_value: number
  custom_seconds?: number
  total_amount: number
  enabled: boolean
  sort_order: number
  allow_balance_pay?: boolean
  allow_wallet_overflow?: boolean
  stripe_price_id?: string
  creem_product_id?: string
  waffo_pancake_product_id?: string
  max_purchase_per_user?: number
  quota_reset_period?: string
  quota_reset_custom_seconds?: number
  upgrade_group?: string
  downgrade_group?: string
  created_at?: number
}

export type PlanRow = { plan: Plan }

export type SelfSubscription = {
  id: number
  user_id?: number
  plan_id: number
  amount_total: number
  amount_used: number
  start_time: number
  end_time: number
  status: string
  source?: string
  last_reset_time?: number
  next_reset_time?: number
  upgrade_group?: string
  downgrade_group?: string
}

export type SubscriptionSummary = {
  subscription: SelfSubscription
}

export type SubscriptionSelf = {
  billing_preference?: string
  subscriptions?: SubscriptionSummary[]
  all_subscriptions?: SubscriptionSummary[]
}

export type PaymentMethodOption = {
  name?: string
  type?: string
  color?: string
  icon?: string
  min_topup?: string
}

export type TopupInfo = {
  payment_compliance_confirmed?: boolean
  enable_online_topup?: boolean
  enable_stripe_topup?: boolean
  enable_creem_topup?: boolean
  enable_waffo_pancake_topup?: boolean
  pay_methods?: PaymentMethodOption[]
}
