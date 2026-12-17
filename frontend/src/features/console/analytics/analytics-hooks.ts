'use client'

import { useMemo } from 'react'

import { useRemote } from '@/lib/use-remote'
import { isAdmin, useAuthStore } from '@/stores/auth'

import {
  DEFAULT_QUOTA_PER_UNIT,
  rangeForDays,
  sampleFlowRows,
  sampleQuotaRows,
  toNumber,
  type FlowRow,
  type QuotaRow,
} from './analytics-data'

type RemoteRows<T> = {
  rows: T[]
  loading: boolean
  error: string | null
  refresh: () => void
  demo: boolean
}

function useDemoSession(): { demo: boolean; admin: boolean } {
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.accessToken)
  return { demo: !token || token === 'demo', admin: isAdmin(user) }
}

export function useQuotaRows(days: number): RemoteRows<QuotaRow> {
  const { demo, admin } = useDemoSession()
  const range = useMemo(() => rangeForDays(days), [days])
  const path = `${admin ? '/api/data' : '/api/data/self'}?start_timestamp=${range.start}&end_timestamp=${range.end}`
  const remote = useRemote<QuotaRow[]>(path, [], { enabled: !demo })
  const sample = useMemo(() => sampleQuotaRows(days), [days])
  const rows = demo ? sample : Array.isArray(remote.data) ? remote.data : []

  return {
    rows,
    loading: demo ? false : remote.loading,
    error: demo ? null : remote.error,
    refresh: remote.refresh,
    demo,
  }
}

export function useFlowRows(days: number): RemoteRows<FlowRow> {
  const { demo, admin } = useDemoSession()
  const range = useMemo(() => rangeForDays(days), [days])
  const path = `${admin ? '/api/data/flow' : '/api/data/flow/self'}?start_timestamp=${range.start}&end_timestamp=${range.end}`
  const remote = useRemote<FlowRow[]>(path, [], { enabled: !demo })
  const sample = useMemo(() => sampleFlowRows(days), [days])
  const rows = demo ? sample : Array.isArray(remote.data) ? remote.data : []

  return {
    rows,
    loading: demo ? false : remote.loading,
    error: demo ? null : remote.error,
    refresh: remote.refresh,
    demo,
  }
}

export function useUserRows(days: number): RemoteRows<QuotaRow> {
  const { demo, admin } = useDemoSession()
  const range = useMemo(() => rangeForDays(days), [days])
  const path = `/api/data/users?start_timestamp=${range.start}&end_timestamp=${range.end}`
  const remote = useRemote<QuotaRow[]>(path, [], { enabled: !demo && admin })
  const sample = useMemo(() => sampleQuotaRows(days), [days])
  const rows = demo ? sample : Array.isArray(remote.data) ? remote.data : []

  return {
    rows,
    loading: demo ? false : remote.loading,
    error: demo ? null : remote.error,
    refresh: remote.refresh,
    demo,
  }
}

export function useQuotaPerUnit(): number {
  const remote = useRemote<{ quota_per_unit?: number } | null>('/api/status', null)
  const value = toNumber(remote.data?.quota_per_unit)
  return value > 0 ? value : DEFAULT_QUOTA_PER_UNIT
}
