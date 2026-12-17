'use client'

import { Loader2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

export function useRemote<T>(
  path: string,
  fallback: T,
  options?: { enabled?: boolean }
): {
  data: T
  loading: boolean
  error: string | null
  refresh: () => void
} {
  const token = useAuthStore((state) => state.accessToken)
  const [data, setData] = useState<T>(fallback)
  const [loading, setLoading] = useState(Boolean(token) && options?.enabled !== false)
  const [error, setError] = useState<string | null>(null)
  const [nonce, setNonce] = useState(0)

  const refresh = useCallback(() => setNonce((value) => value + 1), [])

  useEffect(() => {
    if (!token || token === 'demo' || options?.enabled === false) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    api
      .get<T>(path)
      .then((result) => {
        if (!cancelled) {
          setData(result)
          setError(null)
        }
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : 'Request failed')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [path, token, nonce, options?.enabled])

  return { data, loading, error, refresh }
}

export function InlineLoader() {
  return <Loader2 className='size-3.5 animate-spin text-subtle' />
}
