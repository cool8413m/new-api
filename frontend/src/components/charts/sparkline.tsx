import { cn } from '@/lib/utils'

export function Sparkline(props: {
  values: number[]
  className?: string
  stroke?: string
  fill?: string
  height?: number
}) {
  const values = props.values.length > 1 ? props.values : [0, 1]
  const width = 160
  const height = props.height ?? 40
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * width
    const y = height - ((value - min) / range) * (height - 4) - 2
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const path = `M ${points.join(' L ')}`
  const area = `${path} L ${width},${height} L 0,${height} Z`

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio='none'
      className={cn('h-10 w-full', props.className)}
      aria-hidden
    >
      <path d={area} fill={props.fill ?? 'color-mix(in oklab, var(--accent) 12%, transparent)'} />
      <path
        d={path}
        fill='none'
        stroke={props.stroke ?? 'var(--accent)'}
        strokeWidth='1.5'
        strokeLinecap='round'
        strokeLinejoin='round'
        vectorEffect='non-scaling-stroke'
      />
    </svg>
  )
}

export function MiniBars(props: { values: number[]; className?: string }) {
  const max = Math.max(...props.values, 1)
  return (
    <div className={cn('flex h-10 items-end gap-1', props.className)} aria-hidden>
      {props.values.map((value, index) => (
        <span
          key={index}
          className='flex-1 rounded-[2px] bg-accent/25 transition-colors hover:bg-accent/50'
          style={{ height: `${Math.max(8, (value / max) * 100)}%` }}
        />
      ))}
    </div>
  )
}
