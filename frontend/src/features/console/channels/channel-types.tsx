'use client'

import * as PopoverPrimitive from '@radix-ui/react-popover'
import { Check, ChevronDown, Search } from 'lucide-react'
import { useId, useState } from 'react'

import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'

export const CHANNEL_TYPE_VALUES = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27,
  31, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55,
  56, 57, 58, 59, 60, 61, 62, 63,
]

const ANY_CHANNEL_TYPE = '__any__'

type ChannelTypeOption = {
  value: string
  label: string
  searchText: string
}

export function channelTypeLabel(t: (key: string) => string, type: number): string {
  const key = `console.channelTypes.${type}`
  const label = t(key)
  return label === key ? `${t('console.channelTypes.unknown')} (${type})` : label
}

export function ChannelTypeSelect(props: {
  id?: string
  value: string
  onValueChange: (value: string) => void
  allowAny?: boolean
  disabled?: boolean
  placeholder?: string
}) {
  const { t } = useI18n()
  const listboxId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const hasOption = CHANNEL_TYPE_VALUES.some((value) => String(value) === props.value)
  const numericValue = Number(props.value)
  const fallbackLabel =
    props.value !== '' && Number.isInteger(numericValue) && numericValue >= 0
      ? `${channelTypeLabel(t, numericValue)} (${props.value})`
      : props.value
  const anyLabel = t('console.channelTypes.any')
  const options: ChannelTypeOption[] = []
  if (props.allowAny) {
    options.push({
      value: ANY_CHANNEL_TYPE,
      label: anyLabel,
      searchText: anyLabel.toLowerCase(),
    })
  }
  for (const value of CHANNEL_TYPE_VALUES) {
    const name = channelTypeLabel(t, value)
    const label = `${name} (${value})`
    options.push({
      value: String(value),
      label,
      searchText: `${label} ${name}`.toLowerCase(),
    })
  }
  if (props.value !== '' && !hasOption) {
    options.push({
      value: props.value,
      label: fallbackLabel,
      searchText: fallbackLabel.toLowerCase(),
    })
  }
  const normalizedQuery = query.trim().toLowerCase()
  const filtered = normalizedQuery
    ? options.filter((option) => option.searchText.includes(normalizedQuery))
    : options
  const currentValue = props.allowAny ? props.value || ANY_CHANNEL_TYPE : props.value
  const selected = options.find((option) => option.value === currentValue)
  const selectedLabel = selected?.label ?? ''

  function choose(value: string) {
    props.onValueChange(value === ANY_CHANNEL_TYPE ? '' : value)
    setOpen(false)
    setQuery('')
  }

  function handleOpenChange(nextOpen: boolean) {
    setOpen(nextOpen)
    if (!nextOpen) setQuery('')
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={handleOpenChange}>
      <PopoverPrimitive.Trigger asChild>
        <button
          id={props.id}
          type='button'
          role='combobox'
          aria-haspopup='listbox'
          aria-expanded={open}
          aria-controls={listboxId}
          aria-label={props.placeholder ?? t('console.channelTypes.placeholder')}
          disabled={props.disabled}
          className={cn(
            'flex h-10 w-full items-center justify-between gap-2 rounded-sm border border-line bg-canvas/60 px-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-50'
          )}
        >
          <span className={cn('truncate text-left', !selectedLabel && 'text-subtle')}>
            {selectedLabel || props.placeholder || t('console.channelTypes.placeholder')}
          </span>
          <ChevronDown className='size-4 shrink-0 text-muted' />
        </button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align='start'
          sideOffset={4}
          className='z-[60] w-[var(--radix-popover-trigger-width)] overflow-hidden rounded-md border border-line bg-surface shadow-[0_18px_48px_-28px_rgb(17_19_21/0.4)]'
        >
          <div className='border-b border-line p-2'>
            <div className='relative'>
              <Search className='pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle' />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && filtered.length > 0) {
                    event.preventDefault()
                    choose(filtered[0].value)
                  }
                }}
                placeholder={t('console.channelTypes.searchPlaceholder')}
                aria-label={t('console.channelTypes.searchPlaceholder')}
                autoComplete='off'
                className='h-8 w-full rounded-sm border border-line bg-canvas/60 pl-8 pr-2 text-[12px] text-ink outline-none transition placeholder:text-subtle focus:border-accent focus:ring-2 focus:ring-accent/15'
              />
            </div>
          </div>
          <div id={listboxId} role='listbox' className='max-h-64 overflow-y-auto p-1'>
            {filtered.length === 0 ? (
              <p className='px-2.5 py-4 text-center text-[11px] text-subtle'>
                {t('console.channelTypes.empty')}
              </p>
            ) : (
              filtered.map((option) => {
                const active = option.value === currentValue
                return (
                  <button
                    key={option.value}
                    type='button'
                    role='option'
                    aria-selected={active}
                    className='flex w-full items-center justify-between gap-2 rounded-[4px] px-2.5 py-2 text-left text-[13px] text-ink outline-none transition-colors hover:bg-ink/[0.05] focus:bg-ink/[0.05]'
                    onClick={() => choose(option.value)}
                  >
                    <span className='truncate'>{option.label}</span>
                    {active ? <Check className='size-3.5 shrink-0 text-accent' /> : null}
                  </button>
                )
              })
            )}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}
