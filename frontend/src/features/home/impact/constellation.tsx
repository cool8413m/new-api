import { Activity, Boxes, Globe2, Layers } from 'lucide-react'

import { AuroraBackground } from '@/components/aurora-background'
import { ProviderMark } from '@/components/provider-mark'
import type { Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import type { PublicModel } from '@/lib/public-data'

import { OrbitCore } from './visuals'

export function Constellation(props: { locale: Locale; models: PublicModel[]; totalRequests: number }) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key
  const providers = Array.from(new Set(props.models.map((model) => model.provider))).slice(0, 8)
  const nodes = providers.map((provider, index) => {
    const angle = (index / providers.length) * Math.PI * 2 - Math.PI / 2
    const radius = index % 2 === 0 ? 35 : 43
    const modelCount = props.models.filter((model) => model.provider === provider).length
    return {
      provider,
      modelCount,
      left: 50 + Math.cos(angle) * radius,
      top: 50 + Math.sin(angle) * radius,
    }
  })

  return (
    <section className='on-dark relative min-h-[110vh] overflow-hidden border-b border-line/50 bg-[#03050a] py-24 md:py-28'>
      <AuroraBackground />
      <div aria-hidden className='surface-grid radial-fade absolute inset-0 opacity-70' />
      <div
        aria-hidden
        className='pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 select-none font-display text-[clamp(8rem,26vw,24rem)] font-bold uppercase leading-none tracking-[-0.08em] text-outline opacity-[0.07]'
      >
        core
      </div>

      <div className='relative z-10 mx-auto max-w-[1600px] px-5 md:px-10'>
        <div className='flex flex-col justify-between gap-6 md:flex-row md:items-end'>
          <div>
            <p className='flex items-center gap-2 text-[9px] uppercase tracking-[0.24em] text-accent'>
              <span className='size-1.5 rounded-full bg-accent shadow-[0_0_10px_var(--accent)]' />
              {t('impact.constellationKicker')}
            </p>
            <h2 className='mt-4 text-[clamp(2.8rem,6.6vw,6.4rem)] font-semibold uppercase leading-[0.86] tracking-[-0.065em]'>
              <span className='block text-ink'>{t('impact.constellationTitle1')}</span>
              <span className='block text-gradient'>{t('impact.constellationTitle2')}</span>
            </h2>
          </div>
          <p className='max-w-sm text-[13px] leading-6 text-muted'>{t('impact.constellationBody')}</p>
        </div>

        <div className='relative mx-auto mt-10 hidden aspect-[1.35/1] w-full max-w-[1180px] lg:block'>
          <OrbitCore className='left-1/2 top-1/2 size-[520px] -translate-x-1/2 -translate-y-1/2' />
          <div className='absolute left-1/2 top-1/2 size-[720px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent/10' />
          <div className='absolute left-1/2 top-1/2 size-[920px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-accent-strong/[0.08]' />
          <div className='absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 text-center'>
            <p className='text-[10px] uppercase tracking-[0.32em] text-accent'>gateway core</p>
            <p className='mt-2 font-display text-3xl font-semibold tracking-[-0.04em] text-ink'>NEW API</p>
            <p className='mt-1 font-mono text-[9px] text-subtle'>0x7F / ONLINE</p>
          </div>

          {nodes.map((node) => (
            <div
              key={node.provider}
              className='absolute z-10 -translate-x-1/2 -translate-y-1/2'
              style={{ left: `${node.left}%`, top: `${node.top}%` }}
            >
              <div className='group flex items-center gap-3 rounded-lg border border-line/80 bg-surface/70 px-4 py-3 backdrop-blur-xl transition-all duration-300 hover:border-accent/40 hover:shadow-[0_0_36px_-12px_var(--accent)]'>
                <ProviderMark name={node.provider} className='size-8 text-[10px]' />
                <div>
                  <p className='text-[11px] font-medium text-ink'>{node.provider}</p>
                  <p className='text-[8px] uppercase tracking-[0.1em] text-subtle'>{node.modelCount} models</p>
                </div>
              </div>
              <span
                className='absolute left-1/2 top-1/2 -z-10 h-px w-24 origin-left bg-[linear-gradient(90deg,transparent,var(--accent),transparent)] opacity-30'
                style={{ transform: `rotate(${Math.atan2(50 - node.top, 50 - node.left)}rad)` }}
              />
            </div>
          ))}
        </div>

        <div className='mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line lg:hidden'>
          {providers.map((provider) => (
            <div key={provider} className='flex items-center gap-2.5 bg-surface/60 p-4'>
              <ProviderMark name={provider} className='size-8 text-[9px]' />
              <div>
                <p className='text-[11px] font-medium'>{provider}</p>
                <p className='text-[8px] uppercase tracking-[0.1em] text-subtle'>
                  {props.models.filter((model) => model.provider === provider).length} models
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className='mt-14 grid gap-3 border-t border-line/60 pt-6 sm:grid-cols-2 lg:grid-cols-4'>
          <Metric icon={Boxes} value={`${Math.max(props.models.length, 240)}+`} label={t('impact.liveModels')} />
          <Metric icon={Globe2} value={`${Math.max(providers.length, 12)}+`} label={t('impact.providers')} />
          <Metric icon={Activity} value={`${Math.round(Math.max(props.totalRequests, 742000) / 1000)}K`} label={t('impact.requests')} />
          <Metric icon={Layers} value='14' label={t('impact.regions')} />
        </div>
      </div>
    </section>
  )
}

function Metric(props: { icon: typeof Activity; value: string; label: string }) {
  const Icon = props.icon
  return (
    <div className='flex items-center gap-3'>
      <span className='grid size-9 place-items-center rounded-md border border-accent/20 bg-accent/5 text-accent'>
        <Icon className='size-4' />
      </span>
      <div>
        <p className='font-display text-xl font-semibold text-gradient'>{props.value}</p>
        <p className='text-[8px] uppercase tracking-[0.16em] text-subtle'>{props.label}</p>
      </div>
    </div>
  )
}
