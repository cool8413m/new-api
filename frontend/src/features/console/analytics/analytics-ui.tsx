'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { localePath, stripLocale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'
import { isAdmin, useAuthStore } from '@/stores/auth'

const tabs = [
  { href: '/console/analytics', key: 'console.analytics.tabs.overview' },
  { href: '/console/analytics/models', key: 'console.analytics.tabs.models' },
  { href: '/console/analytics/flow', key: 'console.analytics.tabs.flow' },
  { href: '/console/analytics/users', key: 'console.analytics.tabs.users', adminOnly: true },
]

export function AnalyticsTabs() {
  const { t, locale } = useI18n()
  const pathname = usePathname()
  const current = stripLocale(pathname)
  const user = useAuthStore((state) => state.user)
  const admin = isAdmin(user)

  return (
    <nav
      aria-label={t('console.nav.dashboard')}
      className='mb-5 flex gap-1 overflow-x-auto border-b border-line pb-px no-scrollbar'
    >
      {tabs
        .filter((tab) => !tab.adminOnly || admin)
        .map((tab) => {
          const active =
            tab.href === '/console/analytics'
              ? current === tab.href
              : current === tab.href || current.startsWith(`${tab.href}/`)
          return (
            <Link
              key={tab.href}
              href={localePath(locale, tab.href)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative whitespace-nowrap px-3 py-2 text-[12.5px] transition-colors',
                active ? 'text-ink' : 'text-muted hover:text-ink'
              )}
            >
              {t(tab.key)}
              {active ? (
                <span className='absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-accent shadow-[0_0_10px_var(--accent)]' />
              ) : null}
            </Link>
          )
        })}
    </nav>
  )
}

const ranges = [
  { value: '7', key: 'rankings.period7d' },
  { value: '30', key: 'rankings.period30d' },
  { value: '90', key: 'rankings.period90d' },
]

export function RangeSelect(props: {
  value: number
  onChange: (value: number) => void
}) {
  const { t } = useI18n()
  return (
    <Select
      value={String(props.value)}
      onValueChange={(value) => props.onChange(Number(value))}
    >
      <SelectTrigger className='h-9 w-[130px] bg-surface text-[12px]'>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ranges.map((range) => (
          <SelectItem key={range.value} value={range.value}>
            {t(range.key)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export type ShareItem = {
  name: string
  share: number
  value: string
}

export const SERIES_COLORS = [
  '#53e6ff',
  '#9b7bff',
  '#ff6ad5',
  '#3ee6a8',
  '#6ea8ff',
  '#ffc857',
  '#ff8a5c',
  '#8f9bb3',
]

export function ShareBars(props: { items: ShareItem[]; max?: number }) {
  const items = props.items.slice(0, props.max ?? 6)
  return (
    <div className='space-y-3'>
      {items.map((item) => (
        <div key={item.name}>
          <div className='flex items-center justify-between gap-3 text-[10.5px]'>
            <span className='truncate text-muted'>{item.name}</span>
            <span className='shrink-0 font-mono text-ink'>{item.value}</span>
          </div>
          <div className='mt-1.5 h-1.5 overflow-hidden rounded-full bg-line'>
            <div
              className='h-full rounded-full bg-[linear-gradient(90deg,var(--accent),var(--accent-strong))]'
              style={{ width: `${Math.min(100, Math.max(2, item.share))}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}
