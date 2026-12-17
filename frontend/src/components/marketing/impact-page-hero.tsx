import type { ReactNode } from 'react'

import { AuroraBackground } from '@/components/aurora-background'
import { cn } from '@/lib/utils'

export function ImpactPageHero(props: {
  kicker: string
  title: string
  accent: string
  description: string
  word: string
  aside?: ReactNode
  children?: ReactNode
  className?: string
}) {
  return (
    <section
      className={cn(
        'on-dark relative isolate overflow-hidden border-b border-line/60 bg-[#03050a]',
        props.className
      )}
    >
      <AuroraBackground beams />
      <div aria-hidden className='surface-grid radial-fade absolute inset-0 opacity-60' />
      <span
        aria-hidden
        className='pointer-events-none absolute -right-6 top-6 select-none font-display text-[clamp(6rem,18vw,17rem)] font-bold uppercase leading-none tracking-[-0.08em] text-outline opacity-[0.08]'
      >
        {props.word}
      </span>

      <div className='relative w-full px-5 pb-16 pt-16 md:px-[5vw] md:pb-24 md:pt-24'>
        <div className='flex flex-wrap items-center justify-between gap-4'>
          <p className='flex items-center gap-2 text-[10px] uppercase tracking-[0.24em] text-accent'>
            <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_10px_var(--accent)]' />
            {props.kicker}
          </p>
          <span className='hidden font-mono text-[9px] uppercase tracking-[0.18em] text-subtle md:inline'>
            gateway / live
          </span>
        </div>

        <h1 className='mt-6 text-[clamp(3rem,8.2vw,10.5rem)] font-semibold uppercase leading-[0.85] tracking-[-0.07em]'>
          <span className='block text-ink'>{props.title}</span>
          <span className='mt-1 block text-gradient'>{props.accent}</span>
        </h1>

        <div className='mt-10 grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-end'>
          <div>
            <p className='max-w-3xl text-[14px] leading-7 text-muted'>{props.description}</p>
            {props.children ? <div className='mt-7'>{props.children}</div> : null}
          </div>
          {props.aside ? <div className='relative'>{props.aside}</div> : null}
        </div>
      </div>

      <div className='relative border-t border-line/60'>
        <div className='flex w-full items-center justify-between px-5 py-3 font-mono text-[9px] uppercase tracking-[0.18em] text-subtle md:px-[5vw]'>
          <span>GATEWAY / {props.word}</span>
          <span className='inline-flex items-center gap-1.5'>
            <span className='size-1 rounded-full bg-success' />
            gateway live
          </span>
        </div>
      </div>
    </section>
  )
}
