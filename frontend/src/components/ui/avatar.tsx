'use client'

import * as AvatarPrimitive from '@radix-ui/react-avatar'
import * as React from 'react'

import { cn } from '@/lib/utils'

export function Avatar(props: React.ComponentProps<typeof AvatarPrimitive.Root>) {
  const { className, ...rest } = props
  return (
    <AvatarPrimitive.Root
      className={cn(
        'relative flex size-8 shrink-0 overflow-hidden rounded-full border border-line bg-accent-soft',
        className
      )}
      {...rest}
    />
  )
}

export function AvatarImage(props: React.ComponentProps<typeof AvatarPrimitive.Image>) {
  const { className, ...rest } = props
  return (
    <AvatarPrimitive.Image
      className={cn('aspect-square size-full object-cover', className)}
      {...rest}
    />
  )
}

export function AvatarFallback(
  props: React.ComponentProps<typeof AvatarPrimitive.Fallback>
) {
  const { className, ...rest } = props
  return (
    <AvatarPrimitive.Fallback
      className={cn(
        'flex size-full items-center justify-center bg-accent-soft text-[11px] font-medium text-accent-strong',
        className
      )}
      {...rest}
    />
  )
}
