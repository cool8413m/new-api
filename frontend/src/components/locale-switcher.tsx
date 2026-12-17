'use client'

import { Check, Languages } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useTransition } from 'react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { localeNames, locales, stripLocale, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'

export function LocaleSwitcher(props: { compact?: boolean; align?: 'start' | 'end' }) {
  const { locale, t } = useI18n()
  const pathname = usePathname()
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  function changeLocale(next: Locale) {
    // eslint-disable-next-line react-hooks/immutability
    document.cookie = `NEXT_LOCALE=${next};path=/;max-age=31536000;samesite=lax`
    const rest = stripLocale(pathname)
    const target = rest === '/' ? `/${next}` : `/${next}${rest}`
    startTransition(() => router.push(target))
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type='button'
          aria-label={t('common.language')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-sm text-muted transition-colors hover:text-ink',
            props.compact
              ? 'size-9 justify-center hover:bg-ink/[0.05]'
              : 'h-9 border border-line bg-canvas/70 px-2.5 text-[12px]'
          )}
        >
          <Languages className='size-4' />
          {props.compact ? null : <span className='uppercase tracking-[0.08em]'>{locale === 'zh-CN' ? '简' : locale === 'zh-TW' ? '繁' : locale}</span>}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={props.align ?? 'end'} className='max-h-80 overflow-y-auto'>
        <DropdownMenuLabel>{t('common.language')}</DropdownMenuLabel>
        {locales.map((item) => (
          <DropdownMenuItem
            key={item}
            onSelect={() => changeLocale(item)}
            className={cn(pending && 'opacity-70')}
          >
            <span className='flex-1'>{localeNames[item]}</span>
            {item === locale ? <Check className='size-3.5 text-accent' /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
