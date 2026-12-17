import type { Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { getPublicPricing, getPublicRankings, getPublicStatus, getHomePageContent } from '@/lib/public-data'

import { Constellation } from './constellation'
import { ImpactHero } from './hero'
import {
  CapabilityRail,
  ImpactFaq,
  ImpactRibbon,
  Manifesto,
  Portal,
  PricingTicker,
  SignalSection,
} from './impact-sections'

export async function ImpactHome(props: { locale: Locale }) {
  const [models, status, rankings, operatorContent] = await Promise.all([
    getPublicPricing(),
    getPublicStatus(),
    getPublicRankings(),
    getHomePageContent(),
  ])
  const totalRequests = rankings.reduce((sum, row) => sum + row.requests, 0)

  return (
    <div className='relative overflow-hidden bg-canvas'>
      <ImpactHero locale={props.locale} models={models} status={status} totalRequests={totalRequests} />
      <ImpactRibbon locale={props.locale} />
      <Constellation locale={props.locale} models={models} totalRequests={totalRequests} />
      <Manifesto locale={props.locale} />
      {operatorContent.trim() ? (
        <OperatorContent locale={props.locale} content={operatorContent} />
      ) : null}
      <CapabilityRail locale={props.locale} />
      <SignalSection locale={props.locale} />
      <PricingTicker locale={props.locale} models={models} />
      <ImpactFaq locale={props.locale} />
      <Portal locale={props.locale} />
    </div>
  )
}

function OperatorContent(props: { locale: Locale; content: string }) {
  const messages = getMessages(props.locale)
  const content = props.content.trim()
  const isUrl = /^https?:\/\//i.test(content)
  const isHtml = content.startsWith('<')

  return (
    <section className='border-b border-line/60 py-16 md:py-20'>
      <div className='mx-auto w-full max-w-[1600px] px-5 md:px-[5vw]'>
        <p className='text-[9px] uppercase tracking-[0.22em] text-accent'>
          {messages['impact.operatorKicker'] ?? 'from the operator'}
        </p>
        <div className='mt-5 overflow-hidden rounded-xl border border-line bg-surface/40 p-5 backdrop-blur-xl md:p-8'>
          {isUrl ? (
            <iframe
              src={content}
              title='Operator content'
              loading='lazy'
              className='h-[520px] w-full rounded-lg border border-line bg-canvas'
            />
          ) : isHtml ? (
            <div
              className='text-[13px] leading-7 text-muted [&_a]:text-accent [&_a]:underline [&_h2]:mb-3 [&_h2]:mt-6 [&_h2]:text-lg [&_h2]:text-ink [&_h3]:mb-2 [&_h3]:mt-5 [&_h3]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3'
              dangerouslySetInnerHTML={{ __html: content }}
            />
          ) : (
            <p className='whitespace-pre-wrap text-[13px] leading-7 text-muted'>{content}</p>
          )}
        </div>
      </div>
    </section>
  )
}
