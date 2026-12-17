'use client'

import { cn } from '@/lib/utils'

export type MultiSeries = {
  name: string
  color: string
  values: number[]
}

export function MultiSeriesChart(props: {
  labels: string[]
  series: MultiSeries[]
  mode: 'bar' | 'area'
  valueFormatter?: (value: number) => string
  className?: string
}) {
  const width = 720
  const height = 240
  const padding = { top: 14, right: 12, bottom: 24, left: 48 }
  const plotWidth = width - padding.left - padding.right
  const plotHeight = height - padding.top - padding.bottom
  const count = Math.max(1, props.labels.length)
  const bandWidth = plotWidth / count
  const totals = props.labels.map((_, index) =>
    props.series.reduce((sum, series) => sum + (series.values[index] ?? 0), 0)
  )
  const max = Math.max(...totals, 1) * 1.08
  const scaleY = (value: number) => padding.top + (1 - value / max) * plotHeight
  const baseline = padding.top + plotHeight
  const formatter = props.valueFormatter ?? ((value: number) => String(Math.round(value)))
  const barWidth = Math.min(26, bandWidth * 0.6)
  const xAt = (index: number) => padding.left + bandWidth * index + bandWidth / 2

  return (
    <div className={cn('w-full', props.className)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio='none'
        className='h-[240px] w-full'
        role='img'
        aria-label='Series chart'
      >
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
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
              <text
                x={padding.left - 8}
                y={y + 3}
                textAnchor='end'
                fontSize='9'
                fill='var(--subtle)'
              >
                {formatter(max * tick)}
              </text>
            </g>
          )
        })}

        {props.mode === 'area'
          ? props.series.map((series) => {
              const points = props.labels.map(
                (_, index) => `${xAt(index).toFixed(1)},${scaleY(series.values[index] ?? 0).toFixed(1)}`
              )
              const line = points.join(' L ')
              return (
                <g key={series.name}>
                  <path
                    d={`M ${xAt(0)},${baseline} L ${line} L ${xAt(props.labels.length - 1)},${baseline} Z`}
                    fill={series.color}
                    fillOpacity='0.1'
                  />
                  <path
                    d={`M ${line}`}
                    fill='none'
                    stroke={series.color}
                    strokeWidth='1.6'
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    vectorEffect='non-scaling-stroke'
                  />
                </g>
              )
            })
          : props.labels.map((label, index) => {
              let cumulative = 0
              return (
                <g key={`${label}-${index}`}>
                  {props.series.map((series) => {
                    const value = series.values[index] ?? 0
                    if (value <= 0) return null
                    const y = scaleY(cumulative + value)
                    const barHeight = scaleY(cumulative) - y
                    cumulative += value
                    return (
                      <rect
                        key={series.name}
                        x={xAt(index) - barWidth / 2}
                        y={y}
                        width={barWidth}
                        height={Math.max(0.5, barHeight)}
                        rx='1.5'
                        fill={series.color}
                        fillOpacity='0.9'
                      >
                        <title>{`${label} · ${series.name}: ${formatter(value)}`}</title>
                      </rect>
                    )
                  })}
                </g>
              )
            })}

        {props.labels.map((label, index) =>
          label ? (
            <text
              key={`${label}-axis`}
              x={xAt(index)}
              y={height - 8}
              textAnchor='middle'
              fontSize='9'
              fill='var(--subtle)'
            >
              {label}
            </text>
          ) : null
        )}
      </svg>

      <div className='mt-3 flex flex-wrap gap-x-4 gap-y-1.5'>
        {props.series.map((series) => (
          <span key={series.name} className='inline-flex items-center gap-1.5 text-[10px] text-muted'>
            <span className='size-2 rounded-[2px]' style={{ background: series.color }} />
            <span className='truncate'>{series.name}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
