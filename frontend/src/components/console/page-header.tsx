import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export function ConsolePageHeader(props: {
  eyebrow?: string
  title: string
  description?: string
  actions?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-4 pb-6 md:flex-row md:items-end',
        props.className
      )}
    >
      <div>
        {props.eyebrow ? (
          <p className='flex items-center gap-2 text-[9px] uppercase tracking-[0.2em] text-accent'>
            <span className='h-px w-5 bg-[linear-gradient(90deg,var(--accent),transparent)]' />
            {props.eyebrow}
          </p>
        ) : null}
        <h1 className='mt-1.5 text-[26px] font-medium leading-tight tracking-[-0.035em] text-ink md:text-[30px]'>
          {props.title}
        </h1>
        {props.description ? (
          <p className='mt-1.5 max-w-2xl text-[12.5px] leading-6 text-muted'>{props.description}</p>
        ) : null}
      </div>
      {props.actions ? <div className='flex flex-wrap items-center gap-2'>{props.actions}</div> : null}
    </div>
  )
}

export function StatCard(props: {
  label: string
  value: string
  hint?: string
  trend?: string
  icon?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('group relative overflow-hidden rounded-md border border-line bg-surface/50 p-4 backdrop-blur-xl transition-colors hover:border-accent/25 md:p-5', props.className)}>
      <div aria-hidden className='pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--accent),transparent)] opacity-30 transition-opacity group-hover:opacity-70' />
      <div className='flex items-center justify-between gap-3'>
        <p className='text-[10px] uppercase tracking-[0.12em] text-subtle'>{props.label}</p>
        {props.icon ? <span className='text-accent/70'>{props.icon}</span> : null}
      </div>
      <p className='mt-2.5 font-mono text-[22px] font-medium leading-none tracking-[-0.02em] text-gradient tnum'>
        {props.value}
      </p>
      <div className='mt-2 flex items-center justify-between gap-2'>
        {props.hint ? <p className='text-[10px] text-subtle'>{props.hint}</p> : <span />}
        {props.trend ? <span className='text-[10px] text-success'>{props.trend}</span> : null}
      </div>
    </div>
  )
}

export function EmptyPanel(props: {
  title: string
  description?: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className='flex flex-col items-center justify-center rounded-md border border-dashed border-line-strong bg-surface/60 px-6 py-16 text-center'>
      {props.icon ? (
        <span className='mb-4 grid size-10 place-items-center rounded-md border border-line bg-canvas text-muted'>
          {props.icon}
        </span>
      ) : null}
      <p className='text-[13px] font-medium'>{props.title}</p>
      {props.description ? (
        <p className='mt-1 max-w-sm text-[11.5px] leading-5 text-muted'>{props.description}</p>
      ) : null}
      {props.action ? <div className='mt-4'>{props.action}</div> : null}
    </div>
  )
}
