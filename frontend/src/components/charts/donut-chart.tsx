'use client'

import { useId } from 'react'

import { cn } from '@/lib/utils'

export type DonutSlice = {
  name: string
  value: number
  color: string
}

export function DonutChart(props: {
  data: DonutSlice[]
  centerLabel: string
  centerValue: string
  valueFormatter?: (value: number) => string
  className?: string
}) {
  const id = useId().replace(/:/g, '')
  const size = 220
  const radius = 84
  const strokeWidth = 20
  const center = size / 2
  const circumference = 2 * Math.PI * radius
  const total = props.data.reduce((sum, slice) => sum + Math.max(0, slice.value), 0)
  const formatter = props.valueFormatter ?? ((value: number) => String(Math.round(value)))
  let offset = 0

  return (
    <div className={cn('flex flex-col items-center gap-4 sm:flex-row sm:items-center', props.className)}>
      <div className='relative shrink-0'>
        <svg viewBox={`0 0 ${size} ${size}`} className='size-[190px]' role='img' aria-label={props.centerLabel}>
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill='none'
            stroke='var(--line)'
            strokeWidth={strokeWidth}
          />
          {total > 0
            ? props.data.map((slice) => {
                const length = (Math.max(0, slice.value) / total) * circumference
                const dash = Math.max(0, length - 2)
                const current = offset
                offset += length
                return (
                  <circle
                    key={`${id}-${slice.name}`}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill='none'
                    stroke={slice.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={-current}
                    strokeLinecap='butt'
                    transform={`rotate(-90 ${center} ${center})`}
                  >
                    <title>{`${slice.name}: ${formatter(slice.value)}`}</title>
                  </circle>
                )
              })
            : null}
        </svg>
        <div className='pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center'>
          <span className='font-mono text-[17px] font-medium text-ink'>{props.centerValue}</span>
          <span className='mt-1 max-w-[90px] text-[9px] uppercase tracking-[0.1em] text-subtle'>
            {props.centerLabel}
          </span>
        </div>
      </div>

      <ul className='w-full min-w-0 space-y-2'>
        {props.data.map((slice) => (
          <li key={slice.name} className='flex items-center justify-between gap-3 text-[10.5px]'>
            <span className='flex min-w-0 items-center gap-2 text-muted'>
              <span className='size-2 shrink-0 rounded-full' style={{ background: slice.color }} />
              <span className='truncate'>{slice.name}</span>
            </span>
            <span className='shrink-0 font-mono text-ink'>
              {total > 0 ? `${((slice.value / total) * 100).toFixed(1)}%` : '0%'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
