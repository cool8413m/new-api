'use client'

import * as TabsPrimitive from '@radix-ui/react-tabs'
import * as React from 'react'

import { cn } from '@/lib/utils'

export const Tabs = TabsPrimitive.Root

export function TabsList(props: React.ComponentProps<typeof TabsPrimitive.List>) {
  const { className, ...rest } = props
  return (
    <TabsPrimitive.List
      data-slot='tabs-list'
      className={cn(
        'inline-flex h-9 items-center gap-1 rounded-sm border border-line bg-canvas/70 p-1 text-muted',
        className
      )}
      {...rest}
    />
  )
}

export function TabsTrigger(props: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  const { className, ...rest } = props
  return (
    <TabsPrimitive.Trigger
      data-slot='tabs-trigger'
      className={cn(
        'inline-flex h-7 items-center justify-center rounded-[4px] px-3 text-[13px] font-medium transition-colors hover:text-ink data-[state=active]:bg-surface data-[state=active]:text-ink data-[state=active]:shadow-[0_1px_2px_rgb(17_19_21/0.08)]',
        className
      )}
      {...rest}
    />
  )
}

export function TabsContent(props: React.ComponentProps<typeof TabsPrimitive.Content>) {
  const { className, ...rest } = props
  return (
    <TabsPrimitive.Content
      data-slot='tabs-content'
      className={cn('mt-6 outline-none', className)}
      {...rest}
    />
  )
}
