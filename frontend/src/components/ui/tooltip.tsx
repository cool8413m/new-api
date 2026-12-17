'use client'

import * as TooltipPrimitive from '@radix-ui/react-tooltip'
import * as React from 'react'

import { cn } from '@/lib/utils'

export const TooltipProvider = TooltipPrimitive.Provider
export const Tooltip = TooltipPrimitive.Root
export const TooltipTrigger = TooltipPrimitive.Trigger

export function TooltipContent(
  props: React.ComponentProps<typeof TooltipPrimitive.Content>
) {
  const { className, sideOffset = 6, ...rest } = props
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        sideOffset={sideOffset}
        className={cn(
          'z-50 rounded-[4px] bg-ink px-2 py-1 text-[11px] text-canvas shadow-md',
          className
        )}
        {...rest}
      />
    </TooltipPrimitive.Portal>
  )
}
