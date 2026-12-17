'use client'

import { Check, CircleAlert, CircleX, Search } from 'lucide-react'
import Link from 'next/link'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label, Textarea } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

export function SeoSection(props: {
  title: string
  description?: string
  children: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <Card className={props.className}>
      <CardHeader>
        <div>
          <CardTitle>{props.title}</CardTitle>
          {props.description ? (
            <p className='mt-1 max-w-2xl text-[11px] leading-5 text-muted'>{props.description}</p>
          ) : null}
        </div>
        {props.action}
      </CardHeader>
      <CardContent className='space-y-5'>{props.children}</CardContent>
    </Card>
  )
}

export function TextField(props: {
  label: string
  description?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  counter?: boolean
  max?: number
  monospace?: boolean
  type?: string
}) {
  const length = props.value.length
  const over = props.max ? length > props.max : false
  return (
    <div>
      <div className='flex items-center justify-between gap-3'>
        <Label htmlFor={`seo-${props.label}`}>{props.label}</Label>
        {props.counter ? (
          <span className={cn('font-mono text-[9px]', over ? 'text-danger' : 'text-subtle')}>
            {length}{props.max ? ` / ${props.max}` : ''}
          </span>
        ) : null}
      </div>
      <Input
        id={`seo-${props.label}`}
        type={props.type}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        placeholder={props.placeholder}
        className={props.monospace ? 'font-mono text-[11px]' : undefined}
      />
      {props.description ? (
        <p className='mt-1.5 text-[10px] leading-5 text-subtle'>{props.description}</p>
      ) : null}
    </div>
  )
}

export function AreaField(props: {
  label: string
  description?: string
  value: string
  onChange: (value: string) => void
  rows?: number
  monospace?: boolean
  placeholder?: string
}) {
  return (
    <div>
      <Label htmlFor={`seo-area-${props.label}`}>{props.label}</Label>
      <Textarea
        id={`seo-area-${props.label}`}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        placeholder={props.placeholder}
        className={cn('min-h-28', props.monospace && 'font-mono text-[11px] leading-6')}
        rows={props.rows}
      />
      {props.description ? (
        <p className='mt-1.5 text-[10px] leading-5 text-subtle'>{props.description}</p>
      ) : null}
    </div>
  )
}

export function ToggleRow(props: {
  title: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className='flex items-start justify-between gap-4 rounded-sm border border-line bg-canvas/30 px-3 py-2.5'>
      <span>
        <span className='block text-[12px] font-medium'>{props.title}</span>
        {props.description ? (
          <span className='mt-0.5 block max-w-xl text-[10.5px] leading-5 text-muted'>
            {props.description}
          </span>
        ) : null}
      </span>
      <Switch checked={props.checked} onCheckedChange={props.onChange} aria-label={props.title} />
    </label>
  )
}

export function SnippetPreview(props: {
  title: string
  description: string
  url: string
  siteName: string
}) {
  return (
    <div className='rounded-md border border-line bg-white p-4 dark:bg-[#1b1f1d]'>
      <div className='flex items-center gap-2'>
        <span className='grid size-5 place-items-center rounded-full bg-canvas text-[8px] font-semibold text-accent'>
          {props.siteName.slice(0, 1)}
        </span>
        <div>
          <p className='text-[10px] leading-4 text-[#202124] dark:text-[#e8eaed]'>{props.siteName}</p>
          <p className='text-[9px] leading-4 text-[#4d5156] dark:text-[#9aa0a6]'>{props.url}</p>
        </div>
      </div>
      <p className='mt-2 line-clamp-2 text-[15px] leading-5 text-[#1a0dab] dark:text-[#8ab4f8]'>
        {props.title || 'Untitled page'}
      </p>
      <p className='mt-0.5 line-clamp-2 text-[11px] leading-[1.55] text-[#4d5156] dark:text-[#bdc1c6]'>
        {props.description || 'Add a description to control how this page appears in search results.'}
      </p>
    </div>
  )
}

export function SocialPreview(props: {
  title: string
  description: string
  image?: string
  siteName: string
  twitter: string
}) {
  return (
    <div className='overflow-hidden rounded-md border border-line bg-surface'>
      <div className='relative flex aspect-[1.91/1] items-end bg-[#0c1411] p-4'>
        {props.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={props.image} alt='' className='absolute inset-0 size-full object-cover' />
        ) : (
          <>
            <div className='absolute inset-0 surface-grid-sm opacity-20' />
            <div className='relative'>
              <p className='text-[9px] uppercase tracking-[0.18em] text-[#7ce3c8]'>{props.siteName}</p>
              <p className='mt-1 max-w-[28ch] font-serif text-[20px] leading-tight text-[#f4f3ee]'>
                {props.title || 'Every model. One accountable gateway.'}
              </p>
            </div>
          </>
        )}
      </div>
      <div className='p-3'>
        <p className='text-[9px] uppercase tracking-[0.12em] text-subtle'>{props.twitter || '@newapi'}</p>
        <p className='mt-1 line-clamp-1 text-[12px] font-medium'>{props.title}</p>
        <p className='mt-0.5 line-clamp-2 text-[10px] leading-5 text-muted'>{props.description}</p>
      </div>
    </div>
  )
}

export type HealthCheck = {
  id: string
  label: string
  status: 'pass' | 'warn' | 'fail'
  detail: string
}

export function ScoreRing(props: { score: number }) {
  const radius = 44
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (props.score / 100) * circumference
  return (
    <div className='relative grid size-32 place-items-center'>
      <svg viewBox='0 0 100 100' className='size-32 -rotate-90'>
        <circle cx='50' cy='50' r={radius} fill='none' stroke='var(--line)' strokeWidth='7' />
        <circle
          cx='50'
          cy='50'
          r={radius}
          fill='none'
          stroke='var(--accent)'
          strokeWidth='7'
          strokeLinecap='round'
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className='absolute text-center'>
        <p className='font-serif text-[2.2rem] leading-none'>{props.score}</p>
        <p className='mt-1 text-[8px] uppercase tracking-[0.14em] text-subtle'>score</p>
      </div>
    </div>
  )
}

export function HealthGrid(props: { checks: HealthCheck[] }) {
  return (
    <div className='grid gap-px overflow-hidden rounded-md border border-line bg-line sm:grid-cols-2'>
      {props.checks.map((check) => (
        <div key={check.id} className='flex items-start gap-2.5 bg-surface px-3.5 py-3'>
          <span
            className={cn(
              'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full',
              check.status === 'pass'
                ? 'bg-success-soft text-success'
                : check.status === 'warn'
                  ? 'bg-warning-soft text-warning'
                  : 'bg-danger-soft text-danger'
            )}
          >
            {check.status === 'pass' ? (
              <Check className='size-3' />
            ) : check.status === 'warn' ? (
              <CircleAlert className='size-3' />
            ) : (
              <CircleX className='size-3' />
            )}
          </span>
          <div>
            <p className='text-[11.5px] font-medium'>{check.label}</p>
            <p className='mt-0.5 text-[10px] leading-4 text-muted'>{check.detail}</p>
          </div>
        </div>
      ))}
    </div>
  )
}

export function AnswerPreview(props: { title: string; blocks: Array<{ question: string; answer: string }> }) {
  return (
    <div className='rounded-md border border-line bg-surface p-4'>
      <div className='flex items-center gap-2 text-[9px] uppercase tracking-[0.14em] text-subtle'>
        <Search className='size-3' />
        Answer engine preview
      </div>
      <p className='mt-3 text-[12px] font-medium'>{props.title}</p>
      <div className='mt-2 space-y-2'>
        {props.blocks.slice(0, 3).map((block) => (
          <div key={block.question} className='rounded-[5px] border border-line bg-canvas/40 p-2.5'>
            <p className='text-[10.5px] font-medium'>{block.question}</p>
            <p className='mt-1 line-clamp-3 text-[10px] leading-[1.6] text-muted'>{block.answer}</p>
          </div>
        ))}
      </div>
      <p className='mt-3 flex items-center gap-1 text-[9px] text-subtle'>
        <Link href='/llms.txt' target='_blank' className='text-accent hover:underline'>
          /llms.txt
        </Link>
        <span>·</span>
        <Link href='/llms-full.txt' target='_blank' className='text-accent hover:underline'>
          /llms-full.txt
        </Link>
      </p>
    </div>
  )
}

export function JsonStatus(props: { valid: boolean; message: string }) {
  return (
    <Badge variant={props.valid ? 'success' : 'danger'} className='gap-1'>
      {props.valid ? <Check className='size-2.5' /> : <CircleX className='size-2.5' />}
      {props.message}
    </Badge>
  )
}
