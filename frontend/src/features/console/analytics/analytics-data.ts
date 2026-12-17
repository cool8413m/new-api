export type QuotaRow = {
  model_name?: string
  username?: string
  created_at?: number
  count?: number
  quota?: number
  token_used?: number
  cache_read_tokens?: number
  cache_creation_tokens?: number
}

export type FlowRow = QuotaRow & {
  user_id?: number
  use_group?: string
  node_name?: string
  token_id?: number
  token_name?: string
  channel_id?: number
  channel_name?: string
}

export type Totals = {
  requests: number
  tokens: number
  quota: number
}

export type ModelStat = Totals & { name: string }

export type UserStat = Totals & { name: string }

export type DayStat = Totals & { ts: number }

export type FlowPath = Totals & {
  user: string
  group: string
  model: string
  channel: string
}

export const DEFAULT_QUOTA_PER_UNIT = 500_000

const SECONDS_PER_DAY = 86_400

export function toNumber(value: unknown): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function quotaToUsd(quota: number, quotaPerUnit: number): number {
  return quota / (quotaPerUnit > 0 ? quotaPerUnit : DEFAULT_QUOTA_PER_UNIT)
}

export function sharePercent(value: number, total: number): number {
  return total > 0 ? (value / total) * 100 : 0
}

export function rangeForDays(days: number): { start: number; end: number } {
  const end = Math.floor(Date.now() / 1000)
  return { start: end - days * SECONDS_PER_DAY, end }
}

export function sumTotals(rows: Array<Partial<Totals>>): Totals {
  return rows.reduce<Totals>(
    (total, row) => ({
      requests: total.requests + toNumber(row.requests),
      tokens: total.tokens + toNumber(row.tokens),
      quota: total.quota + toNumber(row.quota),
    }),
    { requests: 0, tokens: 0, quota: 0 }
  )
}

function rowTotals(row: QuotaRow): Totals {
  return {
    requests: toNumber(row.count),
    tokens: toNumber(row.token_used),
    quota: toNumber(row.quota),
  }
}

export function aggregateModels(rows: QuotaRow[]): ModelStat[] {
  const map = new Map<string, ModelStat>()
  for (const row of rows) {
    const name = row.model_name?.trim() || 'unknown'
    const current = map.get(name) ?? { name, requests: 0, tokens: 0, quota: 0 }
    const totals = rowTotals(row)
    map.set(name, {
      name,
      requests: current.requests + totals.requests,
      tokens: current.tokens + totals.tokens,
      quota: current.quota + totals.quota,
    })
  }
  return [...map.values()].sort((a, b) => b.quota - a.quota)
}

export function aggregateUsers(rows: QuotaRow[]): UserStat[] {
  const map = new Map<string, UserStat>()
  for (const row of rows) {
    const name = row.username?.trim() || 'unknown'
    const current = map.get(name) ?? { name, requests: 0, tokens: 0, quota: 0 }
    const totals = rowTotals(row)
    map.set(name, {
      name,
      requests: current.requests + totals.requests,
      tokens: current.tokens + totals.tokens,
      quota: current.quota + totals.quota,
    })
  }
  return [...map.values()].sort((a, b) => b.quota - a.quota)
}

function startOfToday(): number {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  return Math.floor(date.getTime() / 1000)
}

function dayKey(ts: number): string {
  const date = new Date(ts * 1000)
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

export function aggregateDays(rows: QuotaRow[], days: number): DayStat[] {
  const buckets = new Map<string, DayStat>()
  for (const ts of dayTimestamps(days)) {
    buckets.set(dayKey(ts), { ts, requests: 0, tokens: 0, quota: 0 })
  }
  for (const row of rows) {
    const ts = toNumber(row.created_at)
    const bucket = buckets.get(dayKey(ts))
    if (!bucket) continue
    const totals = rowTotals(row)
    bucket.requests += totals.requests
    bucket.tokens += totals.tokens
    bucket.quota += totals.quota
  }
  return [...buckets.values()]
}

export function dayTimestamps(days: number): number[] {
  const today = startOfToday()
  return Array.from(
    { length: days },
    (_, index) => today - (days - 1 - index) * SECONDS_PER_DAY
  )
}

export function buildDailySeries(
  rows: QuotaRow[],
  days: number,
  metric: 'quota' | 'count',
  options?: { limit?: number; otherLabel?: string }
): {
  days: number[]
  series: Array<{ name: string; values: number[] }>
} {
  const limit = options?.limit ?? 6
  const otherLabel = options?.otherLabel ?? 'Other'
  const timestamps = dayTimestamps(days)
  const indexByKey = new Map(timestamps.map((ts, index) => [dayKey(ts), index]))
  const values = new Map<string, number[]>()

  for (const row of rows) {
    const index = indexByKey.get(dayKey(toNumber(row.created_at)))
    if (index === undefined) continue
    const name = row.model_name?.trim() || 'unknown'
    let series = values.get(name)
    if (!series) {
      series = new Array<number>(days).fill(0)
      values.set(name, series)
    }
    series[index] += metric === 'quota' ? toNumber(row.quota) : toNumber(row.count)
  }

  const ranked = [...values.entries()]
    .map(([name, series]) => ({
      name,
      series,
      total: series.reduce((sum, value) => sum + value, 0),
    }))
    .sort((a, b) => b.total - a.total)

  const series = ranked.slice(0, limit).map((item) => ({
    name: item.name,
    values: item.series,
  }))

  if (ranked.length > limit) {
    const merged = new Array<number>(days).fill(0)
    for (const item of ranked.slice(limit)) {
      item.series.forEach((value, index) => {
        merged[index] += value
      })
    }
    series.push({ name: otherLabel, values: merged })
  }

  return { days: timestamps, series }
}

export function formatDayLabel(ts: number, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric' }).format(
    new Date(ts * 1000)
  )
}

export function aggregateFlowPaths(rows: FlowRow[], limit = 25): FlowPath[] {
  const map = new Map<string, FlowPath>()
  for (const row of rows) {
    const user = row.username?.trim() || '—'
    const group = row.use_group?.trim() || '—'
    const model = row.model_name?.trim() || '—'
    const channel =
      row.channel_name?.trim() ||
      (toNumber(row.channel_id) > 0 ? `#${toNumber(row.channel_id)}` : '—')
    const key = [user, group, model, channel].join('\u0000')
    const current =
      map.get(key) ?? { user, group, model, channel, requests: 0, tokens: 0, quota: 0 }
    const totals = rowTotals(row)
    map.set(key, {
      ...current,
      requests: current.requests + totals.requests,
      tokens: current.tokens + totals.tokens,
      quota: current.quota + totals.quota,
    })
  }
  return [...map.values()].sort((a, b) => b.quota - a.quota).slice(0, limit)
}

export function aggregateFlowBy(
  rows: FlowRow[],
  field: 'use_group' | 'model_name' | 'channel_name' | 'node_name'
): ModelStat[] {
  const map = new Map<string, ModelStat>()
  for (const row of rows) {
    let name = row[field]?.trim()
    if (!name && field === 'channel_name') {
      const id = toNumber(row.channel_id)
      if (id > 0) name = `#${id}`
    }
    const key = name || '—'
    const current = map.get(key) ?? { name: key, requests: 0, tokens: 0, quota: 0 }
    const totals = rowTotals(row)
    map.set(key, {
      name: key,
      requests: current.requests + totals.requests,
      tokens: current.tokens + totals.tokens,
      quota: current.quota + totals.quota,
    })
  }
  return [...map.values()].sort((a, b) => b.quota - a.quota)
}

const SAMPLE_MODELS: Array<[string, number, number, number]> = [
  ['gpt-5.2', 48_210, 6_800_000, 210_000_000],
  ['claude-opus-4.6', 36_840, 5_200_000, 174_000_000],
  ['deepseek-v4', 29_120, 4_100_000, 31_000_000],
  ['gemini-3.1-pro', 21_400, 3_000_000, 59_000_000],
  ['qwen-3.5-max', 14_620, 2_100_000, 32_000_000],
  ['grok-4.2', 11_240, 1_600_000, 26_000_000],
  ['llama-4.1-405b', 8_460, 1_200_000, 6_200_000],
]

const SAMPLE_USERS: Array<[string, number]> = [
  ['lin', 0.34],
  ['maya', 0.26],
  ['noah', 0.18],
  ['ines', 0.13],
  ['ravi', 0.09],
]

const SAMPLE_GROUPS: Record<string, string> = {
  lin: 'default',
  maya: 'premium',
  noah: 'default',
  ines: 'economy',
  ravi: 'default',
}

const SAMPLE_CHANNELS: Record<string, string> = {
  'gpt-5.2': 'openai-main',
  'claude-opus-4.6': 'anthropic-main',
  'deepseek-v4': 'deepseek-cn',
  'gemini-3.1-pro': 'google-main',
  'qwen-3.5-max': 'alibaba-cn',
  'grok-4.2': 'xai-main',
  'llama-4.1-405b': 'meta-pool',
}

export function sampleQuotaRows(days: number): QuotaRow[] {
  const today = startOfToday()
  const rows: QuotaRow[] = []
  for (let day = 0; day < days; day += 1) {
    const ts = today - (days - 1 - day) * SECONDS_PER_DAY + 3_600
    SAMPLE_MODELS.forEach(([model, requests, tokens, quota], modelIndex) => {
      const dayFactor = 0.82 + ((day * 7 + modelIndex * 3) % 13) / 45
      SAMPLE_USERS.forEach(([username, weight], userIndex) => {
        const userFactor = 0.9 + ((day + userIndex) % 5) / 25
        rows.push({
          model_name: model,
          username,
          created_at: ts,
          count: Math.max(1, Math.round((requests / 7) * weight * dayFactor * userFactor)),
          token_used: Math.round((tokens / 7) * weight * dayFactor * userFactor),
          quota: Math.round((quota / 7) * weight * dayFactor * userFactor),
          cache_read_tokens: Math.round((tokens / 7) * weight * 0.18),
          cache_creation_tokens: Math.round((tokens / 7) * weight * 0.04),
        })
      })
    })
  }
  return rows
}

export function sampleFlowRows(days: number): FlowRow[] {
  return sampleQuotaRows(days).map((row) => ({
    ...row,
    use_group: SAMPLE_GROUPS[row.username ?? ''] ?? 'default',
    channel_name: SAMPLE_CHANNELS[row.model_name ?? ''] ?? 'gateway',
  }))
}
