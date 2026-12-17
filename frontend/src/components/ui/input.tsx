import * as React from 'react'

import { cn } from '@/lib/utils'

export function Input(props: React.ComponentProps<'input'>) {
  const { className, type, ...rest } = props
  return (
    <input
      type={type}
      data-slot='input'
      className={cn(
        'h-10 w-full rounded-sm border border-line bg-surface/50 px-3 text-sm text-ink outline-none transition placeholder:text-subtle focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--accent)_16%,transparent)] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...rest}
    />
  )
}

export function Textarea(props: React.ComponentProps<'textarea'>) {
  const { className, ...rest } = props
  return (
    <textarea
      data-slot='textarea'
      className={cn(
        'min-h-24 w-full rounded-sm border border-line bg-surface/50 px-3 py-2.5 text-sm leading-6 text-ink outline-none transition placeholder:text-subtle focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_color-mix(in_oklab,var(--accent)_16%,transparent)] disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...rest}
    />
  )
}

export function Label(props: React.ComponentProps<'label'>) {
  const { className, ...rest } = props
  return (
    <label
      data-slot='label'
      className={cn('mb-1.5 block text-[13px] font-medium text-ink', className)}
      {...rest}
    />
  )
}

export function FieldHint(props: React.ComponentProps<'p'>) {
  const { className, ...rest } = props
  return <p className={cn('mt-1.5 text-xs leading-5 text-muted', className)} {...rest} />
}

export function FieldError(props: React.ComponentProps<'p'>) {
  const { className, ...rest } = props
  return <p className={cn('mt-1.5 text-xs text-danger', className)} {...rest} />
}
