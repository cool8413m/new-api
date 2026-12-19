'use client'

import { Check, ChevronDown, Plus, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'

function useDismiss(open: boolean, setOpen: (open: boolean) => void) {
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    function handlePointer(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointer)
    return () => document.removeEventListener('mousedown', handlePointer)
  }, [open, setOpen])
  return rootRef
}

export type SearchableComboboxOption =
  | string
  | {
      value: string
      label?: string
      description?: string
    }

type NormalizedComboboxOption = {
  value: string
  label: string
  description?: string
}

export function SearchableCombobox(props: {
  id?: string
  value: string
  options: SearchableComboboxOption[]
  onChange: (value: string) => void
  placeholder?: string
  emptyText?: string
  allowCustom?: boolean
  strict?: boolean
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  function setDropdownOpen(next: boolean) {
    if (!next) setSearch('')
    setOpen(next)
  }
  const rootRef = useDismiss(open, setDropdownOpen)
  const strict = props.strict === true
  const normalizedOptions = useMemo<NormalizedComboboxOption[]>(
    () =>
      props.options.map((option) =>
        typeof option === 'string'
          ? { value: option, label: option }
          : {
              value: option.value,
              label: option.label ?? option.value,
              description: option.description,
            }
      ),
    [props.options]
  )
  const selected = normalizedOptions.find((option) => option.value === props.value)
  const normalized = props.value.trim().toLowerCase()
  const exactMatch = normalizedOptions.some(
    (option) =>
      option.value.toLowerCase() === normalized ||
      option.label.toLowerCase() === normalized
  )
  const query = strict ? search.trim().toLowerCase() : normalized
  const filtered = useMemo(() => {
    if (strict) {
      if (!query) return normalizedOptions
      return normalizedOptions.filter((option) =>
        [option.value, option.label, option.description ?? '']
          .join(' ')
          .toLowerCase()
          .includes(query)
      )
    }
    if (!query || exactMatch) return normalizedOptions
    return normalizedOptions.filter(
      (option) =>
        option.value.toLowerCase().includes(query) ||
        option.label.toLowerCase().includes(query)
    )
  }, [exactMatch, normalizedOptions, query, strict])
  const customValue = props.value.trim()
  const showCustom =
    !strict && props.allowCustom !== false && customValue !== '' && !exactMatch
  const limit = 120
  const visibleOptions = filtered.slice(0, limit)
  const displayValue = strict
    ? open
      ? search
      : selected?.label ?? props.value
    : props.value

  return (
    <div ref={rootRef} className='relative'>
      <div className='relative'>
        <Input
          id={props.id}
          value={displayValue}
          onChange={(event) => {
            if (strict) {
              setSearch(event.target.value)
              setOpen(true)
              return
            }
            props.onChange(event.target.value)
            setOpen(true)
          }}
          onFocus={() => {
            if (!open && strict) setSearch('')
            setOpen(true)
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setDropdownOpen(false)
              return
            }
            if (strict && event.key === 'Enter' && open && visibleOptions.length > 0) {
              event.preventDefault()
              props.onChange(visibleOptions[0].value)
              setDropdownOpen(false)
            }
          }}
          placeholder={props.placeholder}
          autoComplete='off'
          className='pr-9 font-mono text-[12px]'
        />
        <ChevronDown className='pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-subtle' />
      </div>
      {open ? (
        <div className='absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-line bg-surface p-1 shadow-[0_18px_48px_-28px_rgb(17_19_21/0.4)]'>
          {showCustom ? (
            <button
              type='button'
              className='flex w-full items-center gap-2 rounded-[4px] px-2.5 py-2 text-left text-[11.5px] text-muted hover:bg-accent-soft hover:text-accent-strong'
              onClick={() => setDropdownOpen(false)}
            >
              <Plus className='size-3.5' />
              {t('console.models.useCustomName', { name: customValue })}
            </button>
          ) : null}
          {visibleOptions.length === 0 && !showCustom ? (
            <p className='px-2.5 py-4 text-center text-[11px] text-subtle'>
              {props.emptyText ?? t('console.models.noModelOptions')}
            </p>
          ) : null}
          {visibleOptions.map((option) => {
            const active = strict
              ? option.value === props.value
              : option.value.toLowerCase() === normalized
            return (
              <button
                type='button'
                key={option.value}
                className='flex w-full items-center justify-between gap-2 rounded-[4px] px-2.5 py-2 text-left font-mono text-[11.5px] text-ink hover:bg-accent-soft hover:text-accent-strong'
                onClick={() => {
                  props.onChange(option.value)
                  setDropdownOpen(false)
                }}
              >
                <span className='min-w-0'>
                  <span className='block truncate'>{option.label}</span>
                  {option.description ? (
                    <span className='mt-0.5 block truncate font-sans text-[10px] font-normal text-subtle'>
                      {option.description}
                    </span>
                  ) : null}
                </span>
                {active ? <Check className='size-3.5 shrink-0 text-accent' /> : null}
              </button>
            )
          })}
          {filtered.length > limit ? (
            <p className='px-2.5 py-2 text-[10px] text-subtle'>
              {t('console.models.moreOptions', { count: filtered.length - limit })}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function SearchableMultiSelect(props: {
  id?: string
  values: string[]
  options: string[]
  onChange: (values: string[]) => void
  placeholder?: string
  emptyText?: string
  allowCustom?: boolean
  keepSearchOnSelect?: boolean
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const rootRef = useDismiss(open, setOpen)
  const allowCustom = props.allowCustom !== false
  const selected = useMemo(
    () => new Set(props.values.map((value) => value.toLowerCase())),
    [props.values]
  )
  const trimmed = search.trim()
  const filtered = useMemo(() => {
    const normalized = trimmed.toLowerCase()
    if (!normalized) return props.options
    return props.options.filter((option) => option.toLowerCase().includes(normalized))
  }, [props.options, trimmed])
  const exactMatch = props.options.some((option) => option.toLowerCase() === trimmed.toLowerCase())
  const canAddCustom =
    allowCustom &&
    trimmed !== '' &&
    !selected.has(trimmed.toLowerCase()) &&
    !exactMatch

  function toggle(option: string) {
    const key = option.toLowerCase()
    if (selected.has(key)) {
      props.onChange(props.values.filter((value) => value.toLowerCase() !== key))
    } else {
      props.onChange([...props.values, option])
    }
    if (!props.keepSearchOnSelect) setSearch('')
  }

  function addCustom() {
    if (!allowCustom || !trimmed) return
    if (!selected.has(trimmed.toLowerCase())) {
      props.onChange([...props.values, trimmed])
    }
    setSearch('')
    setOpen(true)
  }

  return (
    <div ref={rootRef} className='relative'>
      <div
        className={cn(
          'flex min-h-10 w-full flex-wrap items-center gap-1.5 rounded-sm border border-line bg-surface/50 px-2 py-1.5 transition focus-within:border-accent focus-within:bg-surface focus-within:shadow-[0_0_0_3px_color-mix(in_oklab,var(--accent)_16%,transparent)]'
        )}
        onClick={() => setOpen(true)}
      >
        {props.values.map((value) => (
          <Badge key={value} variant='accent' className='gap-1 pr-1 font-normal'>
            {value}
            <button
              type='button'
              aria-label={t('console.models.removeTag', { tag: value })}
              className='rounded-full p-0.5 hover:bg-ink/10'
              onClick={(event) => {
                event.stopPropagation()
                toggle(value)
              }}
            >
              <X className='size-2.5' />
            </button>
          </Badge>
        ))}
        <input
          id={props.id}
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault()
              if (allowCustom) {
                addCustom()
              } else if (event.key === 'Enter' && filtered.length > 0) {
                toggle(filtered[0])
              }
            } else if (event.key === 'Backspace' && search === '' && props.values.length > 0) {
              props.onChange(props.values.slice(0, -1))
            } else if (event.key === 'Escape') {
              setOpen(false)
            }
          }}
          placeholder={props.values.length === 0 ? props.placeholder : ''}
          className='min-w-[110px] flex-1 bg-transparent px-1 py-1 text-[12px] text-ink outline-none placeholder:text-subtle'
          autoComplete='off'
        />
        <ChevronDown className='size-4 shrink-0 text-subtle' />
      </div>
      {open ? (
        <div className='absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-md border border-line bg-surface p-1 shadow-[0_18px_48px_-28px_rgb(17_19_21/0.4)]'>
          {canAddCustom ? (
            <button
              type='button'
              className='flex w-full items-center gap-2 rounded-[4px] px-2.5 py-2 text-left text-[11.5px] text-muted hover:bg-accent-soft hover:text-accent-strong'
              onClick={addCustom}
            >
              <Plus className='size-3.5' />
              {t('console.models.addCustomTag', { tag: trimmed })}
            </button>
          ) : null}
          {filtered.length === 0 && !canAddCustom ? (
            <p className='px-2.5 py-4 text-center text-[11px] text-subtle'>
              {props.emptyText ?? t('console.models.noTagOptions')}
            </p>
          ) : null}
          {filtered.map((option) => {
            const active = selected.has(option.toLowerCase())
            return (
              <button
                type='button'
                key={option}
                className='flex w-full items-center justify-between gap-2 rounded-[4px] px-2.5 py-2 text-left text-[11.5px] text-ink hover:bg-accent-soft hover:text-accent-strong'
                onClick={() => toggle(option)}
              >
                <span className='truncate'>{option}</span>
                {active ? <Check className='size-3.5 shrink-0 text-accent' /> : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}
