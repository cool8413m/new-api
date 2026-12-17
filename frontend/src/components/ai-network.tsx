import { cn } from '@/lib/utils'

const nodes = [
  { x: 34, y: 66, r: 3 },
  { x: 92, y: 30, r: 2.4 },
  { x: 150, y: 92, r: 3.6 },
  { x: 208, y: 40, r: 2.6 },
  { x: 268, y: 108, r: 4 },
  { x: 322, y: 52, r: 2.4 },
  { x: 360, y: 140, r: 3 },
  { x: 120, y: 172, r: 2.8 },
  { x: 230, y: 190, r: 3.4 },
  { x: 300, y: 224, r: 2.4 },
  { x: 78, y: 250, r: 3.2 },
  { x: 190, y: 286, r: 2.6 },
  { x: 340, y: 306, r: 2.2 },
]

const edges = [
  [0, 1],
  [0, 2],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 6],
  [2, 7],
  [7, 8],
  [8, 4],
  [8, 9],
  [7, 10],
  [10, 11],
  [8, 11],
  [9, 12],
  [11, 12],
]

export function AiNetwork(props: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox='0 0 400 340'
      className={cn('pointer-events-none absolute', props.className)}
      fill='none'
    >
      <defs>
        <linearGradient id='network-stroke' x1='0' y1='0' x2='1' y2='1'>
          <stop offset='0%' stopColor='#53e6ff' stopOpacity='0.85' />
          <stop offset='55%' stopColor='#9b7bff' stopOpacity='0.6' />
          <stop offset='100%' stopColor='#ff6ad5' stopOpacity='0.35' />
        </linearGradient>
        <radialGradient id='network-glow' cx='50%' cy='50%' r='50%'>
          <stop offset='0%' stopColor='#53e6ff' stopOpacity='0.5' />
          <stop offset='100%' stopColor='#53e6ff' stopOpacity='0' />
        </radialGradient>
      </defs>
      <circle cx='200' cy='170' r='160' fill='url(#network-glow)' opacity='0.25' />
      {edges.map(([from, to], index) => {
        const a = nodes[from]
        const b = nodes[to]
        return (
          <line
            key={`${from}-${to}`}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke='url(#network-stroke)'
            strokeWidth='0.6'
            strokeDasharray='3 7'
            className='network-line'
            style={{ animationDelay: `${index * -0.45}s` }}
          />
        )
      })}
      {nodes.map((node, index) => (
        <g key={`${node.x}-${node.y}`}>
          <circle
            cx={node.x}
            cy={node.y}
            r={node.r * 3}
            fill='#53e6ff'
            opacity='0.06'
            className='animate-pulse-soft'
            style={{ animationDelay: `${index * -0.3}s` }}
          />
          <circle
            cx={node.x}
            cy={node.y}
            r={node.r}
            fill={index % 3 === 0 ? '#53e6ff' : index % 3 === 1 ? '#9b7bff' : '#ff6ad5'}
            opacity='0.85'
          />
        </g>
      ))}
    </svg>
  )
}
