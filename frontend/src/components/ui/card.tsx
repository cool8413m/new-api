import * as React from 'react'

import { cn } from '@/lib/utils'

export function Card(props: React.ComponentProps<'div'>) {
  const { className, ...rest } = props
  return (
    <div
      data-slot='card'
      className={cn(
        'rounded-md border border-line bg-surface/60 shadow-[inset_0_1px_0_rgb(255_255_255/0.03)] backdrop-blur-xl transition-colors hover:border-line-strong',
        className
      )}
      {...rest}
    />
  )
}

export function CardHeader(props: React.ComponentProps<'div'>) {
  const { className, ...rest } = props
  return (
    <div
      data-slot='card-header'
      className={cn('flex items-start justify-between gap-4 px-5 pt-5', className)}
      {...rest}
    />
  )
}

export function CardTitle(props: React.ComponentProps<'h3'>) {
  const { className, ...rest } = props
  return (
    <h3
      data-slot='card-title'
      className={cn('text-[15px] font-medium tracking-[-0.01em]', className)}
      {...rest}
    />
  )
}

export function CardDescription(props: React.ComponentProps<'p'>) {
  const { className, ...rest } = props
  return (
    <p
      data-slot='card-description'
      className={cn('mt-1 text-[13px] leading-5 text-muted', className)}
      {...rest}
    />
  )
}

export function CardContent(props: React.ComponentProps<'div'>) {
  const { className, ...rest } = props
  return <div data-slot='card-content' className={cn('p-5', className)} {...rest} />
}

export function CardFooter(props: React.ComponentProps<'div'>) {
  const { className, ...rest } = props
  return (
    <div
      data-slot='card-footer'
      className={cn('flex items-center gap-3 border-t border-line px-5 py-3', className)}
      {...rest}
    />
  )
}
