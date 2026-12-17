'use client'

import { useId } from 'react'

import { cn } from '@/lib/utils'

export type AreaPoint = { label: string; value: number }

export function AreaChart(props: {
  data: AreaPoint[]
  height?: number
  className?: string
  valueFormatter?: (value: number) => string
}) {
  const id = useId().replace(/:/g, '')
  const width = 720
  const height = 220
  const padding = { top: 12, right: 10, bottom: 26, left: 38 }
  const values = props.data.map((point) => point.value)
  const max = Math.max(...values, 1) * 1.12
  const min = 0
  const plotWidth = width - padding.left - padding.right
  const plotHeight = height - padding.top - padding.bottom

  const coords = props.data.map((point, index) => {
    const x = padding.left + (index / Math.max(1, props.data.length - 1)) * plotWidth
    const y = padding.top + (1 - (point.value - min) / (max - min)) * plotHeight
    return { x, y, ...point }
  })

  const line = coords.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' L ')
  const area = `M ${coords[0]?.x ?? padding.left},${padding.top + plotHeight} L ${line} L ${coords[coords.length - 1]?.x ?? width - padding.right},${padding.top + plotHeight} Z`
  const yTicks = [0, 0.25, 0.5, 0.75, 1]
  const formatter = props.valueFormatter ?? ((value: number) => String(Math.round(value)))

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio='none'
      className={cn('h-full w-full', props.className)}
      role='img'
      aria-label='Traffic chart'
    >
      <defs>
        <linearGradient id={`area-${id}`} x1='0' y1='0' x2='0' y2='1'>
          <stop offset='0%' stopColor='var(--accent)' stopOpacity='0.28' />
          <stop offset='60%' stopColor='var(--accent-strong)' stopOpacity='0.08' />
          <stop offset='100%' stopColor='var(--accent-strong)' stopOpacity='0' />
        </linearGradient>
        <linearGradient id={`stroke-${id}`} x1='0' y1='0' x2='1' y2='0'>
          <stop offset='0%' stopColor='var(--accent)' />
          <stop offset='60%' stopColor='#9b7bff' />
          <stop offset='100%' stopColor='var(--brass)' />
        </linearGradient>
      </defs>

      {yTicks.map((tick) => {
        const y = padding.top + (1 - tick) * plotHeight
        return (
          <g key={tick}>
            <line
              x1={padding.left}
              y1={y}
              x2={width - padding.right}
              y2={y}
              stroke='var(--line)'
              strokeDasharray='3 6'
              strokeWidth='0.7'
            />
            <text x={padding.left - 8} y={y + 3} textAnchor='end' fontSize='9' fill='var(--subtle)'>
              {formatter(max * tick)}
            </text>
          </g>
        )
      })}

      <path d={area} fill={`url(#area-${id})`} />
      <path
        d={`M ${line}`}
        fill='none'
        stroke={`url(#stroke-${id})`}
        strokeWidth='2'
        strokeLinecap='round'
        strokeLinejoin='round'
        vectorEffect='non-scaling-stroke'
      />

      {coords.map((point, index) => (
        <g key={`${point.label}-${index}`}>
          {index === coords.length - 1 ? (
            <circle cx={point.x} cy={point.y} r='7' fill='var(--accent)' opacity='0.12' />
          ) : null}
          <circle cx={point.x} cy={point.y} r='2.2' fill='var(--accent)' />
          <text
            x={point.x}
            y={height - 8}
            textAnchor='middle'
            fontSize='9'
            fill='var(--subtle)'
          >
            {point.label}
          </text>
        </g>
      ))}
    </svg>
  )
}
