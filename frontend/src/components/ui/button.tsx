import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'

import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-sm text-sm font-medium transition-[background,color,border,box-shadow,transform,filter] duration-200 disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 active:translate-y-px',
  {
    variants: {
      variant: {
        default:
          'bg-[linear-gradient(115deg,#7ce7ff_0%,#a78bfa_52%,#ff8ae2_100%)] text-[#05060b] shadow-[0_0_28px_-10px_color-mix(in_oklab,var(--accent)_75%,transparent)] hover:brightness-110 hover:shadow-[0_0_38px_-8px_color-mix(in_oklab,var(--accent)_80%,transparent)]',
        secondary:
          'border border-line-strong bg-surface/70 text-ink backdrop-blur hover:border-accent/40 hover:bg-accent/5',
        outline:
          'border border-line-strong bg-surface/40 text-ink backdrop-blur hover:border-accent/50 hover:bg-accent/5 hover:shadow-[0_0_26px_-14px_color-mix(in_oklab,var(--accent)_80%,transparent)]',
        ghost: 'text-muted hover:bg-accent/5 hover:text-ink',
        soft: 'border border-accent/25 bg-accent/10 text-accent hover:bg-accent/15',
        danger: 'bg-danger text-white shadow-[0_0_26px_-12px_var(--danger)] hover:brightness-110',
        link: 'text-accent underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 px-3 text-[13px]',
        md: 'h-10 px-4',
        lg: 'h-12 px-6 text-[15px]',
        icon: 'size-9',
        'icon-sm': 'size-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
)

export type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }

export function Button(props: ButtonProps) {
  const { className, variant, size, asChild = false, ...rest } = props
  const Comp = asChild ? Slot : 'button'
  return (
    <Comp
      data-slot='button'
      className={cn(buttonVariants({ variant, size }), className)}
      {...rest}
    />
  )
}

export { buttonVariants }
