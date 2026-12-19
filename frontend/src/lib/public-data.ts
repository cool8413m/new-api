import 'server-only'

import { cache } from 'react'

export type PublicModelFAQ = {
  question: string
  answer: string
}

export type PublicModelDoc = {
  model_name: string
  content: string
  seo_title: string
  seo_description: string
  seo_keywords: string
  geo_summary: string
  faq: PublicModelFAQ[]
}



export type PublicModelProtocol = {
  protocol: string
  path?: string
  query_path?: string
  supports?: string[]
  media?: string
  native?: boolean
  provider?: string
  plugin_key?: string
}

export type PublicModelProtocols = {
  model_name: string
  task_model: boolean
  plugin_key?: string
  protocols: PublicModelProtocol[]
}

export type PublicModel = {
  id: string
  name: string
  provider: string
  description: string
  icon?: string
  input: number
  output: number
  cache: number
  context: string
  tags: string[]
  groups: string[]
  endpoints: string[]
  doc?: PublicModelDoc
}

export type PublicErrorCatalogItem = {
  code: string
  category: string
  retryable: boolean
  http_status: number
  messages: Record<string, string>
}

export type PublicStatus = {
  systemName: string
  logo: string
  footerHtml: string
  docsLink: string
  version: string
  startTime: number
  pricingEnabled: boolean
  rankingsEnabled: boolean
  registerEnabled: boolean
  passwordLoginEnabled: boolean
}

export type RankingRow = {
  id: string
  model: string
  provider: string
  requests: number
  tokens: number
  share: number
  growth: number
}

const API_ORIGIN = process.env.API_ORIGIN ?? 'http://localhost:3100'

export const fallbackModels: PublicModel[] = [
  {
    id: 'gpt-5.2',
    name: 'GPT-5.2',
    provider: 'OpenAI',
    description:
      'Flagship reasoning and multimodal model for complex agentic work, with a 400K context window.',
    input: 1.25,
    output: 10,
    cache: 0.125,
    context: '400K',
    tags: ['Reasoning', 'Vision', 'Tools'],
    groups: ['default', 'premium'],
    endpoints: ['chat', 'responses'],
  },
  {
    id: 'claude-opus-4.6',
    name: 'Claude Opus 4.6',
    provider: 'Anthropic',
    description:
      'Deep reasoning, long-horizon coding and careful writing with a one-million-token context.',
    input: 15,
    output: 75,
    cache: 1.5,
    context: '1M',
    tags: ['Reasoning', 'Code', 'Long context'],
    groups: ['default', 'premium'],
    endpoints: ['chat', 'messages'],
  },
  {
    id: 'gemini-3.1-pro',
    name: 'Gemini 3.1 Pro',
    provider: 'Google',
    description:
      'Multimodal understanding at scale, tuned for retrieval, video and very long documents.',
    input: 2,
    output: 12,
    cache: 0.2,
    context: '2M',
    tags: ['Multimodal', 'Long context', 'Tools'],
    groups: ['default', 'premium'],
    endpoints: ['chat', 'embeddings'],
  },
  {
    id: 'deepseek-v4',
    name: 'DeepSeek V4',
    provider: 'DeepSeek',
    description:
      'Efficient reasoning and coding with aggressive cache pricing for high-volume workloads.',
    input: 0.28,
    output: 0.42,
    cache: 0.028,
    context: '256K',
    tags: ['Reasoning', 'Code', 'Value'],
    groups: ['default', 'economy'],
    endpoints: ['chat'],
  },
  {
    id: 'qwen-3.5-max',
    name: 'Qwen 3.5 Max',
    provider: 'Alibaba',
    description:
      'Strong bilingual reasoning and tool use, with dependable latency across Asian regions.',
    input: 1.2,
    output: 6,
    cache: 0.3,
    context: '256K',
    tags: ['Bilingual', 'Tools', 'Value'],
    groups: ['default', 'economy'],
    endpoints: ['chat', 'embeddings'],
  },
  {
    id: 'grok-4.2',
    name: 'Grok 4.2',
    provider: 'xAI',
    description:
      'Fast, opinionated reasoning with real-time retrieval and a large working context.',
    input: 3,
    output: 15,
    cache: 0.75,
    context: '2M',
    tags: ['Reasoning', 'Realtime', 'Vision'],
    groups: ['default', 'premium'],
    endpoints: ['chat'],
  },
  {
    id: 'llama-4.1-405b',
    name: 'Llama 4.1 405B',
    provider: 'Meta',
    description:
      'Open-weight frontier model for teams that need control over deployment and data residency.',
    input: 0.9,
    output: 0.9,
    cache: 0.2,
    context: '128K',
    tags: ['Open weights', 'Self-host', 'Tools'],
    groups: ['default', 'economy'],
    endpoints: ['chat'],
  },
  {
    id: 'mistral-large-3',
    name: 'Mistral Large 3',
    provider: 'Mistral',
    description:
      'European frontier model with strong function calling, JSON reliability and efficient serving.',
    input: 2,
    output: 6,
    cache: 0.5,
    context: '256K',
    tags: ['Tools', 'JSON', 'EU'],
    groups: ['default', 'economy'],
    endpoints: ['chat'],
  },
]

export const fallbackRankings: RankingRow[] = [
  { id: 'gpt-5.2', model: 'GPT-5.2', provider: 'OpenAI', requests: 184_220, tokens: 2_840_000_000, share: 22.4, growth: 18.2 },
  { id: 'claude-opus-4.6', model: 'Claude Opus 4.6', provider: 'Anthropic', requests: 142_880, tokens: 2_120_000_000, share: 19.1, growth: 24.6 },
  { id: 'deepseek-v4', model: 'DeepSeek V4', provider: 'DeepSeek', requests: 121_540, tokens: 1_760_000_000, share: 15.7, growth: 31.4 },
  { id: 'gemini-3.1-pro', model: 'Gemini 3.1 Pro', provider: 'Google', requests: 98_310, tokens: 1_410_000_000, share: 12.8, growth: 9.7 },
  { id: 'qwen-3.5-max', model: 'Qwen 3.5 Max', provider: 'Alibaba', requests: 76_440, tokens: 1_080_000_000, share: 10.2, growth: 14.3 },
  { id: 'grok-4.2', model: 'Grok 4.2', provider: 'xAI', requests: 51_920, tokens: 720_000_000, share: 7.1, growth: 6.8 },
  { id: 'llama-4.1-405b', model: 'Llama 4.1 405B', provider: 'Meta', requests: 38_760, tokens: 540_000_000, share: 5.4, growth: 4.2 },
  { id: 'mistral-large-3', model: 'Mistral Large 3', provider: 'Mistral', requests: 27_180, tokens: 380_000_000, share: 3.9, growth: 5.1 },
]

const defaultStatus: PublicStatus = {
  systemName: 'New API',
  logo: '',
  footerHtml: '',
  docsLink: 'https://docs.newapi.pro',
  version: 'v1',
  startTime: 0,
  pricingEnabled: true,
  rankingsEnabled: true,
  registerEnabled: true,
  passwordLoginEnabled: true,
}

async function fetchJson(path: string, revalidate = 0): Promise<unknown> {
  try {
    const response = await fetch(`${API_ORIGIN}${path}`, {
      next: { revalidate },
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
    })
    if (!response.ok) return null
    return await response.json()
  } catch {
    return null
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null
}

function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

async function loadPublicStatus(): Promise<PublicStatus> {
  const response = asRecord(await fetchJson('/api/status'))
  if (!response) return defaultStatus
  const payload = asRecord(response.data) ?? response

  const headerModules = asRecord(payload.HeaderNavModules)
  const pricing = asRecord(headerModules?.pricing)

  return {
    systemName: asString(payload.system_name, defaultStatus.systemName),
    logo: asString(payload.logo, defaultStatus.logo),
    footerHtml: asString(payload.footer_html, defaultStatus.footerHtml),
    docsLink: asString(payload.docs_link, defaultStatus.docsLink),
    version: asString(payload.version, defaultStatus.version),
    startTime: asNumber(payload.start_time, 0),
    pricingEnabled: pricing ? pricing.enabled !== false : true,
    rankingsEnabled: true,
    registerEnabled: payload.register_enabled !== false,
    passwordLoginEnabled: payload.password_login_enabled !== false,
  }
}

export const getPublicStatus = cache(loadPublicStatus)

export async function getPublicPricing(options?: { fallback?: boolean }): Promise<PublicModel[]> {
  const allowFallback = options?.fallback !== false
  const payload = asRecord(await fetchJson('/api/pricing'))
  if (!payload) return allowFallback ? fallbackModels : []
  const data = payload.data
  if (!Array.isArray(data) || data.length === 0) {
    return allowFallback ? fallbackModels : []
  }

  const vendors = Array.isArray(payload.vendors) ? payload.vendors : []
  const vendorNames = new Map<number, string>()
  for (const vendor of vendors) {
    const record = asRecord(vendor)
    if (!record) continue
    vendorNames.set(asNumber(record.id), asString(record.name))
  }

  const models: PublicModel[] = []
  for (const item of data) {
    const record = asRecord(item)
    if (!record) continue
    const name = asString(record.model_name)
    if (!name) continue

    const quotaType = asNumber(record.quota_type)
    const ratio = asNumber(record.model_ratio, 1)
    const completionRatio = asNumber(record.completion_ratio, 1)
    const cacheRatio = asNumber(record.cache_ratio, 0.1)
    const fixedPrice = asNumber(record.model_price)
    const input = quotaType === 1 && fixedPrice > 0 ? fixedPrice : ratio * 2
    const output = quotaType === 1 && fixedPrice > 0 ? fixedPrice : ratio * 2 * completionRatio
    const vendorId = asNumber(record.vendor_id)
    const fallback = fallbackModels.find((model) => model.name.toLowerCase() === name.toLowerCase())

    models.push({
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name,
      provider:
        vendorNames.get(vendorId) ||
        asString(record.owner_by) ||
        fallback?.provider ||
        'Other',
      description: asString(record.description, fallback?.description ?? ''),
      icon: asString(record.icon) || undefined,
      input,
      output,
      cache: input * cacheRatio,
      context: fallback?.context ?? '—',
      tags: asString(record.tags, '')
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
      groups: Array.isArray(record.enable_groups)
        ? record.enable_groups.map((group) => asString(group)).filter(Boolean)
        : fallback?.groups ?? ['default'],
      endpoints: Array.isArray(record.supported_endpoint_types)
        ? record.supported_endpoint_types.map((endpoint) => asString(endpoint))
        : fallback?.endpoints ?? ['chat'],
    })
  }

  return models.length ? models : allowFallback ? fallbackModels : []
}

export async function getPublicModelDocs(
  locale?: string
): Promise<Record<string, PublicModelDoc>> {
  const query = locale ? `?locale=${encodeURIComponent(locale)}` : ''
  const payload = asRecord(await fetchJson(`/api/custom/public/model-docs${query}`))
  const items = asRecord(asRecord(payload?.data)?.items)
  if (!items) return {}
  const docs: Record<string, PublicModelDoc> = {}
  for (const [key, raw] of Object.entries(items)) {
    const record = asRecord(raw)
    if (!record) continue
    const modelName = asString(record.model_name, key)
    if (!modelName) continue
    const faq = Array.isArray(record.faq)
      ? record.faq
          .map((item) => asRecord(item))
          .filter((item): item is Record<string, unknown> => Boolean(item))
          .map((item) => ({
            question: asString(item.question),
            answer: asString(item.answer),
          }))
          .filter((item) => item.question || item.answer)
      : []
    docs[modelName] = {
      model_name: modelName,
      content: asString(record.content),
      seo_title: asString(record.seo_title),
      seo_description: asString(record.seo_description),
      seo_keywords: asString(record.seo_keywords),
      geo_summary: asString(record.geo_summary),
      faq,
    }
  }
  return docs
}

export async function getPublicModelProtocols(
  modelName: string
): Promise<PublicModelProtocols | null> {
  const payload = asRecord(
    await fetchJson(
      `/api/custom/public/model-protocols?model=${encodeURIComponent(modelName)}`
    )
  )
  const data = asRecord(payload?.data)
  if (!data) return null
  const protocols = Array.isArray(data.protocols)
    ? data.protocols
        .map((item) => asRecord(item))
        .filter((item): item is Record<string, unknown> => Boolean(item))
        .map((item) => ({
          protocol: asString(item.protocol),
          path: asString(item.path) || undefined,
          query_path: asString(item.query_path) || undefined,
          supports: Array.isArray(item.supports)
            ? item.supports.map((value) => asString(value)).filter(Boolean)
            : undefined,
          media: asString(item.media) || undefined,
          native: item.native === true,
          provider: asString(item.provider) || undefined,
          plugin_key: asString(item.plugin_key) || undefined,
        }))
        .filter((item) => item.protocol)
    : []
  return {
    model_name: asString(data.model_name, modelName),
    task_model: data.task_model === true && protocols.length > 0,
    plugin_key: asString(data.plugin_key) || undefined,
    protocols,
  }
}

export const getPublicErrorCatalog = cache(async (): Promise<PublicErrorCatalogItem[]> => {
  const payload = asRecord(await fetchJson('/api/custom/public/error-catalog', 60))
  const items = asRecord(payload?.data)?.items
  if (!Array.isArray(items)) return []
  const catalog: PublicErrorCatalogItem[] = []
  for (const item of items) {
    const record = asRecord(item)
    if (!record) continue
    const code = asString(record.code)
    if (!code) continue
    const rawMessages = asRecord(record.messages)
    const messages: Record<string, string> = {}
    if (rawMessages) {
      for (const [key, value] of Object.entries(rawMessages)) {
        if (typeof value === 'string') messages[key] = value
      }
    }
    catalog.push({
      code,
      category: asString(record.category, 'unknown'),
      retryable: record.retryable === true,
      http_status: asNumber(record.http_status, 500),
      messages,
    })
  }
  return catalog
})

export async function getPublicRankings(): Promise<RankingRow[]> {
  const payload = asRecord(await fetchJson('/api/rankings?period=week'))
  if (!payload) return fallbackRankings
  const data = asRecord(payload.data)
  if (!data) return fallbackRankings

  const candidates = [data.models, data.leaderboard, data.rows, data.ranking]
  const rows = candidates.find((candidate) => Array.isArray(candidate))
  if (!Array.isArray(rows) || rows.length === 0) return fallbackRankings

  const totalTokens = rows.reduce((sum, row) => sum + asNumber(asRecord(row)?.tokens), 0)
  return rows.slice(0, 10).map((row, index) => {
    const record = asRecord(row) ?? {}
    const tokens = asNumber(record.tokens)
    return {
      id: `${asString(record.model_name, asString(record.model, `model-${index}`))}-${index}`,
      model: asString(record.model_name, asString(record.model, `Model ${index + 1}`)),
      provider: asString(record.vendor_name, asString(record.provider, 'Unknown')),
      requests: asNumber(record.requests),
      tokens,
      share: totalTokens > 0 ? (tokens / totalTokens) * 100 : asNumber(record.share),
      growth: asNumber(record.growth),
    }
  })
}

export async function getAboutContent(): Promise<{ title: string; content: string } | null> {
  const payload = asRecord(await fetchJson('/api/about', 0))
  if (!payload) return null
  if (typeof payload.data === 'string') {
    return { title: '', content: payload.data }
  }
  const data = asRecord(payload.data)
  if (!data) return null
  return {
    title: asString(data.title),
    content: asString(data.content),
  }
}

export async function getHomePageContent(): Promise<string> {
  const payload = asRecord(await fetchJson('/api/home_page_content', 0))
  return asString(payload?.data)
}

export async function getLegalDocument(
  kind: 'privacy' | 'terms'
): Promise<{ title: string; content: string } | null> {
  const endpoint = kind === 'privacy' ? '/api/privacy-policy' : '/api/user-agreement'
  const payload = asRecord(await fetchJson(endpoint, 0))
  if (!payload) return null
  if (typeof payload.data === 'string') {
    return { title: '', content: payload.data }
  }
  const data = asRecord(payload.data)
  if (!data) return null
  return {
    title: asString(data.title),
    content: asString(data.content),
  }
}
