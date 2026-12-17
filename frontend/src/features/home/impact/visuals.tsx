import { cn } from '@/lib/utils'

export function WireSphere(props: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox='0 0 700 700'
      className={cn('pointer-events-none absolute', props.className)}
      fill='none'
    >
      <defs>
        <linearGradient id='sphere-line' x1='0' y1='0' x2='1' y2='1'>
          <stop offset='0%' stopColor='#53e6ff' stopOpacity='0.7' />
          <stop offset='55%' stopColor='#9b7bff' stopOpacity='0.35' />
          <stop offset='100%' stopColor='#ff6ad5' stopOpacity='0.2' />
        </linearGradient>
        <radialGradient id='sphere-core' cx='50%' cy='50%' r='50%'>
          <stop offset='0%' stopColor='#53e6ff' stopOpacity='0.16' />
          <stop offset='70%' stopColor='#9b7bff' stopOpacity='0.04' />
          <stop offset='100%' stopColor='transparent' />
        </radialGradient>
      </defs>
      <circle cx='350' cy='350' r='300' fill='url(#sphere-core)' />
      <g className='origin-center animate-spin-slow'>
        <ellipse cx='350' cy='350' rx='300' ry='118' stroke='url(#sphere-line)' strokeWidth='0.8' />
        <ellipse cx='350' cy='350' rx='300' ry='118' stroke='url(#sphere-line)' strokeWidth='0.7' transform='rotate(60 350 350)' />
        <ellipse cx='350' cy='350' rx='300' ry='118' stroke='url(#sphere-line)' strokeWidth='0.7' transform='rotate(120 350 350)' />
        <ellipse cx='350' cy='350' rx='300' ry='118' stroke='url(#sphere-line)' strokeWidth='0.5' transform='rotate(30 350 350)' strokeDasharray='2 8' />
        <ellipse cx='350' cy='350' rx='300' ry='118' stroke='url(#sphere-line)' strokeWidth='0.5' transform='rotate(90 350 350)' strokeDasharray='2 8' />
        <ellipse cx='350' cy='350' rx='300' ry='118' stroke='url(#sphere-line)' strokeWidth='0.5' transform='rotate(150 350 350)' strokeDasharray='2 8' />
        <circle cx='350' cy='50' r='3' fill='#53e6ff' />
        <circle cx='580' cy='470' r='2.5' fill='#9b7bff' />
        <circle cx='110' cy='230' r='2' fill='#ff6ad5' />
      </g>
      <g className='origin-center animate-spin-slow [animation-direction:reverse] [animation-duration:34s]'>
        <circle cx='350' cy='350' r='210' stroke='url(#sphere-line)' strokeWidth='0.45' strokeDasharray='1 10' />
        <circle cx='350' cy='350' r='140' stroke='url(#sphere-line)' strokeWidth='0.4' strokeDasharray='1 7' />
      </g>
    </svg>
  )
}

export function SignalChart(props: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox='0 0 1200 360'
      preserveAspectRatio='none'
      className={cn('h-full w-full', props.className)}
    >
      <defs>
        <linearGradient id='signal-fill' x1='0' y1='0' x2='0' y2='1'>
          <stop offset='0%' stopColor='#53e6ff' stopOpacity='0.28' />
          <stop offset='55%' stopColor='#9b7bff' stopOpacity='0.1' />
          <stop offset='100%' stopColor='#9b7bff' stopOpacity='0' />
        </linearGradient>
        <linearGradient id='signal-line' x1='0' y1='0' x2='1' y2='0'>
          <stop offset='0%' stopColor='#53e6ff' />
          <stop offset='60%' stopColor='#9b7bff' />
          <stop offset='100%' stopColor='#ff6ad5' />
        </linearGradient>
      </defs>
      {Array.from({ length: 7 }, (_, index) => (
        <line
          key={index}
          x1='0'
          y1={index * 60}
          x2='1200'
          y2={index * 60}
          stroke='rgb(120 160 255 / 0.08)'
          strokeDasharray='3 8'
        />
      ))}
      <path
        d='M0 300 C 60 300 80 260 140 260 S 240 300 300 270 S 390 190 450 210 S 540 260 600 230 S 690 130 750 160 S 840 230 900 190 S 990 90 1050 120 S 1140 180 1200 150 L1200 360 L0 360 Z'
        fill='url(#signal-fill)'
      />
      <path
        d='M0 300 C 60 300 80 260 140 260 S 240 300 300 270 S 390 190 450 210 S 540 260 600 230 S 690 130 750 160 S 840 230 900 190 S 990 90 1050 120 S 1140 180 1200 150'
        fill='none'
        stroke='url(#signal-line)'
        strokeWidth='2'
        strokeLinecap='round'
      />
      {[
        [140, 260],
        [450, 210],
        [750, 160],
        [1050, 120],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r='9' fill='#53e6ff' opacity='0.1' className='animate-pulse-soft' />
          <circle cx={x} cy={y} r='3' fill='#53e6ff' />
        </g>
      ))}
    </svg>
  )
}

export function OrbitCore(props: { className?: string }) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute', props.className)}>
      <div className='absolute inset-0 rounded-full bg-[radial-gradient(circle,rgb(83_230_255/0.28),rgb(155_123_255/0.16)_38%,transparent_68%)] blur-2xl' />
      <div className='portal-ring absolute inset-0 animate-spin-slow rounded-full opacity-70 blur-[1px]' />
      <div className='absolute inset-[6%] rounded-full border border-accent/20' />
      <div className='absolute inset-[18%] rounded-full border border-accent-strong/20' />
      <div className='absolute inset-[30%] rounded-full bg-[radial-gradient(circle,rgb(5_6_11/0.9)_20%,rgb(83_230_255/0.16)_60%,transparent_72%)] backdrop-blur-xl' />
      <div className='absolute inset-[38%] rounded-full bg-[radial-gradient(circle,var(--accent)_0%,var(--accent-strong)_55%,transparent_75%)] opacity-80 blur-md' />
    </div>
  )
}

export function ProviderTicker(props: { providers: string[] }) {
  const items = [...props.providers, ...props.providers]
  return (
    <div className='mask-fade-r relative overflow-hidden py-3'>
      <div className='marquee-item flex w-max animate-marquee items-center gap-10'>
        {items.map((provider, index) => (
          <span key={`${provider}-${index}`} className='flex items-center gap-3 text-[11px] uppercase tracking-[0.2em] text-muted'>
            <span className='size-1 rounded-full bg-accent/70' />
            {provider}
          </span>
        ))}
      </div>
    </div>
  )
}
