'use client'

import { BookOpen, ChevronLeft } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { Wordmark } from '@/components/brand/logo'
import { Badge, StatusDot } from '@/components/ui/badge'
import { consoleNav, findNavItem } from '@/config/console-nav'
import { localePath, stripLocale, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { isAdmin, isSuperAdmin, useAuthStore } from '@/stores/auth'
import { cn } from '@/lib/utils'

export function ConsoleSidebar(props: {
  locale: Locale
  brandName?: string
  brandLogo?: string
  onNavigate?: () => void
}) {
  const { t } = useI18n()
  const pathname = usePathname()
  const current = stripLocale(pathname)
  const user = useAuthStore((state) => state.user)
  const admin = isAdmin(user)
  const superAdmin = isSuperAdmin(user)
  const activeHref = findNavItem(current)?.item.href

  return (
    <div className='flex h-full flex-col bg-surface/60 backdrop-blur-2xl'>
      <div className='relative flex h-[62px] items-center justify-between border-b border-line/70 px-4'>
        <div aria-hidden className='pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,transparent,var(--accent),transparent)] opacity-40' />
        <Wordmark
          href={localePath(props.locale, '/')}
          name={props.brandName}
          logo={props.brandLogo}
        />
        <Badge variant='outline' className='font-mono text-[9px]'>
          {user?.role === 100 ? 'ROOT' : user?.role === 10 ? 'ADMIN' : 'USER'}
        </Badge>
      </div>

      <nav className='flex-1 overflow-y-auto px-3 py-4' aria-label='Console'>
        {consoleNav.map((group) => {
          const items = group.items.filter((item) => {
            if (item.superAdminOnly) return superAdmin
            if (item.adminOnly) return admin
            return true
          })
          if (items.length === 0) return null
          return (
            <div key={group.key} className='mb-5 last:mb-0'>
              <p className='mb-1.5 px-2.5 text-[9px] font-medium uppercase tracking-[0.18em] text-subtle'>
                {t(group.key)}
              </p>
              <ul className='space-y-0.5'>
                {items.map((item) => {
                  const active = activeHref === item.href
                  const Icon = item.icon
                  return (
                    <li key={item.href}>
                      <Link
                        href={localePath(props.locale, item.href)}
                        onClick={props.onNavigate}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'group relative flex items-center gap-2.5 rounded-[6px] px-2.5 py-[7px] text-[12.5px] transition-all',
                          active
                            ? 'border border-accent/20 bg-[linear-gradient(90deg,color-mix(in_oklab,var(--accent)_14%,transparent),color-mix(in_oklab,var(--accent-strong)_8%,transparent))] text-accent shadow-[0_0_24px_-14px_var(--accent)]'
                            : 'text-muted hover:bg-accent/5 hover:text-ink'
                        )}
                      >
                        {active ? (
                          <span className='absolute -left-3 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]' />
                        ) : null}
                        <Icon
                          className={cn(
                            'size-[15px] shrink-0',
                            active ? 'text-accent' : 'text-subtle group-hover:text-ink'
                          )}
                        />
                        <span className='truncate'>{t(item.key)}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </nav>

      <div className='border-t border-line p-3'>
        <div className='mb-3 rounded-md border border-accent/15 bg-accent/[0.04] px-2.5 py-2'>
          <div className='flex items-center gap-2 text-[10px] text-accent'>
            <StatusDot tone='success' />
            Gateway operational
          </div>
          <div className='mt-1 font-mono text-[9px] text-subtle'>us-east · v1</div>
        </div>
        <Link
          href={localePath(props.locale, '/')}
          className='flex items-center gap-2 rounded-[6px] px-2.5 py-2 text-[12px] text-muted transition-colors hover:bg-ink/[0.04] hover:text-ink'
        >
          <ChevronLeft className='size-3.5' />
          {t('console.nav.backToSite')}
        </Link>
        <Link
          href={localePath(props.locale, '/docs')}
          className='flex items-center gap-2 rounded-[6px] px-2.5 py-2 text-[12px] text-muted transition-colors hover:bg-accent/5 hover:text-ink'
        >
          <BookOpen className='size-3.5' />
          {t('console.nav.docs')}
        </Link>
      </div>
    </div>
  )
}
