'use client'

import { X } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { ConsoleGuard } from '@/components/console/console-guard'
import { ConsoleSidebar } from '@/components/console/console-sidebar'
import { ConsoleTopbar } from '@/components/console/console-topbar'
import { Button } from '@/components/ui/button'
import { localePath } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { useRemote } from '@/lib/use-remote'
import { useAuthStore } from '@/stores/auth'

export function ConsoleShell(props: { children: React.ReactNode }) {
  const { t, locale } = useI18n()
  const router = useRouter()
  const [mobileOpen, setMobileOpen] = useState(false)
  const accessToken = useAuthStore((state) => state.accessToken)
  const clearSession = useAuthStore((state) => state.clear)
  const status = useRemote<Record<string, unknown>>('/api/status', {})
  const isDemo = accessToken === 'demo'
  const brandName =
    typeof status.data.system_name === 'string' ? status.data.system_name : undefined
  const brandLogo = typeof status.data.logo === 'string' ? status.data.logo : undefined

  return (
    <ConsoleGuard>
      <div className='min-h-screen bg-canvas'>
        <div className='fixed inset-y-0 left-0 z-40 hidden w-[236px] border-r border-line lg:block'>
          <ConsoleSidebar locale={locale} brandName={brandName} brandLogo={brandLogo} />
        </div>

        <div className='lg:pl-[236px]'>
          <ConsoleTopbar locale={locale} onMenu={() => setMobileOpen(true)} />
          {isDemo ? (
            <div className='flex flex-wrap items-center justify-between gap-2 border-b border-brass/25 bg-brass-soft px-4 py-2 text-[11px] text-brass md:px-6'>
              <span>{t('console.demo.banner')}</span>
              <Button
                variant='outline'
                size='sm'
                className='h-7 border-brass/30 px-2.5 text-[10.5px]'
                onClick={() => {
                  clearSession()
                  router.push(localePath(locale, '/sign-in'))
                  router.refresh()
                }}
              >
                {t('console.demo.exit')}
              </Button>
            </div>
          ) : null}
          <main id='main' className='mx-auto w-full max-w-[1400px] px-4 py-6 md:px-6 md:py-8'>
            {props.children}
          </main>
        </div>

        {mobileOpen ? (
          <div className='fixed inset-0 z-50 lg:hidden'>
            <button
              type='button'
              aria-label='Close menu'
              onClick={() => setMobileOpen(false)}
              className='absolute inset-0 bg-ink/35 backdrop-blur-[2px]'
            />
            <div className='relative h-full w-[270px] border-r border-line bg-surface shadow-2xl'>
              <button
                type='button'
                aria-label='Close menu'
                onClick={() => setMobileOpen(false)}
                className='absolute right-3 top-3 z-10 inline-flex size-8 items-center justify-center rounded-sm bg-canvas text-muted'
              >
                <X className='size-4' />
              </button>
              <ConsoleSidebar
                locale={locale}
                brandName={brandName}
                brandLogo={brandLogo}
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
          </div>
        ) : null}
      </div>
    </ConsoleGuard>
  )
}
