import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'

import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-line bg-canvas/60 text-muted',
        accent: 'border-accent/30 bg-accent/10 text-accent shadow-[0_0_18px_-10px_var(--accent)]',
        success: 'border-success/25 bg-success-soft text-success',
        warning: 'border-warning/25 bg-warning-soft text-warning',
        danger: 'border-danger/25 bg-danger-soft text-danger',
        info: 'border-info/25 bg-info-soft text-info',
        brass: 'border-brass/30 bg-brass-soft text-brass shadow-[0_0_18px_-10px_var(--brass)]',
        outline: 'border-line-strong bg-transparent text-muted',
      },
    },
    defaultVariants: { variant: 'default' },
  }
)

export function Badge(
  props: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>
) {
  const { className, variant, ...rest } = props
  return (
    <span
      data-slot='badge'
      className={cn(badgeVariants({ variant }), className)}
      {...rest}
    />
  )
}

export function StatusDot(props: { tone?: 'success' | 'warning' | 'danger' | 'muted'; className?: string }) {
  const tone = props.tone ?? 'success'
  const colors = {
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    muted: 'bg-subtle',
  }
  return (
    <span
      aria-hidden
      className={cn('inline-block size-1.5 rounded-full', colors[tone], props.className)}
    />
  )
}
