import * as React from 'react'

import { cn } from '@/lib/utils'

export function Separator(
  props: React.ComponentProps<'div'> & { orientation?: 'horizontal' | 'vertical' }
) {
  const { className, orientation = 'horizontal', ...rest } = props
  return (
    <div
      role='separator'
      className={cn(
        'bg-line',
        orientation === 'horizontal' ? 'h-px w-full' : 'h-full w-px',
        className
      )}
      {...rest}
    />
  )
}

export function Skeleton(props: React.ComponentProps<'div'>) {
  const { className, ...rest } = props
  return (
    <div
      className={cn('animate-pulse rounded-sm bg-line/70', className)}
      {...rest}
    />
  )
}
