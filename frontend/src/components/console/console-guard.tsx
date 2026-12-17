'use client'

import { Loader2 } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { stripLocale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { ensureSession } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

export function ConsoleGuard(props: { children: React.ReactNode }) {
  const { locale } = useI18n()
  const router = useRouter()
  const pathname = usePathname()
  const user = useAuthStore((state) => state.user)
  const hydrated = useAuthStore((state) => state.hydrated)

  useEffect(() => {
    if (!hydrated || user) return
    let cancelled = false
    ensureSession().then((ok) => {
      if (cancelled || ok) return
      const next = stripLocale(pathname)
      router.replace(`/${locale}/sign-in?next=${encodeURIComponent(next)}`)
    })
    return () => {
      cancelled = true
    }
  }, [hydrated, user, pathname, router, locale])

  if (!hydrated || !user) {
    return (
      <div className='grid min-h-screen place-items-center bg-canvas'>
        <div className='flex items-center gap-2 text-[12px] text-muted'>
          <Loader2 className='size-4 animate-spin' />
          Opening workspace…
        </div>
      </div>
    )
  }

  return <>{props.children}</>
}
