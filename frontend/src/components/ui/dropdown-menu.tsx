'use client'

import * as DropdownPrimitive from '@radix-ui/react-dropdown-menu'
import * as React from 'react'

import { cn } from '@/lib/utils'

export const DropdownMenu = DropdownPrimitive.Root
export const DropdownMenuTrigger = DropdownPrimitive.Trigger

export function DropdownMenuContent(
  props: React.ComponentProps<typeof DropdownPrimitive.Content>
) {
  const { className, sideOffset = 6, ...rest } = props
  return (
    <DropdownPrimitive.Portal>
      <DropdownPrimitive.Content
        sideOffset={sideOffset}
        className={cn(
          'z-50 min-w-44 rounded-md border border-line bg-surface p-1 shadow-[0_18px_48px_-28px_rgb(17_19_21/0.4)]',
          className
        )}
        {...rest}
      />
    </DropdownPrimitive.Portal>
  )
}

export function DropdownMenuItem(
  props: React.ComponentProps<typeof DropdownPrimitive.Item>
) {
  const { className, ...rest } = props
  return (
    <DropdownPrimitive.Item
      className={cn(
        'flex cursor-pointer select-none items-center gap-2 rounded-[4px] px-2.5 py-2 text-[13px] text-ink outline-none transition-colors data-[highlighted]:bg-ink/[0.05] [&_svg]:size-4 [&_svg]:text-muted',
        className
      )}
      {...rest}
    />
  )
}

export function DropdownMenuLabel(
  props: React.ComponentProps<typeof DropdownPrimitive.Label>
) {
  const { className, ...rest } = props
  return (
    <DropdownPrimitive.Label
      className={cn('px-2.5 py-1.5 text-[11px] uppercase tracking-[0.14em] text-subtle', className)}
      {...rest}
    />
  )
}

export function DropdownMenuSeparator(
  props: React.ComponentProps<typeof DropdownPrimitive.Separator>
) {
  const { className, ...rest } = props
  return (
    <DropdownPrimitive.Separator
      className={cn('my-1 h-px bg-line', className)}
      {...rest}
    />
  )
}
