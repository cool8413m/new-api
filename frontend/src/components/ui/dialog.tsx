'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import * as React from 'react'

import { cn } from '@/lib/utils'

export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger
export const DialogClose = DialogPrimitive.Close

export function DialogContent(
  props: React.ComponentProps<typeof DialogPrimitive.Content> & {
    showClose?: boolean
  }
) {
  const { className, children, showClose = true, ...rest } = props
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className='fixed inset-0 z-50 bg-ink/35 backdrop-blur-[2px] data-[state=closed]:animate-[fade-in_0.15s_ease] data-[state=open]:animate-[fade-in_0.15s_ease]' />
      <DialogPrimitive.Content
        data-slot='dialog-content'
        className={cn(
          'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-line bg-surface p-6 shadow-[0_28px_80px_-40px_rgb(17_19_21/0.45)] outline-none data-[state=closed]:animate-[fade-in_0.12s_ease] data-[state=open]:animate-[fade-up_0.2s_cubic-bezier(0.22,1,0.36,1)]',
          className
        )}
        {...rest}
      >
        {children}
        {showClose ? (
          <DialogPrimitive.Close
            aria-label='Close'
            className='absolute right-4 top-4 rounded-sm p-1 text-muted transition-colors hover:bg-ink/5 hover:text-ink'
          >
            <X className='size-4' />
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

export function DialogHeader(props: React.ComponentProps<'div'>) {
  const { className, ...rest } = props
  return <div className={cn('mb-5 space-y-1.5 pr-8', className)} {...rest} />
}

export function DialogTitle(props: React.ComponentProps<typeof DialogPrimitive.Title>) {
  const { className, ...rest } = props
  return (
    <DialogPrimitive.Title
      className={cn('text-lg font-medium tracking-[-0.02em]', className)}
      {...rest}
    />
  )
}

export function DialogDescription(
  props: React.ComponentProps<typeof DialogPrimitive.Description>
) {
  const { className, ...rest } = props
  return (
    <DialogPrimitive.Description
      className={cn('text-[13px] leading-6 text-muted', className)}
      {...rest}
    />
  )
}

export function DialogFooter(props: React.ComponentProps<'div'>) {
  const { className, ...rest } = props
  return (
    <div
      className={cn('mt-6 flex items-center justify-end gap-2', className)}
      {...rest}
    />
  )
}
