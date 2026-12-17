import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  CircuitBoard,
  Fingerprint,
  Gauge,
  Layers,
  Network,
  Puzzle,
  ReceiptText,
  Route,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import Link from 'next/link'

import { AuroraBackground } from '@/components/aurora-background'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { localePath, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import type { PublicModel } from '@/lib/public-data'
import { cn } from '@/lib/utils'

import { OrbitCore, SignalChart } from './visuals'

export function ImpactRibbon(props: { locale: Locale }) {
  const messages = getMessages(props.locale)
  const text = messages['impact.ribbon'] ?? 'ROUTE — METER — OBSERVE — GOVERN —'
  const items = Array.from({ length: 6 }, () => text)

  return (
    <section aria-hidden className='on-dark relative overflow-hidden border-b border-line/50 bg-[#03050a] py-7'>
      <div className='marquee-item flex w-max animate-marquee items-center gap-10 whitespace-nowrap'>
        {items.map((item, index) => (
          <span
            key={index}
            className={cn(
              'font-display text-[clamp(1.8rem,4vw,3.4rem)] font-semibold uppercase tracking-[-0.04em]',
              index % 2 === 0 ? 'text-gradient' : 'text-outline'
            )}
          >
            {item}
          </span>
        ))}
      </div>
    </section>
  )
}

export function Manifesto(props: { locale: Locale }) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key

  return (
    <section className='relative overflow-hidden border-b border-line/50 py-24 md:py-32'>
      <div aria-hidden className='absolute inset-0 surface-grid opacity-40' />
      <div className='relative mx-auto max-w-[1600px] px-5 md:px-10'>
        <div className='flex items-center justify-between border-b border-line/60 pb-4 text-[9px] uppercase tracking-[0.22em] text-subtle'>
          <span>01 / THE POSITION</span>
          <span className='font-mono'>manifesto</span>
        </div>

        <div className='mt-12 grid gap-12 lg:grid-cols-[1.35fr_0.65fr] lg:gap-20'>
          <h2 className='text-[clamp(2.8rem,7.6vw,7.4rem)] font-semibold uppercase leading-[0.86] tracking-[-0.065em]'>
            <span className='block text-outline'>{t('impact.manifesto1')}</span>
            <span className='block text-gradient'>{t('impact.manifesto2')}</span>
          </h2>
          <div className='relative flex flex-col justify-end border-l border-line/70 pl-6 lg:pl-10'>
            <span className='absolute -left-px top-0 h-20 w-px bg-[linear-gradient(to_bottom,var(--accent),transparent)]' />
            <p className='text-[14px] leading-7 text-muted'>{t('impact.manifestoBody')}</p>
            <div className='mt-8 grid grid-cols-2 gap-4 border-t border-line/60 pt-5 text-[9px] uppercase tracking-[0.16em] text-subtle'>
              <span className='flex items-center gap-2'>
                <Fingerprint className='size-3 text-accent' />
                owned by you
              </span>
              <span className='flex items-center gap-2'>
                <CircuitBoard className='size-3 text-accent-strong' />
                no black box
              </span>
              <span className='flex items-center gap-2'>
                <ReceiptText className='size-3 text-brass' />
                auditable ledger
              </span>
              <span className='flex items-center gap-2'>
                <ShieldCheck className='size-3 text-success' />
                self-hosted
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

const capabilityIcons = [Network, Route, ReceiptText, ShieldCheck, Activity, Puzzle]
const capabilityTones = [
  'from-[rgb(83_230_255/0.16)] via-transparent to-transparent',
  'from-[rgb(155_123_255/0.18)] via-transparent to-transparent',
  'from-[rgb(255_106_213/0.15)] via-transparent to-transparent',
  'from-[rgb(62_230_168/0.14)] via-transparent to-transparent',
  'from-[rgb(110_168_255/0.16)] via-transparent to-transparent',
  'from-[rgb(255_200_87/0.13)] via-transparent to-transparent',
]

export function CapabilityRail(props: { locale: Locale }) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key
  const capabilities = [1, 2, 3, 4, 5, 6].map((index) => ({
    title: t(`home.feature${index}Title`),
    description: t(`home.feature${index}Desc`),
    icon: capabilityIcons[index - 1],
    tone: capabilityTones[index - 1],
  }))

  return (
    <section className='relative overflow-hidden border-b border-line/50 py-20 md:py-28'>
      <div className='mx-auto max-w-[1600px] px-5 md:px-10'>
        <div className='flex flex-col justify-between gap-6 md:flex-row md:items-end'>
          <div>
            <p className='flex items-center gap-2 text-[9px] uppercase tracking-[0.24em] text-accent'>
              <Sparkles className='size-3' />
              {t('impact.railKicker')}
            </p>
            <h2 className='mt-4 text-[clamp(2.2rem,5vw,4.4rem)] font-semibold uppercase leading-[0.9] tracking-[-0.055em] text-gradient'>
              {t('impact.railTitle')}
            </h2>
            <p className='mt-3 max-w-xl text-[13px] leading-6 text-muted'>{t('impact.railBody')}</p>
          </div>
          <div className='flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-subtle'>
            <span className='h-px w-10 bg-accent/50' />
            {t('impact.drag')}
          </div>
        </div>
      </div>

      <div className='mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-6 no-scrollbar md:px-10'>
        {capabilities.map((capability, index) => {
          const Icon = capability.icon
          return (
            <article
              key={capability.title}
              className={cn(
                'group relative flex h-[480px] min-w-[82vw] snap-center flex-col overflow-hidden rounded-xl border border-line/80 bg-surface/40 p-6 backdrop-blur-xl transition-all duration-500 hover:-translate-y-1.5 hover:border-accent/50 hover:shadow-[0_40px_100px_-50px_var(--accent)] sm:min-w-[420px] xl:min-w-[470px]',
                index % 2 === 0 ? 'rotate-[0.4deg]' : '-rotate-[0.4deg]',
                index % 2 === 1 && 'xl:mt-10'
              )}
            >
              <div className={cn('pointer-events-none absolute inset-0 bg-gradient-to-br opacity-100', capability.tone)} />
              <span
                aria-hidden
                className='pointer-events-none absolute -right-2 top-2 font-display text-[9rem] font-bold leading-none tracking-[-0.08em] text-outline opacity-[0.08]'
              >
                0{index + 1}
              </span>
              <div className='relative flex items-start justify-between'>
                <span className='font-mono text-[10px] text-subtle'>0{index + 1} / 06</span>
                <span className='grid size-10 place-items-center rounded-lg border border-accent/20 bg-accent/5 text-accent shadow-[0_0_28px_-14px_var(--accent)] transition-transform duration-500 group-hover:scale-110'>
                  <Icon className='size-5' />
                </span>
              </div>
              <div className='relative mt-auto'>
                <h3 className='max-w-[14ch] text-[1.7rem] font-medium leading-[1.05] tracking-[-0.035em] text-ink'>
                  {capability.title}
                </h3>
                <p className='mt-3 max-w-[36ch] text-[12px] leading-6 text-muted'>{capability.description}</p>
                <div className='mt-6 flex items-center gap-3 border-t border-line/60 pt-4'>
                  <span className='h-1 flex-1 overflow-hidden rounded-full bg-line'>
                    <span
                      className='block h-full rounded-full bg-[linear-gradient(90deg,var(--accent),var(--accent-strong))]'
                      style={{ width: `${42 + index * 9}%` }}
                    />
                  </span>
                  <span className='font-mono text-[8px] uppercase tracking-[0.16em] text-accent'>explore</span>
                </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

export function SignalSection(props: { locale: Locale }) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key

  return (
    <section className='on-dark relative overflow-hidden border-b border-line/50 bg-[#03050a] py-24 md:py-32'>
      <div aria-hidden className='absolute inset-0 surface-grid opacity-50' />
      <div aria-hidden className='absolute inset-x-0 bottom-0 h-[560px] opacity-100 mix-blend-screen'>
        <SignalChart />
      </div>
      <span
        aria-hidden
        className='pointer-events-none absolute right-[4vw] top-24 select-none font-display text-[clamp(8rem,22vw,20rem)] font-bold uppercase leading-none tracking-[-0.08em] text-outline opacity-[0.06]'
      >
        live
      </span>
      <div className='relative z-10 mx-auto max-w-[1600px] px-5 md:px-10'>
        <div className='flex items-center justify-between border-b border-line/60 pb-4 text-[9px] uppercase tracking-[0.22em] text-subtle'>
          <span className='flex items-center gap-2 text-accent'>
            <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_10px_var(--accent)]' />
            {t('impact.signalKicker')}
          </span>
          <span className='font-mono'>realtime / 1s resolution</span>
        </div>

        <h2 className='mt-10 max-w-[14ch] text-[clamp(2.6rem,6.6vw,6.4rem)] font-semibold uppercase leading-[0.86] tracking-[-0.065em]'>
          <span className='block text-outline'>{t('impact.signalTitle')}</span>
          <span className='block text-gradient'>{t('impact.signalTitle2')}</span>
        </h2>

        <div className='mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <SignalMetric label='requests / min' value='1,284' trend='+18.4%' />
          <SignalMetric label='p50 latency' value='312 ms' trend='−18%' />
          <SignalMetric label='error budget' value='99.98%' trend='healthy' />
          <SignalMetric label='cache hit' value='42.1%' trend='+6.2%' />
        </div>

        <p className='mt-10 max-w-xl text-[13px] leading-6 text-muted'>{t('impact.signalBody')}</p>
      </div>
    </section>
  )
}

function SignalMetric(props: { label: string; value: string; trend: string }) {
  return (
    <div className='rounded-lg border border-line/70 bg-surface/40 px-4 py-3 backdrop-blur-xl'>
      <div className='flex items-center justify-between'>
        <p className='text-[8px] uppercase tracking-[0.16em] text-subtle'>{props.label}</p>
        <span className='text-[8px] text-success'>{props.trend}</span>
      </div>
      <p className='mt-2 font-display text-[1.5rem] font-semibold leading-none text-ink'>{props.value}</p>
    </div>
  )
}

export function PricingTicker(props: { locale: Locale; models: PublicModel[] }) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key
  const first = props.models.slice(0, Math.ceil(props.models.length / 2))
  const second = props.models.slice(Math.ceil(props.models.length / 2))

  return (
    <section className='relative overflow-hidden border-b border-line/50 py-20 md:py-28'>
      <div className='mx-auto max-w-[1600px] px-5 md:px-10'>
        <div className='flex flex-col justify-between gap-6 md:flex-row md:items-end'>
          <div>
            <p className='flex items-center gap-2 text-[9px] uppercase tracking-[0.24em] text-accent'>
              <Gauge className='size-3' />
              {t('impact.tickerKicker')}
            </p>
            <h2 className='mt-4 text-[clamp(2.4rem,6vw,5.2rem)] font-semibold uppercase leading-[0.88] tracking-[-0.06em] text-gradient'>
              {t('impact.tickerTitle')}
            </h2>
            <p className='mt-3 max-w-xl text-[13px] leading-6 text-muted'>{t('impact.tickerBody')}</p>
          </div>
          <Button asChild variant='outline' size='sm'>
            <Link href={localePath(props.locale, '/pricing')}>
              {t('nav.pricing')}
              <ArrowUpRight className='size-3.5' />
            </Link>
          </Button>
        </div>
      </div>

      <div className='pause-on-hover mt-10 space-y-4 border-y border-line/50 py-6'>
        <TickerRow models={first} />
        <TickerRow models={second} reverse />
      </div>
    </section>
  )
}

function TickerRow(props: { models: PublicModel[]; reverse?: boolean }) {
  const items = [...props.models, ...props.models, ...props.models, ...props.models]
  return (
    <div className='mask-fade-r overflow-hidden'>
      <div
        className={cn(
          'marquee-item flex w-max animate-marquee items-center gap-8',
          props.reverse && 'marquee-reverse [animation-duration:52s]'
        )}
      >
        {items.map((model, index) => (
          <div key={`${model.id}-${index}`} className='flex shrink-0 items-center gap-4 border-r border-line/50 py-1 pr-8'>
            <span className='text-[10px] uppercase tracking-[0.16em] text-subtle'>{model.provider}</span>
            <span className='text-[19px] font-medium tracking-[-0.02em] text-ink'>{model.name}</span>
            <span className='font-mono text-[17px] text-accent'>${model.input.toFixed(2)}</span>
            <span className='font-mono text-[9px] text-subtle'>in / 1M</span>
            <span className='font-mono text-[17px] text-muted'>${model.output.toFixed(2)}</span>
            <span className='font-mono text-[9px] text-subtle'>out / 1M</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export function ImpactFaq(props: { locale: Locale }) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key
  const faqs = [1, 2, 3, 4].map((index) => ({
    q: t(`home.faq${index}Q`),
    a: t(`home.faq${index}A`),
  }))

  return (
    <section className='relative overflow-hidden border-b border-line/50 py-20 md:py-28'>
      <div className='mx-auto grid max-w-[1600px] gap-12 px-5 md:px-10 lg:grid-cols-[0.8fr_1.2fr]'>
        <div className='relative'>
          <span aria-hidden className='block font-display text-[clamp(6rem,15vw,12rem)] font-bold uppercase leading-[0.75] tracking-[-0.08em] text-outline opacity-40'>
            Q&A
          </span>
          <p className='mt-6 flex items-center gap-2 text-[9px] uppercase tracking-[0.24em] text-accent'>
            <span className='h-px w-6 bg-accent' />
            {t('impact.faqKicker')}
          </p>
          <h2 className='mt-3 text-[clamp(2rem,4vw,3.4rem)] font-semibold uppercase leading-[0.92] tracking-[-0.05em] text-gradient'>
            {t('impact.faqTitle')}
          </h2>
        </div>

        <div className='divide-y divide-line/70 border-y border-line/70'>
          {faqs.map((faq, index) => (
            <details key={faq.q} className='group py-1'>
              <summary className='flex cursor-pointer list-none items-start gap-4 py-5 text-[15px] font-medium leading-6 text-ink marker:hidden md:text-[17px]'>
                <span className='mt-1 font-mono text-[9px] text-accent'>0{index + 1}</span>
                <span className='flex-1'>{faq.q}</span>
                <span className='mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-accent/25 bg-accent/5 text-accent shadow-[0_0_16px_-8px_var(--accent)] transition-transform group-open:rotate-45'>
                  +
                </span>
              </summary>
              <p className='max-w-[60ch] pb-6 pl-9 pr-10 text-[13px] leading-7 text-muted'>{faq.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Portal(props: { locale: Locale }) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key

  return (
    <section className='on-dark relative flex min-h-[88vh] items-center justify-center overflow-hidden bg-[#03050a]'>
      <AuroraBackground beams />
      <div aria-hidden className='surface-grid radial-fade absolute inset-0 opacity-60' />
      <OrbitCore className='left-1/2 top-1/2 size-[680px] -translate-x-1/2 -translate-y-1/2 opacity-80' />
      <div className='relative z-10 mx-auto max-w-4xl px-5 text-center'>
        <p className='flex items-center justify-center gap-2 text-[9px] uppercase tracking-[0.28em] text-accent'>
          <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_10px_var(--accent)]' />
          {t('impact.portalKicker')}
        </p>
        <h2 className='mt-6 text-[clamp(3rem,9vw,8rem)] font-semibold uppercase leading-[0.82] tracking-[-0.07em] text-gradient'>
          {t('impact.portalTitle')}
        </h2>
        <p className='mx-auto mt-6 max-w-lg text-[13px] leading-7 text-muted'>{t('impact.portalBody')}</p>
        <div className='mt-9 flex flex-wrap items-center justify-center gap-3'>
          <Button asChild size='lg' className='h-12 px-8'>
            <Link href={localePath(props.locale, '/console')}>
              {t('impact.enter')}
              <ArrowRight className='size-4' />
            </Link>
          </Button>
          <Button asChild variant='outline' size='lg' className='h-12 px-6'>
            <Link href={localePath(props.locale, '/pricing')}>{t('nav.pricing')}</Link>
          </Button>
        </div>
        <div className='mt-8 flex flex-wrap items-center justify-center gap-4 text-[9px] uppercase tracking-[0.16em] text-subtle'>
          <span className='inline-flex items-center gap-1.5'>
            <Badge variant='success' className='h-4 px-1.5 text-[8px]'>live</Badge>
            gateway operational
          </span>
          <span className='inline-flex items-center gap-1.5'>
            <Layers className='size-3 text-accent' />
            self-hosted
          </span>
          <span className='inline-flex items-center gap-1.5'>
            <Activity className='size-3 text-accent-strong' />
            99.98% uptime
          </span>
        </div>
      </div>
    </section>
  )
}
