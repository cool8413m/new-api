import {
  CreditCard,
  FileText,
  KeyRound,
  ServerCog,
  Settings2,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react'

import type { FieldGroup } from './setting-field'

export type SettingsSection = {
  id: string
  label: string
  icon: typeof Settings2
  description: string
  groups?: FieldGroup[]
  panel?: 'passkey' | 'policies' | 'model-pricing' | 'maintenance'
}

const yesNoOptions = [
  { value: 'true', label: 'Enabled' },
  { value: 'false', label: 'Disabled' },
]

export const settingsSections: SettingsSection[] = [
  {
    id: 'site',
    label: 'console.settings.site',
    icon: Settings2,
    description: 'Identity, legal copy and the words that appear on public pages.',
    groups: [
      {
        id: 'identity',
        label: 'System information',
        fields: [
          { key: 'SystemName', label: 'System name', type: 'text', placeholder: 'New API' },
          { key: 'Logo', label: 'Logo URL', type: 'text', placeholder: 'https://example.com/logo.svg' },
          { key: 'ServerAddress', label: 'Site URL', type: 'text', placeholder: 'https://example.com' },
          {
            key: 'TaskPublicAddress',
            label: 'Task public URL',
            type: 'text',
            description: 'Public HTTP(S) base URL used for task callbacks and artifact links.',
            placeholder: 'https://example.com',
          },
          {
            key: 'general_setting.docs_link',
            label: 'Documentation link',
            type: 'text',
            placeholder: 'https://docs.example.com',
          },
        ],
      },
      {
        id: 'copy',
        label: 'Public copy',
        fields: [
          { key: 'Footer', label: 'Footer HTML', type: 'textarea', description: 'Rendered verbatim in the public footer.' },
          { key: 'About', label: 'About page', type: 'textarea' },
          { key: 'HomePageContent', label: 'Home page content', type: 'textarea' },
          { key: 'legal.user_agreement', label: 'User agreement', type: 'textarea' },
          { key: 'legal.privacy_policy', label: 'Privacy policy', type: 'textarea' },
        ],
      },
      {
        id: 'navigation',
        label: 'Navigation modules',
        fields: [
          {
            key: 'HeaderNavModules',
            label: 'Header navigation JSON',
            type: 'textarea',
            description: 'JSON object that controls the public header navigation modules.',
          },
          {
            key: 'SidebarModulesAdmin',
            label: 'Admin sidebar JSON',
            type: 'textarea',
            description: 'JSON object that controls visibility of console sidebar modules.',
          },
        ],
      },
    ],
  },
  {
    id: 'auth',
    label: 'console.settings.auth',
    icon: KeyRound,
    description: 'How people create an account and prove who they are.',
    groups: [
      {
        id: 'basic',
        label: 'Basic authentication',
        fields: [
          { key: 'PasswordLoginEnabled', label: 'Password login', type: 'switch' },
          { key: 'PasswordRegisterEnabled', label: 'Password registration', type: 'switch' },
          { key: 'EmailVerificationEnabled', label: 'Email verification', type: 'switch' },
          { key: 'RegisterEnabled', label: 'Registration open', type: 'switch' },
          { key: 'EmailDomainRestrictionEnabled', label: 'Restrict email domains', type: 'switch' },
          {
            key: 'EmailAliasRestrictionEnabled',
            label: 'Restrict email aliases',
            type: 'switch',
            description: 'Block email aliases such as user+alias@domain.com.',
          },
          {
            key: 'EmailDomainWhitelist',
            label: 'Allowed email domains',
            type: 'text',
            placeholder: 'example.com,company.com',
            description: 'Comma-separated list of allowed domains.',
          },
        ],
      },
      {
        id: 'oauth',
        label: 'OAuth integrations',
        fields: [
          { key: 'GitHubOAuthEnabled', label: 'GitHub OAuth', type: 'switch' },
          { key: 'GitHubClientId', label: 'GitHub client ID', type: 'text' },
          { key: 'GitHubClientSecret', label: 'GitHub client secret', type: 'text', secret: true },
          { key: 'LinuxDOOAuthEnabled', label: 'LinuxDO OAuth', type: 'switch' },
          { key: 'LinuxDOClientId', label: 'LinuxDO client ID', type: 'text' },
          { key: 'LinuxDOClientSecret', label: 'LinuxDO client secret', type: 'text', secret: true },
          { key: 'LinuxDOMinimumTrustLevel', label: 'LinuxDO minimum trust level', type: 'number' },
          { key: 'TelegramOAuthEnabled', label: 'Telegram OAuth', type: 'switch' },
          { key: 'telegram.client_id', label: 'Telegram client ID', type: 'text' },
          { key: 'telegram.client_secret', label: 'Telegram client secret', type: 'text', secret: true },
          { key: 'TelegramBotToken', label: 'Telegram bot token', type: 'text', secret: true },
          { key: 'TelegramBotName', label: 'Telegram bot name', type: 'text' },
          { key: 'discord.enabled', label: 'Discord OAuth', type: 'switch' },
          { key: 'discord.client_id', label: 'Discord client ID', type: 'text' },
          { key: 'discord.client_secret', label: 'Discord client secret', type: 'text', secret: true },
          { key: 'oidc.enabled', label: 'OIDC login', type: 'switch' },
          { key: 'oidc.display_name', label: 'OIDC display name', type: 'text' },
          { key: 'oidc.client_id', label: 'OIDC client ID', type: 'text' },
          { key: 'oidc.client_secret', label: 'OIDC client secret', type: 'text', secret: true },
          { key: 'oidc.well_known', label: 'OIDC well-known URL', type: 'text', placeholder: 'https://idp.example.com/.well-known/openid-configuration' },
          { key: 'oidc.authorization_endpoint', label: 'OIDC authorization endpoint', type: 'text' },
          { key: 'oidc.token_endpoint', label: 'OIDC token endpoint', type: 'text' },
          { key: 'oidc.user_info_endpoint', label: 'OIDC user info endpoint', type: 'text' },
          { key: 'WeChatAuthEnabled', label: 'WeChat login', type: 'switch' },
          { key: 'WeChatServerAddress', label: 'WeChat server address', type: 'text' },
          { key: 'WeChatServerToken', label: 'WeChat server token', type: 'text', secret: true },
          { key: 'WeChatAccountQRCodeImageURL', label: 'WeChat QR code image URL', type: 'text' },
        ],
      },
      {
        id: 'turnstile',
        label: 'Bot protection',
        fields: [
          { key: 'TurnstileCheckEnabled', label: 'Turnstile challenge', type: 'switch' },
          { key: 'TurnstileSiteKey', label: 'Turnstile site key', type: 'text' },
          { key: 'TurnstileSecretKey', label: 'Turnstile secret key', type: 'text', secret: true },
        ],
      },
    ],
  },
  {
    id: 'passkey',
    label: 'Passkey authentication',
    icon: KeyRound,
    description: 'Passkey enrollment and the trusted domains used by WebAuthn.',
    panel: 'passkey',
  },
  {
    id: 'billing',
    label: 'console.settings.billing',
    icon: SlidersHorizontal,
    description: 'The economics of a request and how they are displayed.',
    groups: [
      {
        id: 'quota-currency',
        label: 'Quota and currency',
        fields: [
          {
            key: 'QuotaPerUnit',
            label: 'Quota per unit',
            type: 'number',
            description: 'Number of quota units that represent one display unit.',
          },
          { key: 'USDExchangeRate', label: 'USD exchange rate', type: 'number' },
          {
            key: 'general_setting.quota_display_type',
            label: 'Quota display mode',
            type: 'select',
            options: [
              { value: 'USD', label: 'USD' },
              { value: 'CNY', label: 'CNY' },
              { value: 'CUSTOM', label: 'Custom currency' },
              { value: 'TOKENS', label: 'Tokens only' },
            ],
          },
          { key: 'general_setting.custom_currency_symbol', label: 'Custom currency symbol', type: 'text', placeholder: '¥' },
          { key: 'general_setting.custom_currency_exchange_rate', label: 'Custom currency exchange rate', type: 'number' },
          { key: 'DisplayInCurrencyEnabled', label: 'Display usage in currency', type: 'switch' },
          { key: 'DisplayTokenStatEnabled', label: 'Display token statistics', type: 'switch' },
        ],
      },
      {
        id: 'quota-rewards',
        label: 'Quota and rewards',
        fields: [
          { key: 'QuotaForNewUser', label: 'New user quota', type: 'number' },
          { key: 'QuotaForInviter', label: 'Inviter reward', type: 'number' },
          { key: 'QuotaForInvitee', label: 'Invitee reward', type: 'number' },
          { key: 'TopUpLink', label: 'Top-up link', type: 'text', placeholder: 'https://example.com/topup' },
          {
            key: 'quota_setting.enable_free_model_pre_consume',
            label: 'Pre-consume for free models',
            type: 'switch',
          },
          { key: 'quota_setting.trust_quota_usd', label: 'Trust quota threshold (USD)', type: 'number' },
          { key: 'quota_setting.pre_consume_multiplier', label: 'Input pre-consume multiplier', type: 'number' },
        ],
      },
      {
        id: 'group-ratios',
        label: 'Group ratios',
        fields: [
          { key: 'TopupGroupRatio', label: 'Top-up group ratio JSON', type: 'textarea' },
          { key: 'GroupRatio', label: 'Group ratio JSON', type: 'textarea' },
          { key: 'UserUsableGroups', label: 'User usable groups JSON', type: 'textarea' },
          { key: 'GroupGroupRatio', label: 'Group to group ratio JSON', type: 'textarea' },
          { key: 'AutoGroups', label: 'Auto groups JSON', type: 'textarea' },
          { key: 'MaxTokenAutoGroups', label: 'Max auto groups per token', type: 'number' },
          { key: 'DefaultUseAutoGroup', label: 'Use auto group by default', type: 'switch' },
          { key: 'group_ratio_setting.group_special_usable_group', label: 'Special usable groups JSON', type: 'textarea' },
        ],
      },
      {
        id: 'checkin',
        label: 'Check-in rewards',
        fields: [
          { key: 'checkin_setting.enabled', label: 'Enable check-in rewards', type: 'switch' },
          { key: 'checkin_setting.min_quota', label: 'Minimum check-in quota', type: 'number' },
          { key: 'checkin_setting.max_quota', label: 'Maximum check-in quota', type: 'number' },
        ],
      },
    ],
  },
  {
    id: 'payments',
    label: 'console.settings.payments',
    icon: CreditCard,
    description:
      'Payment providers, secret keys and top-up configuration. Secret values are write-only; leave a secret blank to keep the current value. Payment features may stay locked until compliance is confirmed.',
    groups: [
      {
        id: 'general',
        label: 'General payment settings',
        fields: [
          { key: 'PayMethods', label: 'Payment methods (JSON)', type: 'textarea', description: 'Array of enabled payment methods. The type value drives the flow: stripe, creem, waffo, waffo_pancake, or an Epay type.' },
          { key: 'PayAddress', label: 'Payment address', type: 'text', placeholder: 'https://pay.example.com' },
          { key: 'Price', label: 'Price per unit', type: 'number' },
          { key: 'MinTopUp', label: 'Minimum top-up', type: 'number' },
          { key: 'payment_setting.amount_options', label: 'Amount options (JSON)', type: 'textarea' },
          { key: 'payment_setting.amount_discount', label: 'Amount discounts (JSON)', type: 'textarea' },
          { key: 'CustomCallbackAddress', label: 'Custom callback address', type: 'text', placeholder: 'https://example.com' },
        ],
      },
      {
        id: 'epay',
        label: 'EPAY',
        fields: [
          { key: 'EpayId', label: 'EPAY merchant ID', type: 'text' },
          { key: 'EpayKey', label: 'EPAY merchant key', type: 'text', secret: true },
          { key: 'payment_setting.epay_sign_type', label: 'EPAY signature type', type: 'select', options: [{ value: 'MD5', label: 'MD5' }, { value: 'RSA', label: 'RSA' }] },
          { key: 'payment_setting.epay_merchant_private_key', label: 'EPAY merchant private key', type: 'textarea', secret: true },
          { key: 'payment_setting.epay_platform_public_key', label: 'EPAY platform public key', type: 'textarea' },
        ],
      },
      {
        id: 'stripe',
        label: 'Stripe',
        fields: [
          { key: 'StripeApiSecret', label: 'Stripe API secret', type: 'text', secret: true, placeholder: 'sk_live_...' },
          { key: 'StripeWebhookSecret', label: 'Stripe webhook secret', type: 'text', secret: true, placeholder: 'whsec_...' },
          { key: 'StripePriceId', label: 'Stripe price ID', type: 'text', placeholder: 'price_...' },
          { key: 'StripeUnitPrice', label: 'Stripe unit price', type: 'number' },
          { key: 'StripeMinTopUp', label: 'Stripe minimum top-up', type: 'number' },
          { key: 'StripePromotionCodesEnabled', label: 'Stripe promotion codes', type: 'switch' },
        ],
      },
      {
        id: 'creem',
        label: 'Creem',
        fields: [
          { key: 'CreemApiKey', label: 'Creem API key', type: 'text', secret: true },
          { key: 'CreemWebhookSecret', label: 'Creem webhook secret', type: 'text', secret: true },
          { key: 'CreemTestMode', label: 'Creem test mode', type: 'switch' },
          { key: 'CreemProducts', label: 'Creem products (JSON)', type: 'textarea' },
        ],
      },
      {
        id: 'waffo',
        label: 'Waffo',
        fields: [
          { key: 'WaffoEnabled', label: 'Waffo enabled', type: 'switch' },
          { key: 'WaffoMerchantId', label: 'Waffo merchant ID', type: 'text' },
          { key: 'WaffoApiKey', label: 'Waffo API key', type: 'text', secret: true },
          { key: 'WaffoPrivateKey', label: 'Waffo private key', type: 'textarea', secret: true },
          { key: 'WaffoPublicCert', label: 'Waffo public certificate', type: 'textarea' },
          { key: 'WaffoSandbox', label: 'Waffo sandbox mode', type: 'switch' },
          { key: 'WaffoSandboxApiKey', label: 'Waffo sandbox API key', type: 'text', secret: true },
          { key: 'WaffoSandboxPrivateKey', label: 'Waffo sandbox private key', type: 'textarea', secret: true },
          { key: 'WaffoSandboxPublicCert', label: 'Waffo sandbox public certificate', type: 'textarea' },
          { key: 'WaffoCurrency', label: 'Waffo currency', type: 'text', placeholder: 'USD' },
          { key: 'WaffoUnitPrice', label: 'Waffo unit price', type: 'number' },
          { key: 'WaffoMinTopUp', label: 'Waffo minimum top-up', type: 'number' },
          { key: 'WaffoNotifyUrl', label: 'Waffo notify URL', type: 'text' },
          { key: 'WaffoReturnUrl', label: 'Waffo return URL', type: 'text' },
          { key: 'WaffoPayMethods', label: 'Waffo pay methods (JSON)', type: 'textarea' },
        ],
      },
      {
        id: 'waffo-pancake',
        label: 'Waffo Pancake',
        fields: [
          { key: 'WaffoPancakeMerchantID', label: 'Waffo Pancake merchant ID', type: 'text' },
          { key: 'WaffoPancakePrivateKey', label: 'Waffo Pancake private key', type: 'textarea', secret: true },
          { key: 'WaffoPancakeReturnURL', label: 'Waffo Pancake return URL', type: 'text' },
          { key: 'WaffoPancakeStoreID', label: 'Waffo Pancake store ID', type: 'text' },
          { key: 'WaffoPancakeProductID', label: 'Waffo Pancake product ID', type: 'text' },
        ],
      },
    ],
  },
  {
    id: 'models',
    label: 'console.settings.models',
    icon: FileText,
    description: 'How the catalog is displayed, normalised and priced.',
    groups: [
      {
        id: 'pricing',
        label: 'Model pricing maps',
        fields: [
          { key: 'ModelPrice', label: 'Model price overrides', type: 'textarea', description: 'JSON map of model name to fixed request price.' },
          { key: 'ModelRatio', label: 'Model ratios', type: 'textarea', description: 'JSON map of model name to input ratio.' },
          { key: 'CompletionRatio', label: 'Completion ratios', type: 'textarea' },
          { key: 'CacheRatio', label: 'Cache ratios', type: 'textarea' },
          { key: 'CreateCacheRatio', label: 'Cache write ratios', type: 'textarea' },
          { key: 'ImageRatio', label: 'Image ratios', type: 'textarea' },
          { key: 'AudioRatio', label: 'Audio ratios', type: 'textarea' },
          { key: 'AudioCompletionRatio', label: 'Audio completion ratios', type: 'textarea' },
          { key: 'ExposeRatioEnabled', label: 'Expose ratios', type: 'switch' },
          { key: 'billing_setting.billing_mode', label: 'Billing modes JSON', type: 'textarea', description: 'JSON map of model name to billing mode.' },
          { key: 'billing_setting.billing_expr', label: 'Billing expressions JSON', type: 'textarea' },
          { key: 'billing_setting.plugin_billing_expr', label: 'Plugin billing expressions JSON', type: 'textarea' },
          { key: 'tool_price_setting.prices', label: 'Tool prices JSON', type: 'textarea' },
        ],
      },
      {
        id: 'global',
        label: 'Global model configuration',
        fields: [
          { key: 'global.pass_through_request_enabled', label: 'Enable request passthrough', type: 'switch' },
          { key: 'global.thinking_model_blacklist', label: 'Thinking model blacklist JSON', type: 'textarea' },
          { key: 'global.chat_completions_to_responses_policy', label: 'Chat completions to responses policy JSON', type: 'textarea' },
          { key: 'general_setting.ping_interval_enabled', label: 'Enable ping interval', type: 'switch' },
          { key: 'general_setting.ping_interval_seconds', label: 'Ping interval seconds', type: 'number' },
        ],
      },
      {
        id: 'gemini',
        label: 'Gemini',
        fields: [
          { key: 'gemini.safety_settings', label: 'Gemini safety settings JSON', type: 'textarea' },
          { key: 'gemini.version_settings', label: 'Gemini version settings JSON', type: 'textarea' },
          { key: 'gemini.supported_imagine_models', label: 'Gemini image models JSON', type: 'textarea' },
          { key: 'gemini.thinking_adapter_enabled', label: 'Gemini thinking adapter', type: 'switch' },
          { key: 'gemini.thinking_adapter_budget_tokens_percentage', label: 'Gemini thinking budget percentage', type: 'number' },
          { key: 'gemini.function_call_thought_signature_enabled', label: 'Gemini function call thought signature', type: 'switch' },
          { key: 'gemini.remove_function_response_id_enabled', label: 'Gemini remove function response ID', type: 'switch' },
        ],
      },
      {
        id: 'claude',
        label: 'Claude',
        fields: [
          { key: 'claude.model_headers_settings', label: 'Claude model header settings JSON', type: 'textarea' },
          { key: 'claude.default_max_tokens', label: 'Claude default max tokens JSON', type: 'textarea' },
          { key: 'claude.thinking_adapter_enabled', label: 'Claude thinking adapter', type: 'switch' },
          { key: 'claude.thinking_adapter_budget_tokens_percentage', label: 'Claude thinking budget percentage', type: 'number' },
        ],
      },
      {
        id: 'grok',
        label: 'Grok',
        fields: [
          { key: 'grok.violation_deduction_enabled', label: 'Enable Grok violation deduction', type: 'switch' },
          { key: 'grok.violation_deduction_amount', label: 'Grok violation deduction amount', type: 'number' },
        ],
      },
      {
        id: 'deployment',
        label: 'Model deployment',
        fields: [
          { key: 'model_deployment.ionet.enabled', label: 'Enable io.net deployment', type: 'switch' },
          { key: 'model_deployment.ionet.api_key', label: 'io.net API key', type: 'text', secret: true },
        ],
      },
    ],
  },
  {
    id: 'model-pricing',
    label: 'Model pricing',
    icon: SlidersHorizontal,
    description: 'Per-model pricing stored through the dedicated model pricing endpoint.',
    panel: 'model-pricing',
  },
  {
    id: 'operations',
    label: 'console.settings.operations',
    icon: SlidersHorizontal,
    description: 'Retention, performance and the quiet machinery.',
    groups: [
      {
        id: 'behavior',
        label: 'System behavior',
        fields: [
          { key: 'DefaultCollapseSidebar', label: 'Collapse sidebar by default', type: 'switch' },
          { key: 'DemoSiteEnabled', label: 'Demo site mode', type: 'switch' },
          { key: 'SelfUseModeEnabled', label: 'Self-use mode', type: 'switch' },
        ],
      },
      {
        id: 'email',
        label: 'Email and notifications',
        fields: [
          {
            key: 'EmailProvider',
            label: 'Email provider',
            type: 'select',
            options: [
              { value: 'smtp', label: 'SMTP' },
              { value: 'resend', label: 'Resend' },
            ],
          },
          { key: 'SMTPServer', label: 'SMTP server', type: 'text' },
          { key: 'SMTPPort', label: 'SMTP port', type: 'number' },
          { key: 'SMTPAccount', label: 'SMTP account', type: 'text' },
          { key: 'SMTPFrom', label: 'SMTP from address', type: 'text' },
          { key: 'SMTPToken', label: 'SMTP token', type: 'text', secret: true },
          { key: 'SMTPSSLEnabled', label: 'SMTP SSL', type: 'switch' },
          { key: 'SMTPStartTLSEnabled', label: 'SMTP STARTTLS', type: 'switch' },
          { key: 'SMTPInsecureSkipVerify', label: 'SMTP skip TLS verification', type: 'switch' },
          { key: 'SMTPForceAuthLogin', label: 'SMTP force AUTH LOGIN', type: 'switch' },
          { key: 'ResendApiKey', label: 'Resend API key', type: 'text', secret: true },
          { key: 'ResendFrom', label: 'Resend from address', type: 'text' },
          { key: 'QuotaRemindEnabled', label: 'Quota reminder emails', type: 'switch' },
          {
            key: 'QuotaRemindThreshold',
            label: 'Quota reminder threshold',
            type: 'number',
            description: 'Stored in quota units; a reminder is sent when the remaining quota falls below this value.',
          },
        ],
      },
      {
        id: 'worker',
        label: 'Worker proxy',
        fields: [
          { key: 'WorkerUrl', label: 'Worker URL', type: 'text', placeholder: 'https://worker.example.workers.dev' },
          { key: 'WorkerValidKey', label: 'Worker access key', type: 'text', secret: true },
          { key: 'WorkerAllowHttpImageRequestEnabled', label: 'Allow HTTP image requests', type: 'switch' },
        ],
      },
      {
        id: 'logs',
        label: 'Log maintenance',
        fields: [
          { key: 'LogConsumeEnabled', label: 'Record consume logs', type: 'switch' },
          { key: 'log_setting.user_export_enabled', label: 'Allow users to export logs', type: 'switch' },
          { key: 'log_setting.max_range_days', label: 'Max log range (days)', type: 'number' },
          { key: 'system_task_setting.retention_days', label: 'Task retention (days)', type: 'number' },
        ],
      },
      {
        id: 'performance',
        label: 'Performance',
        fields: [
          { key: 'performance_setting.disk_cache_enabled', label: 'Disk cache', type: 'switch' },
          { key: 'performance_setting.disk_cache_threshold_mb', label: 'Disk cache threshold (MB)', type: 'number' },
          { key: 'performance_setting.disk_cache_max_size_mb', label: 'Disk cache max size (MB)', type: 'number' },
          { key: 'performance_setting.disk_cache_path', label: 'Disk cache path', type: 'text' },
          { key: 'performance_setting.monitor_enabled', label: 'Performance monitor', type: 'switch' },
          { key: 'performance_setting.monitor_cpu_threshold', label: 'CPU alert threshold (%)', type: 'number' },
          { key: 'performance_setting.monitor_memory_threshold', label: 'Memory alert threshold (%)', type: 'number' },
          { key: 'performance_setting.monitor_disk_threshold', label: 'Disk alert threshold (%)', type: 'number' },
        ],
      },
      {
        id: 'metrics',
        label: 'Model performance metrics',
        fields: [
          { key: 'perf_metrics_setting.enabled', label: 'Enable model performance metrics', type: 'switch' },
          { key: 'perf_metrics_setting.flush_interval', label: 'Metrics flush interval (minutes)', type: 'number' },
          {
            key: 'perf_metrics_setting.bucket_time',
            label: 'Metrics aggregation bucket',
            type: 'select',
            options: [
              { value: 'minute', label: '1 minute' },
              { value: '5min', label: '5 minutes' },
              { value: 'hour', label: '1 hour' },
            ],
          },
          { key: 'perf_metrics_setting.retention_days', label: 'Metrics retention days', type: 'number' },
        ],
      },
    ],
  },
  {
    id: 'policies',
    label: 'console.settings.policies',
    icon: ShieldCheck,
    description: 'Routing sessions, retry budget and channel health checks.',
    panel: 'policies',
  },
  {
    id: 'security',
    label: 'console.settings.security',
    icon: ShieldCheck,
    description: 'Perimeter controls for the gateway and its console.',
    groups: [
      {
        id: 'rate-limit',
        label: 'Rate limiting',
        fields: [
          { key: 'ModelRequestRateLimitEnabled', label: 'Enable rate limiting', type: 'switch' },
          { key: 'ModelRequestRateLimitDurationMinutes', label: 'Rate limit period (minutes)', type: 'number' },
          { key: 'ModelRequestRateLimitCount', label: 'Max requests per period', type: 'number' },
          { key: 'ModelRequestRateLimitSuccessCount', label: 'Max successful requests', type: 'number' },
          {
            key: 'ModelRequestRateLimitGroup',
            label: 'Group rate limits JSON',
            type: 'textarea',
            description: 'JSON object mapping group names to [maxRequests, maxSuccess].',
          },
        ],
      },
      {
        id: 'ssrf',
        label: 'SSRF protection',
        fields: [
          { key: 'fetch_setting.enable_ssrf_protection', label: 'Enable SSRF protection', type: 'switch' },
          { key: 'fetch_setting.allow_private_ip', label: 'Allow private IP addresses', type: 'switch' },
          { key: 'fetch_setting.domain_filter_mode', label: 'Domain filter mode', type: 'select', options: yesNoOptions },
          {
            key: 'fetch_setting.domain_list',
            label: 'Domain filter list JSON',
            type: 'textarea',
            description: 'JSON array of domains. Used as a whitelist or blacklist according to the domain filter mode.',
            placeholder: '["example.com"]',
          },
          { key: 'fetch_setting.ip_filter_mode', label: 'IP filter mode', type: 'select', options: yesNoOptions },
          {
            key: 'fetch_setting.ip_list',
            label: 'IP filter list JSON',
            type: 'textarea',
            description: 'JSON array of IP addresses or CIDR ranges.',
            placeholder: '["10.0.0.0/8"]',
          },
          {
            key: 'fetch_setting.allowed_ports',
            label: 'Allowed ports JSON',
            type: 'textarea',
            description: 'JSON array of allowed ports. Empty means all ports.',
            placeholder: '["80","443"]',
          },
          { key: 'fetch_setting.apply_ip_filter_for_domain', label: 'Apply IP filter to resolved domains', type: 'switch' },
        ],
      },
      {
        id: 'tokens',
        label: 'Token limits',
        fields: [
          { key: 'token_setting.max_user_tokens', label: 'Maximum tokens per user', type: 'number' },
        ],
      },
    ],
  },
  {
    id: 'content',
    label: 'console.settings.content',
    icon: FileText,
    description: 'Announcements, FAQ and dashboard panels.',
    groups: [
      {
        id: 'console',
        label: 'Console content',
        fields: [
          { key: 'Notice', label: 'System notice', type: 'textarea' },
          { key: 'console_setting.api_info_enabled', label: 'Show API info panel', type: 'switch' },
          { key: 'console_setting.api_info', label: 'API info panel JSON', type: 'textarea' },
          { key: 'console_setting.announcements_enabled', label: 'Show announcements', type: 'switch' },
          { key: 'console_setting.announcements', label: 'Announcements JSON', type: 'textarea' },
          { key: 'console_setting.faq_enabled', label: 'Show FAQ', type: 'switch' },
          { key: 'console_setting.faq', label: 'FAQ JSON', type: 'textarea' },
          { key: 'console_setting.uptime_kuma_enabled', label: 'Show Uptime Kuma', type: 'switch' },
          { key: 'console_setting.uptime_kuma_groups', label: 'Uptime Kuma groups JSON', type: 'textarea' },
        ],
      },
      {
        id: 'dashboard',
        label: 'Data dashboard',
        fields: [
          { key: 'DataExportEnabled', label: 'Enable data dashboard', type: 'switch' },
          { key: 'DataExportInterval', label: 'Dashboard refresh interval (minutes)', type: 'number' },
          {
            key: 'DataExportDefaultTime',
            label: 'Dashboard default granularity',
            type: 'select',
            options: [
              { value: 'hour', label: 'Hour' },
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
            ],
          },
        ],
      },
      {
        id: 'chat',
        label: 'Chat presets',
        fields: [
          { key: 'Chats', label: 'Chat presets JSON', type: 'textarea' },
        ],
      },
      {
        id: 'drawing',
        label: 'Drawing',
        fields: [
          { key: 'DrawingEnabled', label: 'Enable drawing features', type: 'switch' },
          { key: 'MjNotifyEnabled', label: 'Allow upstream callbacks', type: 'switch' },
          { key: 'MjAccountFilterEnabled', label: 'Allow account filter parameter', type: 'switch' },
          { key: 'MjForwardUrlEnabled', label: 'Rewrite callback URLs to the local server', type: 'switch' },
          { key: 'MjModeClearEnabled', label: 'Clear mode flags in prompts', type: 'switch' },
          { key: 'MjActionCheckSuccessEnabled', label: 'Require job success before follow-up actions', type: 'switch' },
        ],
      },
    ],
  },
  {
    id: 'maintenance',
    label: 'console.settings.maintenance',
    icon: ServerCog,
    description: 'Runtime version and update status.',
    panel: 'maintenance',
  },
]
