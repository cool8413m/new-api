'use client'

import * as SelectPrimitive from '@radix-ui/react-select'
import { Check, ChevronDown } from 'lucide-react'
import * as React from 'react'

import { cn } from '@/lib/utils'

export const Select = SelectPrimitive.Root
export const SelectValue = SelectPrimitive.Value
export const SelectGroup = SelectPrimitive.Group

export function SelectTrigger(
  props: React.ComponentProps<typeof SelectPrimitive.Trigger>
) {
  const { className, children, ...rest } = props
  return (
    <SelectPrimitive.Trigger
      className={cn(
        'flex h-10 w-full items-center justify-between gap-2 rounded-sm border border-line bg-canvas/60 px-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-50 data-[placeholder]:text-subtle',
        className
      )}
      {...rest}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown className='size-4 text-muted' />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

export function SelectContent(
  props: React.ComponentProps<typeof SelectPrimitive.Content>
) {
  const { className, children, position = 'popper', ...rest } = props
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        position={position}
        className={cn(
          'z-50 max-h-80 min-w-[8rem] overflow-hidden rounded-md border border-line bg-surface shadow-[0_18px_48px_-28px_rgb(17_19_21/0.4)]',
          position === 'popper' && 'w-[var(--radix-select-trigger-width)]',
          className
        )}
        {...rest}
      >
        <SelectPrimitive.Viewport className='p-1'>{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

export function SelectItem(props: React.ComponentProps<typeof SelectPrimitive.Item>) {
  const { className, children, ...rest } = props
  return (
    <SelectPrimitive.Item
      className={cn(
        'relative flex cursor-pointer select-none items-center rounded-[4px] py-2 pl-8 pr-3 text-[13px] text-ink outline-none transition-colors data-[highlighted]:bg-ink/[0.05] data-[disabled]:pointer-events-none data-[disabled]:opacity-50',
        className
      )}
      {...rest}
    >
      <span className='absolute left-2.5 flex size-4 items-center justify-center'>
        <SelectPrimitive.ItemIndicator>
          <Check className='size-3.5 text-accent' />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  )
}
