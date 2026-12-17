import { ArrowRight, BookOpen, CornerDownRight, Play, Radio, Zap } from 'lucide-react'
import Link from 'next/link'

import { AuroraBackground } from '@/components/aurora-background'
import { StatusDot } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { localePath, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import type { PublicModel, PublicStatus } from '@/lib/public-data'
import { cn } from '@/lib/utils'

import { HeroSpotlight } from './hero-spotlight'
import { OrbitCore, ProviderTicker, WireSphere } from './visuals'

export function ImpactHero(props: {
  locale: Locale
  models: PublicModel[]
  status: PublicStatus
  totalRequests: number
}) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key
  const providers = Array.from(new Set(props.models.map((model) => model.provider)))

  return (
    <section className='on-dark noise relative isolate flex min-h-[100svh] flex-col overflow-hidden border-b border-line/50 bg-[#03050a]'>
      <AuroraBackground beams />
      <HeroSpotlight />
      <WireSphere className='-right-40 -top-40 h-[780px] w-[780px] opacity-60 lg:right-[-10%] lg:top-[-18%]' />
      <div
        aria-hidden
        className='pointer-events-none absolute inset-x-0 top-0 z-[2] h-px bg-[linear-gradient(90deg,transparent,var(--accent),var(--accent-strong),transparent)] opacity-70'
      />

      <div className='relative z-10 mx-auto grid w-full max-w-none flex-1 items-center gap-14 px-5 pb-10 pt-16 md:px-[5vw] lg:grid-cols-[1.08fr_0.92fr] lg:gap-8 lg:pt-20'>
        <div className='relative'>
          <div className='flex flex-wrap items-center gap-3'>
            <span className='inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/5 px-3 py-1.5 text-[10px] uppercase tracking-[0.22em] text-accent backdrop-blur'>
              <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_10px_var(--accent)]' />
              {t('impact.kicker')}
            </span>
            <span className='hidden font-mono text-[10px] tracking-[0.14em] text-subtle sm:inline'>
              {t('impact.coordinates')}
            </span>
            <span className='hidden font-mono text-[10px] tracking-[0.14em] text-subtle md:inline'>
              {Math.round(Math.max(props.totalRequests, 742000) / 1000)}K requests routed
            </span>
          </div>

          <h1 className='mt-8 text-[clamp(3.2rem,8.6vw,11rem)] font-semibold uppercase leading-[0.82] tracking-[-0.075em]'>
            <span className='block text-ink'>{t('impact.line1')}</span>
            <span className='mt-1 block text-gradient'>{t('impact.line2')}</span>
          </h1>

          <p className='mt-8 max-w-[52ch] text-pretty text-[14px] leading-7 text-muted md:text-[15px]'>
            {t('impact.sub')}
          </p>

          <div className='mt-9 flex flex-wrap items-center gap-3'>
            <Button asChild size='lg' className='group h-12 px-7'>
              <Link href={localePath(props.locale, '/console')}>
                {t('home.ctaPrimary')}
                <ArrowRight className='size-4 transition-transform group-hover:translate-x-1' />
              </Link>
            </Button>
            <Button asChild variant='outline' size='lg' className='h-12 px-6'>
              <Link href={localePath(props.locale, '/docs')}>
                <BookOpen className='size-4' />
                {t('home.ctaSecondary')}
              </Link>
            </Button>
          </div>

          <div className='mt-10 grid max-w-lg grid-cols-3 divide-x divide-line border-y border-line/70 py-4'>
            <HeroStat value={`${Math.max(props.models.length, 240)}+`} label={t('home.statModels')} />
            <HeroStat value={`${Math.max(providers.length, 12)}+`} label={t('home.statProviders')} />
            <HeroStat value='99.98%' label={t('home.statUptime')} />
          </div>
        </div>

        <CommandDeck locale={props.locale} models={props.models} />
      </div>

      <div className='relative z-10 border-y border-line/50 bg-surface/20 backdrop-blur'>
        <div className='mx-auto flex max-w-none items-center gap-6 px-5 md:px-[5vw]'>
          <span className='hidden shrink-0 text-[9px] uppercase tracking-[0.2em] text-subtle md:inline'>
            {t('home.trustedBy')}
          </span>
          <ProviderTicker providers={providers} />
          <span className='hidden shrink-0 items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-accent lg:flex'>
            <Radio className='size-3' />
            live
          </span>
        </div>
      </div>

      <div className='pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 flex-col items-center gap-2 text-[8px] uppercase tracking-[0.28em] text-subtle lg:flex'>
        {t('impact.scroll')}
        <span className='h-8 w-px bg-[linear-gradient(to_bottom,var(--accent),transparent)]' />
      </div>
    </section>
  )
}

function HeroStat(props: { value: string; label: string }) {
  return (
    <div className='px-4 first:pl-0'>
      <p className='font-display text-[clamp(1.3rem,2.2vw,1.9rem)] font-semibold leading-none text-gradient'>{props.value}</p>
      <p className='mt-1.5 text-[9px] uppercase tracking-[0.14em] text-subtle'>{props.label}</p>
    </div>
  )
}

const routeRows = [
  { model: 'claude-opus-4.6', provider: 'anthropic', latency: '312 ms', cost: '$0.0042', status: 'ok' },
  { model: 'gpt-5.2', provider: 'openai', latency: '428 ms', cost: '$0.0118', status: 'ok' },
  { model: 'deepseek-v4', provider: 'deepseek', latency: '184 ms', cost: '$0.0006', status: 'cache' },
  { model: 'gemini-3.1-pro', provider: 'google', latency: '276 ms', cost: '$0.0091', status: 'ok' },
]

function CommandDeck(props: { locale: Locale; models: PublicModel[] }) {
  return (
    <div className='relative mx-auto w-full max-w-[680px] lg:ml-auto'>
      <div aria-hidden className='absolute -inset-10 rounded-[36px] bg-[radial-gradient(circle_at_60%_30%,color-mix(in_oklab,var(--accent)_18%,transparent),transparent_62%)] blur-2xl' />
      <OrbitCore className='-right-40 top-1/2 size-[600px] -translate-y-1/2 opacity-30' />

      <div className='relative origin-center rotate-[-1.5deg] transition-transform duration-700 hover:rotate-0'>
        <div className='on-dark glow-card scanline overflow-hidden rounded-2xl shadow-[0_60px_160px_-60px_rgb(0_0_0/0.95)]'>
          <div className='flex items-center justify-between border-b border-line/70 bg-surface/70 px-4 py-3 backdrop-blur'>
            <div className='flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-accent'>
              <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_8px_var(--accent)]' />
              neural router
            </div>
            <div className='flex items-center gap-1.5'>
              <span className='size-1.5 rounded-full bg-danger/70' />
              <span className='size-1.5 rounded-full bg-warning/70' />
              <span className='size-1.5 rounded-full bg-success/70' />
              <span className='ml-2 font-mono text-[8px] text-subtle'>0x7F / LIVE</span>
            </div>
          </div>

          <div className='relative h-[180px] overflow-hidden border-b border-line/70 bg-[#03060d]'>
            <div className='absolute inset-0 surface-grid-sm opacity-40' />
            <div className='absolute inset-x-0 top-1/2 h-px bg-[linear-gradient(90deg,transparent,var(--accent),var(--accent-strong),transparent)] opacity-60' />
            <svg viewBox='0 0 540 150' className='absolute inset-0 h-full w-full' preserveAspectRatio='none'>
              <defs>
                <linearGradient id='deck-line' x1='0' y1='0' x2='1' y2='0'>
                  <stop offset='0%' stopColor='#53e6ff' />
                  <stop offset='55%' stopColor='#9b7bff' />
                  <stop offset='100%' stopColor='#ff6ad5' />
                </linearGradient>
                <linearGradient id='deck-fill' x1='0' y1='0' x2='0' y2='1'>
                  <stop offset='0%' stopColor='#53e6ff' stopOpacity='0.24' />
                  <stop offset='100%' stopColor='#9b7bff' stopOpacity='0' />
                </linearGradient>
              </defs>
              <path
                d='M0 112 C 40 112 55 86 95 88 S 150 120 190 96 S 250 46 295 60 S 350 104 390 84 S 450 30 540 44 L540 150 L0 150 Z'
                fill='url(#deck-fill)'
              />
              <path
                d='M0 112 C 40 112 55 86 95 88 S 150 120 190 96 S 250 46 295 60 S 350 104 390 84 S 450 30 540 44'
                fill='none'
                stroke='url(#deck-line)'
                strokeWidth='1.6'
                strokeLinecap='round'
              />
              {[95, 295, 390, 470].map((x, index) => (
                <circle key={x} cx={x} cy={[88, 60, 84, 36][index]} r='2.5' fill='#53e6ff' />
              ))}
            </svg>
            <div className='absolute left-4 top-3 flex items-center gap-2 text-[8px] uppercase tracking-[0.18em] text-subtle'>
              <Zap className='size-2.5 text-accent' />
              throughput
            </div>
            <div className='absolute bottom-3 left-4 font-mono text-[22px] font-medium text-ink'>
              1,284<span className='ml-1 text-[9px] uppercase tracking-[0.14em] text-subtle'>req/min</span>
            </div>
            <div className='absolute bottom-3 right-4 text-right text-[9px] text-success'>+18.4%</div>
          </div>

          <div className='divide-y divide-line/60'>
            {routeRows.map((row) => (
              <div key={row.model} className='flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-accent/[0.04]'>
                <span className='size-1.5 rounded-full bg-success shadow-[0_0_8px_var(--success)]' />
                <span className='min-w-0 flex-1 truncate font-mono text-[11px] text-ink'>{row.model}</span>
                <span className='hidden text-[9px] uppercase tracking-[0.12em] text-subtle sm:inline'>{row.provider}</span>
                <span className='w-14 text-right font-mono text-[10px] text-muted'>{row.latency}</span>
                <span className='w-14 text-right font-mono text-[10px] text-accent'>{row.cost}</span>
                <span className={cn('w-8 text-right text-[9px] uppercase', row.status === 'cache' ? 'text-brass' : 'text-success')}>
                  {row.status}
                </span>
              </div>
            ))}
          </div>

          <div className='flex items-center justify-between border-t border-line/70 bg-surface/70 px-4 py-3 backdrop-blur'>
            <div className='flex items-center gap-4 text-[8px] uppercase tracking-[0.14em] text-subtle'>
              <span className='inline-flex items-center gap-1.5'>
                <StatusDot tone='success' />
                failover ready
              </span>
              <span className='hidden sm:inline'>cache 42%</span>
            </div>
            <Button asChild variant='ghost' size='sm' className='h-7 px-2 text-[9px]'>
              <Link href={localePath(props.locale, '/console/playground')}>
                <Play className='size-3' />
                test
              </Link>
            </Button>
          </div>
        </div>

        <div className='absolute -left-6 top-1/3 hidden items-center gap-2 rounded-md border border-accent-strong/25 bg-surface/80 px-3 py-2 text-[9px] text-muted shadow-[0_0_28px_-12px_var(--accent-strong)] backdrop-blur sm:flex'>
          <CornerDownRight className='size-3 text-accent-strong' />
          failover 1.2s
        </div>
        <div className='absolute -right-4 bottom-16 hidden items-center gap-2 rounded-md border border-brass/30 bg-surface/80 px-3 py-2 text-[9px] text-muted shadow-[0_0_28px_-12px_var(--brass)] backdrop-blur sm:flex'>
          <span className='size-1.5 animate-pulse rounded-full bg-brass' />
          cache hit
        </div>
      </div>
    </div>
  )
}
