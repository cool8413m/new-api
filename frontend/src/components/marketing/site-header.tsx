'use client'

import { BookOpen, Menu, X } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'

import { Wordmark } from '@/components/brand/logo'
import { LocaleSwitcher } from '@/components/locale-switcher'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { localePath, stripLocale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { useAuthStore } from '@/stores/auth'
import { cn } from '@/lib/utils'

export function SiteHeader(props: { brandName?: string; brandLogo?: string }) {
  const { t, locale } = useI18n()
  const pathname = usePathname()
  const current = stripLocale(pathname)
  const [open, setOpen] = useState(false)
  const user = useAuthStore((state) => state.user)
  const hydrated = useAuthStore((state) => state.hydrated)

  const links = [
    { href: '/models', label: t('nav.models') },
    { href: '/pricing', label: t('nav.pricing') },
    { href: '/rankings', label: t('nav.rankings') },
    { href: '/about', label: t('nav.about') },
  ]

  return (
    <header className='sticky top-0 z-40 border-b border-line/70 bg-canvas/55 backdrop-blur-2xl'>
      <div
        aria-hidden
        className='pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--accent),var(--accent-strong),transparent)] opacity-60'
      />
      <div className='mx-auto flex h-[68px] max-w-none items-center gap-8 px-5 md:px-[5vw]'>
        <Wordmark href={localePath(locale, '/')} name={props.brandName} logo={props.brandLogo} />

        <nav className='hidden items-center gap-1 md:flex' aria-label='Primary'>
          {links.map((link) => {
            const active =
              current === link.href || current.startsWith(`${link.href}/`)
            return (
              <Link
                key={link.href}
                href={localePath(locale, link.href)}
                className={cn(
                  'relative rounded-sm px-3 py-2 text-[13px] transition-colors',
                  active
                    ? 'text-ink'
                    : 'text-muted hover:bg-accent/5 hover:text-ink'
                )}
              >
                {active ? (
                  <span className='absolute inset-x-3 -bottom-[13px] h-px bg-[linear-gradient(90deg,transparent,var(--accent),transparent)]' />
                ) : null}
                {link.label}
              </Link>
            )
          })}
          <Link
            href={localePath(locale, '/docs')}
            className='inline-flex items-center gap-1 rounded-sm px-3 py-2 text-[13px] text-muted transition-colors hover:bg-accent/5 hover:text-ink'
          >
            {t('nav.docs')}
            <BookOpen className='size-3' />
          </Link>
        </nav>

        <div className='ml-auto flex items-center gap-1.5'>
          <span className='mr-2 hidden items-center gap-1.5 rounded-full border border-accent/20 bg-accent/5 px-2.5 py-1 text-[9px] uppercase tracking-[0.14em] text-accent xl:flex'>
            <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_8px_var(--accent)]' />
            AI gateway online
          </span>
          <LocaleSwitcher />
          <ThemeToggle compact />
          <div className='mx-1 hidden h-5 w-px bg-line sm:block' />
          {hydrated && user ? (
            <Button asChild size='sm' className='hidden sm:inline-flex'>
              <Link href={localePath(locale, '/console')}>{t('nav.console')}</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant='ghost' size='sm' className='hidden sm:inline-flex'>
                <Link href={localePath(locale, '/sign-in')}>{t('common.signIn')}</Link>
              </Button>
              <Button asChild size='sm' className='hidden sm:inline-flex'>
                <Link href={localePath(locale, '/sign-up')}>{t('nav.getStarted')}</Link>
              </Button>
            </>
          )}
          <button
            type='button'
            aria-label={t('nav.menu')}
            aria-expanded={open}
            onClick={() => setOpen(true)}
            className='inline-flex size-9 items-center justify-center rounded-sm text-muted hover:bg-ink/5 hover:text-ink md:hidden'
          >
            <Menu className='size-5' />
          </button>
        </div>
      </div>

      {open ? (
        <div className='fixed inset-0 z-50 bg-canvas md:hidden'>
          <div className='flex h-[68px] items-center justify-between border-b border-line px-5'>
            <Wordmark name={props.brandName} logo={props.brandLogo} />
            <button
              type='button'
              aria-label={t('common.close')}
              onClick={() => setOpen(false)}
              className='inline-flex size-9 items-center justify-center rounded-sm text-muted hover:bg-ink/5 hover:text-ink'
            >
              <X className='size-5' />
            </button>
          </div>
          <nav className='flex flex-col p-5' aria-label='Mobile'>
            {links.map((link) => (
              <Link
                key={link.href}
                href={localePath(locale, link.href)}
                onClick={() => setOpen(false)}
                className='border-b border-line py-4 text-lg tracking-[-0.01em] text-ink'
              >
                {link.label}
              </Link>
            ))}
            <Link
              href={localePath(locale, '/docs')}
              onClick={() => setOpen(false)}
              className='border-b border-line py-4 text-lg tracking-[-0.01em] text-ink'
            >
              {t('nav.docs')}
            </Link>
            <div className='mt-6 grid gap-2'>
              <Button asChild size='lg'>
                <Link href={localePath(locale, '/sign-in')} onClick={() => setOpen(false)}>
                  {t('common.signIn')}
                </Link>
              </Button>
              <Button asChild variant='outline' size='lg'>
                <Link href={localePath(locale, '/sign-up')} onClick={() => setOpen(false)}>
                  {t('nav.getStarted')}
                </Link>
              </Button>
            </div>
          </nav>
        </div>
      ) : null}
    </header>
  )
}
