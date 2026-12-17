'use client'

import {
  ChevronRight,
  CircleUser,
  KeyRound,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { CommandMenu } from '@/components/console/command-menu'
import { LocaleSwitcher } from '@/components/locale-switcher'
import { ThemeToggle } from '@/components/theme-toggle'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { findNavItem } from '@/config/console-nav'
import { localePath, stripLocale, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { useAuthStore } from '@/stores/auth'
import { initials } from '@/lib/utils'

export function ConsoleTopbar(props: { locale: Locale; onMenu: () => void }) {
  const { t } = useI18n()
  const pathname = usePathname()
  const router = useRouter()
  const current = stripLocale(pathname)
  const match = findNavItem(current)
  const user = useAuthStore((state) => state.user)
  const clear = useAuthStore((state) => state.clear)
  const [commandOpen, setCommandOpen] = useState(false)

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  async function signOut() {
    try {
      await fetch('/api/user/auth/logout', { method: 'POST', credentials: 'include' })
    } catch {
      // The local session is cleared even when the backend is unreachable.
    }
    clear()
    router.push(localePath(props.locale, '/sign-in'))
  }

  const name = user?.username ?? 'Operator'

  return (
    <>
      <header className='sticky top-0 z-30 flex h-[62px] items-center gap-3 border-b border-line/70 bg-canvas/55 px-4 backdrop-blur-2xl md:px-6'>
        <div aria-hidden className='pointer-events-none absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,transparent,var(--accent-strong),var(--accent),transparent)] opacity-40' />
        <button
          type='button'
          onClick={props.onMenu}
          aria-label={t('nav.menu')}
          className='inline-flex size-9 items-center justify-center rounded-sm text-muted hover:bg-ink/5 hover:text-ink lg:hidden'
        >
          <Menu className='size-5' />
        </button>

        <nav aria-label='Breadcrumb' className='hidden min-w-0 items-center gap-1.5 text-[12px] md:flex'>
          <span className='text-subtle'>{match ? t(match.group.key) : t('common.console')}</span>
          <ChevronRight className='size-3 text-line-strong' />
          <span className='truncate font-medium text-ink'>
            {match ? t(match.item.key) : t('common.console')}
          </span>
        </nav>

        <button
          type='button'
          onClick={() => setCommandOpen(true)}
          className='ml-auto flex h-8 w-full max-w-[260px] items-center gap-2 rounded-sm border border-line bg-surface/50 px-2.5 text-[11px] text-subtle transition-all hover:border-accent/40 hover:text-muted hover:shadow-[0_0_24px_-14px_var(--accent)] md:ml-0 md:w-[260px]'
        >
          <Search className='size-3.5' />
          <span className='flex-1 text-left'>{t('common.search')}…</span>
          <kbd className='rounded-[3px] border border-line px-1 font-mono text-[9px]'>⌘K</kbd>
        </button>

        <div className='ml-auto flex items-center gap-1'>
          <span className='mr-2 hidden items-center gap-1.5 rounded-full border border-accent/20 bg-accent/5 px-2 py-1 text-[9px] text-accent xl:flex'>
            <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_8px_var(--accent)]' />
            Operational
          </span>
          <LocaleSwitcher compact />
          <ThemeToggle compact />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type='button'
                className='ml-1 rounded-full outline-none ring-offset-2 focus-visible:ring-2 focus-visible:ring-accent'
                aria-label='Account menu'
              >
                <Avatar>
                  <AvatarFallback>{initials(name) || 'OP'}</AvatarFallback>
                </Avatar>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align='end' className='w-56'>
              <DropdownMenuLabel>{name}</DropdownMenuLabel>
              <div className='px-2.5 pb-2 text-[10px] text-subtle'>
                {user?.email || 'Local operator'}
              </div>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={localePath(props.locale, '/console/profile')}>
                  <CircleUser />
                  {t('console.nav.profile')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={localePath(props.locale, '/console/security')}>
                  <ShieldCheck />
                  {t('console.nav.security')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={localePath(props.locale, '/console/keys')}>
                  <KeyRound />
                  {t('console.nav.keys')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href={localePath(props.locale, '/console/wallet')}>
                  <Wallet />
                  {t('console.nav.wallet')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href={localePath(props.locale, '/console/settings')}>
                  <Settings />
                  {t('console.nav.settings')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={signOut} className='text-danger'>
                <LogOut />
                {t('common.signOut')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} locale={props.locale} />
    </>
  )
}
