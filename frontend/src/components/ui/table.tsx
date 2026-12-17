import * as React from 'react'

import { cn } from '@/lib/utils'

export function Table(props: React.ComponentProps<'table'>) {
  const { className, ...rest } = props
  return (
    <div className='w-full overflow-x-auto'>
      <table
        className={cn('w-full caption-bottom text-[13px]', className)}
        {...rest}
      />
    </div>
  )
}

export function TableHeader(props: React.ComponentProps<'thead'>) {
  const { className, ...rest } = props
  return <thead className={cn('[&_tr]:border-b [&_tr]:border-line', className)} {...rest} />
}

export function TableBody(props: React.ComponentProps<'tbody'>) {
  const { className, ...rest } = props
  return <tbody className={cn('[&_tr:last-child]:border-0', className)} {...rest} />
}

export function TableRow(props: React.ComponentProps<'tr'>) {
  const { className, ...rest } = props
  return (
    <tr
      className={cn(
        'border-b border-line transition-colors hover:bg-ink/[0.025] data-[state=selected]:bg-accent-soft/50',
        className
      )}
      {...rest}
    />
  )
}

export function TableHead(props: React.ComponentProps<'th'>) {
  const { className, ...rest } = props
  return (
    <th
      className={cn(
        'h-9 px-3 text-left align-middle text-[11px] font-medium uppercase tracking-[0.12em] text-subtle',
        className
      )}
      {...rest}
    />
  )
}

export function TableCell(props: React.ComponentProps<'td'>) {
  const { className, ...rest } = props
  return <td className={cn('px-3 py-3 align-middle', className)} {...rest} />
}

export function TableCaption(props: React.ComponentProps<'caption'>) {
  const { className, ...rest } = props
  return <caption className={cn('mt-3 text-xs text-muted', className)} {...rest} />
}
