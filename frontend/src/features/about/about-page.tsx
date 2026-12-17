import { ArrowUpRight, Boxes, Cpu, Database, Globe2, ShieldCheck } from 'lucide-react'
import Link from 'next/link'

import { AuroraBackground } from '@/components/aurora-background'
import { ImpactPageHero } from '@/components/marketing/impact-page-hero'
import { Badge, StatusDot } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { localePath, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import type { PublicStatus } from '@/lib/public-data'

export function AboutPage(props: {
  locale: Locale
  status: PublicStatus
  content: { title: string; content: string } | null
}) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key

  const pillars = [
    {
      icon: ShieldCheck,
      title: 'Sovereign by default',
      body: 'Your keys, your database, your infrastructure. The gateway never requires a hosted control plane.',
    },
    {
      icon: Cpu,
      title: 'Protocols, translated',
      body: 'OpenAI, Anthropic, Gemini and task protocols normalized into one dependable request surface.',
    },
    {
      icon: Database,
      title: 'A ledger, not a log line',
      body: 'Every billable unit is attributed to a key, a group and a model, then written to an auditable record.',
    },
  ]

  const stack = [
    { label: 'Gateway', value: 'Go · Gin · GORM' },
    { label: 'Console', value: 'Next.js · React 19 · Tailwind' },
    { label: 'Database', value: 'SQLite · MySQL · PostgreSQL' },
    { label: 'Cache', value: 'Redis · in-memory' },
    { label: 'Auth', value: 'OAuth · OIDC · Passkeys · TOTP' },
    { label: 'Extensions', value: 'JavaScript task plugins' },
  ]

  return (
    <div className='relative isolate'>
      <ImpactPageHero
        kicker={t('nav.about')}
        title={t('about.title')}
        accent={t('about.accent')}
        description={t('about.subtitle')}
        word='ABOUT'
        aside={
          <div className='on-dark glow-card relative overflow-hidden rounded-xl p-5 shadow-[0_40px_120px_-60px_var(--accent-strong)]'>
            <div className='flex items-center justify-between'>
              <span className='flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-accent'>
                <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_8px_var(--accent)]' />
                system profile
              </span>
              <Badge variant='success'>operational</Badge>
            </div>
            <p className='mt-5 font-display text-[2.4rem] font-semibold leading-none text-gradient'>
              {props.status.version}
            </p>
            <div className='mt-5 space-y-3 border-t border-line/60 pt-4 text-[10px]'>
              <StatusRow label='Gateway' value='Go · Gin' />
              <StatusRow label='Console' value='Next.js · React 19' />
              <StatusRow label='Database' value='SQLite / MySQL / PostgreSQL' />
              <StatusRow label='Region' value='self-hosted' />
            </div>
          </div>
        }
      >
        <div className='flex flex-wrap gap-2'>
          <Badge variant='accent'>open source</Badge>
          <Badge variant='outline'>self-hostable</Badge>
          <Badge variant='outline'>operator-first</Badge>
        </div>
      </ImpactPageHero>

      <div className='w-full px-5 pb-24 pt-12 md:px-[5vw]'>
        <div className='grid gap-4 md:grid-cols-3'>
          {pillars.map((pillar, index) => {
            const Icon = pillar.icon
            return (
              <article
                key={pillar.title}
                className='group relative overflow-hidden rounded-xl border border-line bg-surface/50 p-6 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-accent/40 hover:shadow-[0_36px_90px_-50px_var(--accent)]'
              >
                <span
                  aria-hidden
                  className='pointer-events-none absolute -right-2 top-1 font-display text-[5rem] font-bold leading-none tracking-[-0.08em] text-outline opacity-10'
                >
                  0{index + 1}
                </span>
                <span className='relative grid size-10 place-items-center rounded-lg border border-accent/20 bg-[linear-gradient(135deg,color-mix(in_oklab,var(--accent)_18%,transparent),color-mix(in_oklab,var(--accent-strong)_14%,transparent))] text-accent shadow-[0_0_26px_-12px_var(--accent)]'>
                  <Icon className='size-4' />
                </span>
                <h2 className='relative mt-5 text-[16px] font-medium'>{pillar.title}</h2>
                <p className='relative mt-2 text-[13px] leading-6 text-muted'>{pillar.body}</p>
              </article>
            )
          })}
        </div>

        {props.content?.content?.trim() ? (
          <section className='mt-10 overflow-hidden rounded-xl border border-line bg-surface/50 p-6 backdrop-blur-xl md:p-8'>
            <p className='text-[9px] uppercase tracking-[0.2em] text-accent'>from the operator</p>
            <h2 className='mt-3 text-[clamp(1.6rem,3vw,2.4rem)] font-medium leading-tight tracking-[-0.03em]'>
              {props.content.title?.trim() || 'About this deployment'}
            </h2>
            <div className='mt-4 max-w-[78ch]'>
              {props.content.content.trim().startsWith('<') ? (
                <div
                  className='text-[13px] leading-7 text-muted [&_a]:text-accent [&_a]:underline [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:text-ink [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3'
                  dangerouslySetInnerHTML={{ __html: props.content.content }}
                />
              ) : (
                <p className='whitespace-pre-wrap text-[13px] leading-7 text-muted'>
                  {props.content.content}
                </p>
              )}
            </div>
          </section>
        ) : null}

        <section className='on-dark relative mt-10 overflow-hidden rounded-xl border border-line/70 bg-[#03050a] p-8 md:p-12'>
          <div aria-hidden className='surface-grid radial-fade absolute inset-0 opacity-50' />
          <AuroraBackground />
          <p className='relative max-w-4xl font-display text-[clamp(1.5rem,3.4vw,2.8rem)] font-medium leading-[1.15] tracking-[-0.03em] text-gradient'>
            {t('impact.manifestoBody')}
          </p>
          <p className='relative mt-6 text-[9px] uppercase tracking-[0.2em] text-subtle'>
            QuantumNous · operating principle
          </p>
        </section>

        <div className='mt-16 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16'>
        <div>
          <Badge variant='accent' className='gap-1'>
            <Globe2 className='size-3' />
            {t('about.pointOfView')}
          </Badge>
          <h2 className='mt-4 text-[clamp(2.1rem,4vw,3.6rem)] font-medium leading-[1.05] tracking-[-0.04em]'>
            {t('about.missionTitle')}
          </h2>
        </div>
        <div className='max-w-[68ch] text-[14px] leading-8 text-muted'>
          <p>{t('about.missionBody')}</p>
          <p className='mt-4'>{t('about.consoleNote')}</p>
        </div>
      </div>

      <div className='mt-16 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16'>
        <div>
          <Badge variant='brass' className='gap-1'>
            <Boxes className='size-3' />
            {t('about.architecture')}
          </Badge>
          <h2 className='mt-4 text-[clamp(2.1rem,4vw,3.6rem)] font-medium leading-[1.05] tracking-[-0.04em]'>
            {t('about.stackTitle')}
          </h2>
          <p className='mt-4 max-w-md text-[13px] leading-7 text-muted'>{t('about.stackBody')}</p>
        </div>
        <dl className='divide-y divide-line border-y border-line'>
          {stack.map((item) => (
            <div key={item.label} className='grid grid-cols-[0.7fr_1.3fr] gap-4 py-3 text-[12px]'>
              <dt className='uppercase tracking-[0.12em] text-subtle'>{item.label}</dt>
              <dd className='font-mono text-ink'>{item.value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className='on-dark relative mt-16 overflow-hidden rounded-xl border border-line/60 bg-[#03050a] p-8 md:p-10'>
        <AuroraBackground beams />
        <div aria-hidden className='surface-grid radial-fade absolute inset-0 opacity-50' />
        <div className='relative flex flex-col justify-between gap-6 md:flex-row md:items-center'>
          <div className='flex items-center gap-4'>
            <span className='grid size-11 place-items-center rounded-md border border-accent/20 bg-accent/5 text-accent shadow-[0_0_24px_-12px_var(--accent)]'>
              <Globe2 className='size-5' />
            </span>
            <div>
              <p className='text-[14px] font-medium'>{t('about.status')}</p>
              <div className='mt-1 flex items-center gap-2 text-[11px] text-muted'>
                <StatusDot tone='success' />
                {t('about.nominal')}
                <span className='text-line-strong'>·</span>
                <span className='font-mono'>{props.status.version}</span>
              </div>
            </div>
          </div>
          <div className='flex flex-wrap gap-2'>
            <Button asChild variant='outline' size='sm' className='border-line-strong bg-white/5'>
              <a href={`mailto:support@quantumnous.com`}>
                {t('about.contact')}
                <ArrowUpRight className='size-3.5' />
              </a>
            </Button>
            <Button asChild size='sm'>
              <Link href={localePath(props.locale, '/pricing')}>{t('nav.pricing')}</Link>
            </Button>
          </div>
        </div>
      </div>

      </div>
    </div>
  )
}

function StatusRow(props: { label: string; value: string }) {
  return (
    <div className='flex items-center justify-between gap-3 border-b border-line/50 pb-2 last:border-0 last:pb-0'>
      <span className='uppercase tracking-[0.12em] text-subtle'>{props.label}</span>
      <span className='text-right font-mono text-[9px] text-ink'>{props.value}</span>
    </div>
  )
}
