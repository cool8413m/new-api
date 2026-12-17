'use client'

import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

import { useTheme } from '@/components/theme-provider'

import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'

const options = [
  { value: 'light', icon: Sun, key: 'common.light' },
  { value: 'dark', icon: Moon, key: 'common.dark' },
  { value: 'system', icon: Monitor, key: 'common.system' },
] as const

export function ThemeToggle(props: { compact?: boolean }) {
  const { theme, setTheme } = useTheme()
  const { t } = useI18n()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)
  }, [])

  if (props.compact) {
    const isDark = mounted && theme === 'dark'
    return (
      <button
        type='button'
        aria-label={t('common.theme')}
        onClick={() => setTheme(isDark ? 'light' : 'dark')}
        className='inline-flex size-9 items-center justify-center rounded-sm text-muted transition-colors hover:bg-ink/[0.05] hover:text-ink'
      >
        {isDark ? <Moon className='size-4' /> : <Sun className='size-4' />}
      </button>
    )
  }

  return (
    <div
      role='radiogroup'
      aria-label={t('common.theme')}
      className='inline-flex items-center gap-0.5 rounded-sm border border-line bg-canvas/70 p-0.5'
    >
      {options.map((option) => {
        const Icon = option.icon
        const active = mounted && theme === option.value
        return (
          <button
            key={option.value}
            type='button'
            role='radio'
            aria-checked={active}
            aria-label={t(option.key)}
            title={t(option.key)}
            onClick={() => setTheme(option.value)}
            className={cn(
              'inline-flex size-7 items-center justify-center rounded-[4px] transition-colors',
              active
                ? 'bg-surface text-ink shadow-[0_1px_2px_rgb(17_19_21/0.08)]'
                : 'text-muted hover:text-ink'
            )}
          >
            <Icon className='size-3.5' />
          </button>
        )
      })}
    </div>
  )
}
