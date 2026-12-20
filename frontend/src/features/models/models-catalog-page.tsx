'use client'

import { ArrowUpRight, Check, Copy, Layers, Search, X } from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { MarkdownDoc } from '@/components/markdown-doc'
import { ImpactPageHero } from '@/components/marketing/impact-page-hero'
import { ProviderMark } from '@/components/provider-mark'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { modelSlug, providerSlug } from '@/lib/model-path'
import type { PublicModel } from '@/lib/public-data'
import { cn } from '@/lib/utils'

function endpointLabel(endpoint: string, t: (key: string) => string) {
  switch (endpoint) {
    case 'native':
      return t('models.protocol.native')
    case 'openai_video':
    case 'openai-video':
      return t('models.protocol.openaiVideo')
    case 'openai_image':
    case 'image-generation':
      return t('models.protocol.openaiImage')
    case 'openai_responses':
    case 'openai-response':
      return t('models.protocol.openaiResponses')
    case 'openai':
      return 'OpenAI'
    default:
      return endpoint.replace(/_/g, ' ')
  }
}

function modelSeries(name: string) {
  const leaf = name.toLowerCase().split('/').pop() ?? name.toLowerCase()
  const head = leaf.split(/[-_.:]/)[0]
  return head || 'other'
}

function seriesLabel(series: string) {
  if (series.length <= 4) return series.toUpperCase()
  return series.slice(0, 1).toUpperCase() + series.slice(1)
}

function FilterPills(props: {
  values: string[]
  selected: string
  allLabel: string
  onChange: (value: string) => void
}) {
  return (
    <div className='max-h-40 overflow-y-auto pr-1'>
      <div className='flex flex-wrap gap-1.5'>
        <button
          type='button'
          onClick={() => props.onChange('all')}
          className={cn(
            'rounded-full border px-2.5 py-1 text-[10.5px] transition-colors',
            props.selected === 'all'
              ? 'border-accent/50 bg-accent/10 text-accent'
              : 'border-line text-muted hover:border-accent/30 hover:text-ink'
          )}
        >
          {props.allLabel}
        </button>
        {props.values.map((value) => (
          <button
            key={value}
            type='button'
            onClick={() => props.onChange(value)}
            className={cn(
              'rounded-full border px-2.5 py-1 text-[10.5px] transition-colors',
              props.selected === value
                ? 'border-accent/50 bg-accent/10 text-accent'
                : 'border-line text-muted hover:border-accent/30 hover:text-ink'
            )}
          >
            {value}
          </button>
        ))}
      </div>
    </div>
  )
}

export function ModelsCatalogPage(props: { locale: Locale; models: PublicModel[]; origin?: string }) {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const [provider, setProvider] = useState('all')
  const [capability, setCapability] = useState('all')
  const [series, setSeries] = useState('all')
  const [copied, setCopied] = useState<string | null>(null)

  const providers = useMemo(
    () => Array.from(new Set(props.models.map((model) => model.provider).filter(Boolean))).sort(),
    [props.models]
  )
  const seriesOptions = useMemo(() => {
    const counts = new Map<string, number>()
    for (const model of props.models) {
      const value = modelSeries(model.name)
      counts.set(value, (counts.get(value) ?? 0) + 1)
    }
    return [...counts.entries()]
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
      .map(([value]) => value)
  }, [props.models])
  const capabilities = useMemo(
    () =>
      Array.from(
        new Set(
          props.models.flatMap((model) => [
            ...model.tags,
            ...model.endpoints.map((endpoint) => endpointLabel(endpoint, t)),
          ])
        )
      )
        .filter(Boolean)
        .sort()
        .slice(0, 24),
    [props.models, t]
  )
  const endpointCount = useMemo(
    () => new Set(props.models.flatMap((model) => model.endpoints)).size,
    [props.models]
  )
  const popular = useMemo(() => {
    const counts = new Map<string, number>()
    for (const model of props.models) {
      for (const tag of [
        ...model.tags,
        ...model.endpoints.map((endpoint) => endpointLabel(endpoint, t)),
      ]) {
        if (!tag) continue
        counts.set(tag, (counts.get(tag) ?? 0) + 1)
      }
    }
    return [...counts.entries()]
      .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
      .slice(0, 8)
      .map(([name]) => name)
  }, [props.models, t])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return props.models
      .filter((model) => {
        if (provider !== 'all' && model.provider !== provider) return false
        if (series !== 'all' && modelSeries(model.name) !== series) return false
        if (
          capability !== 'all' &&
          !model.tags.includes(capability) &&
          !model.endpoints.some(
            (endpoint) => endpointLabel(endpoint, t) === capability
          )
        ) {
          return false
        }
        if (!query) return true
        const searchable = [
          model.name,
          model.provider,
          model.description,
          modelSeries(model.name),
          ...model.tags,
          ...model.endpoints,
        ]
          .join(' ')
          .toLowerCase()
        return searchable.includes(query)
      })
      .sort((left, right) => left.name.localeCompare(right.name))
  }, [capability, props.models, provider, search, series, t])

  const hasFilters =
    search !== '' ||
    provider !== 'all' ||
    capability !== 'all' ||
    series !== 'all'

  function resetFilters() {
    setSearch('')
    setProvider('all')
    setCapability('all')
    setSeries('all')
  }

  async function copyModelID(modelName: string) {
    try {
      await navigator.clipboard.writeText(modelName)
      setCopied(modelName)
      toast.success(t('models.copiedId'))
      setTimeout(() => {
        setCopied((current) => (current === modelName ? null : current))
      }, 1600)
    } catch {
      toast.error(t('common.error'))
    }
  }

  const exampleModel = filtered[0]?.name ?? props.models[0]?.name ?? 'gpt-4o'
  const origin = (props.origin ?? 'http://localhost:3001').replace(/\/$/, '')
  const itemListLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t('models.title') + t('models.accent'),
    numberOfItems: props.models.length,
    itemListElement: props.models.map((model, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: model.name,
      description: model.description,
      url: origin
        ? `${origin}/${props.locale}/models/${providerSlug(model.provider)}/${modelSlug(model.name)}`
        : `/${props.locale}/models/${providerSlug(model.provider)}/${modelSlug(model.name)}`,
    })),
  }

  return (
    <div className='relative isolate'>
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }}
      />
      <ImpactPageHero
        kicker={t('nav.models')}
        title={t('models.title')}
        accent={t('models.accent')}
        description={t('models.subtitle')}
        word='MODELS'
        aside={
          <div className='on-dark glow-card relative overflow-hidden rounded-xl p-5 shadow-[0_40px_120px_-60px_var(--accent)]'>
            <div className='flex items-center justify-between gap-3'>
              <span className='flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-accent'>
                <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_8px_var(--accent)]' />
                live catalog
              </span>
              <Badge variant='success'>gateway</Badge>
            </div>
            <div className='mt-5 grid grid-cols-3 gap-3 border-t border-line/60 pt-4'>
              <div>
                <p className='font-display text-[2rem] font-semibold leading-none text-gradient'>
                  {props.models.length}
                </p>
                <p className='mt-1 text-[8px] uppercase tracking-[0.14em] text-subtle'>
                  {t('common.models')}
                </p>
              </div>
              <div>
                <p className='font-display text-[2rem] font-semibold leading-none text-gradient'>
                  {providers.length}
                </p>
                <p className='mt-1 text-[8px] uppercase tracking-[0.14em] text-subtle'>
                  {t('models.statsProviders')}
                </p>
              </div>
              <div>
                <p className='font-display text-[2rem] font-semibold leading-none text-gradient'>
                  {endpointCount}
                </p>
                <p className='mt-1 text-[8px] uppercase tracking-[0.14em] text-subtle'>
                  {t('models.endpoints')}
                </p>
              </div>
            </div>
            <div className='mt-5 rounded-sm border border-line/60 bg-[#03060d] p-3 font-mono text-[9px] leading-5 text-muted'>
              <span className='text-accent'>model</span> = &quot;{exampleModel}&quot;
            </div>
          </div>
        }
      >
        <div className='flex flex-wrap gap-2'>
          <Badge variant='accent'>OpenAI-compatible</Badge>
          <Badge variant='outline'>model ID ready</Badge>
          <Badge variant='outline'>single gateway</Badge>
        </div>
      </ImpactPageHero>

      <div className='w-full px-5 pb-24 pt-10 md:px-[5vw]'>
        {props.models.length === 0 ? (
          <div className='rounded-lg border border-dashed border-line bg-surface/40 px-6 py-20 text-center'>
            <Layers className='mx-auto size-7 text-subtle' />
            <p className='mt-4 text-[14px] font-medium'>{t('models.emptyTitle')}</p>
            <p className='mx-auto mt-2 max-w-md text-[12px] leading-6 text-muted'>
              {t('models.emptyHint')}
            </p>
          </div>
        ) : (
          <>
            <div className='relative'>
              <Search className='absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-subtle' />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t('models.search')}
                className='h-11 pl-10 text-[13px]'
                aria-label={t('models.search')}
              />
            </div>

            {popular.length > 0 ? (
              <div className='mt-3 flex flex-wrap items-center gap-2'>
                <span className='text-[10px] uppercase tracking-[0.14em] text-subtle'>
                  {t('models.popular')}
                </span>
                {popular.map((item) => (
                  <button
                    key={item}
                    type='button'
                    onClick={() => setCapability(item)}
                    className={cn(
                      'rounded-full border px-2.5 py-1 text-[10.5px] transition-colors',
                      capability === item
                        ? 'border-accent/50 bg-accent/10 text-accent'
                        : 'border-line text-muted hover:border-accent/30 hover:text-ink'
                    )}
                  >
                    {item}
                  </button>
                ))}
              </div>
            ) : null}

            <div className='mt-6 grid gap-4 lg:grid-cols-[230px_1fr]'>
              <aside className='h-fit rounded-lg border border-line bg-surface/50 p-4 backdrop-blur-xl lg:sticky lg:top-[84px]'>
                <div className='flex items-center justify-between gap-2'>
                  <p className='text-[11px] font-medium uppercase tracking-[0.14em] text-subtle'>
                    {t('models.filters')}
                  </p>
                  {hasFilters ? (
                    <button
                      type='button'
                      onClick={resetFilters}
                      className='inline-flex items-center gap-1 text-[10px] text-accent hover:underline'
                    >
                      <X className='size-3' />
                      {t('pricing.reset')}
                    </button>
                  ) : null}
                </div>
                <div className='mt-4 space-y-4'>
                  <div>
                    <p className='mb-2 text-[10px] font-medium text-muted'>{t('pricing.provider')}</p>
                    <FilterPills
                      values={providers}
                      selected={provider}
                      allLabel={t('common.all')}
                      onChange={setProvider}
                    />
                  </div>
                  <div>
                    <p className='mb-2 text-[10px] font-medium text-muted'>
                      {t('models.series')}
                    </p>
                    <FilterPills
                      values={seriesOptions.map(seriesLabel)}
                      selected={series === 'all' ? 'all' : seriesLabel(series)}
                      allLabel={t('common.all')}
                      onChange={(value) => {
                        if (value === 'all') {
                          setSeries('all')
                          return
                        }
                        const matched = seriesOptions.find(
                          (item) => seriesLabel(item) === value
                        )
                        setSeries(matched ?? 'all')
                      }}
                    />
                  </div>
                  <div>
                    <p className='mb-2 text-[10px] font-medium text-muted'>
                      {t('pricing.capability')}
                    </p>
                    <FilterPills
                      values={capabilities}
                      selected={capability}
                      allLabel={t('common.all')}
                      onChange={setCapability}
                    />
                  </div>
                </div>
              </aside>

              <div>
                <div className='flex flex-wrap items-end justify-between gap-2'>
                  <div>
                    <p className='text-[13px] font-medium'>
                      {t('models.count', { count: filtered.length })}
                    </p>
                    <p className='mt-1 text-[10.5px] text-subtle'>{t('models.boundHint')}</p>
                  </div>
                  {hasFilters ? (
                    <span className='text-[10px] text-subtle'>
                      {filtered.length} / {props.models.length}
                    </span>
                  ) : null}
                </div>

                {filtered.length === 0 ? (
                  <div className='mt-4 rounded-lg border border-dashed border-line bg-surface/40 px-6 py-16 text-center'>
                    <p className='text-[13px] font-medium'>{t('pricing.noResults')}</p>
                    <Button variant='outline' size='sm' className='mt-4' onClick={resetFilters}>
                      {t('pricing.reset')}
                    </Button>
                  </div>
                ) : (
                  <div className='mt-4 grid gap-3 sm:grid-cols-2 2xl:grid-cols-3'>
                    {filtered.map((model) => (
                      <article
                        key={model.id}
                        className='group flex h-full flex-col rounded-lg border border-line bg-surface/50 p-4 backdrop-blur-xl transition-colors hover:border-accent/30 hover:bg-accent/[0.03]'
                      >
                        <div className='flex items-start justify-between gap-3'>
                          <div className='flex min-w-0 items-center gap-3'>
                            {model.icon ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={model.icon}
                                alt=''
                                className='size-8 shrink-0 rounded-[7px] object-cover'
                              />
                            ) : (
                              <ProviderMark name={model.provider} />
                            )}
                            <div className='min-w-0'>
                              <p className='text-[9px] uppercase tracking-[0.12em] text-subtle'>
                                {model.provider}
                              </p>
                              <h2
                                className='mt-0.5 truncate font-mono text-[13px] font-medium text-ink'
                                title={model.name}
                              >
                                {model.name}
                              </h2>
                            </div>
                          </div>
                          <button
                            type='button'
                            aria-label={t('models.copyId')}
                            title={t('models.copyId')}
                            onClick={() => void copyModelID(model.name)}
                            className='inline-flex size-7 shrink-0 items-center justify-center rounded-[4px] border border-line text-subtle transition-colors hover:border-accent/40 hover:text-accent'
                          >
                            {copied === model.name ? (
                              <Check className='size-3.5 text-accent' />
                            ) : (
                              <Copy className='size-3.5' />
                            )}
                          </button>
                        </div>

                        <div className='relative mt-3 min-h-[4.5rem] max-h-[5.75rem] overflow-hidden'>
                          <MarkdownDoc
                            compact
                            content={
                              model.doc?.content?.trim() ||
                              model.description ||
                              t('models.fallbackDescription')
                            }
                          />
                          <div
                            aria-hidden
                            className='pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-gradient-to-t from-surface via-surface/70 to-transparent'
                          />
                        </div>

                        {model.tags.length > 0 ? (
                          <div className='mt-3 flex flex-wrap gap-1'>
                            {model.tags.slice(0, 4).map((tag) => (
                              <Badge key={tag} variant='outline' className='text-[9.5px]'>
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        ) : null}

                        <div className='mt-4 space-y-1.5 border-t border-line/70 pt-3 text-[10px] text-subtle'>
                          <div className='flex items-start justify-between gap-3'>
                            <span>{t('models.endpoints')}</span>
                            <span className='text-right font-mono text-muted'>
                              {model.endpoints
                                .map((endpoint) => endpointLabel(endpoint, t))
                                .join(', ') || '—'}
                            </span>
                          </div>
                        </div>

                        <div className='mt-auto flex items-center justify-between gap-2 pt-4'>
                          <span className='font-mono text-[10px] text-subtle'>
                            ${model.input.toFixed(2)} / ${model.output.toFixed(2)} / 1M
                          </span>
                          <Link
                            href={localePath(
                              props.locale,
                              `/models/${providerSlug(model.provider)}/${modelSlug(model.name)}`
                            )}
                            className='inline-flex items-center gap-1 text-[11px] text-accent hover:underline'
                          >
                            {t('common.details')}
                            <ArrowUpRight className='size-3' />
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <section className='mt-10 rounded-xl border border-line bg-surface/50 p-5 backdrop-blur-xl md:p-6'>
              <div className='grid gap-5 lg:grid-cols-[1fr_1.1fr] lg:items-center'>
                <div>
                  <p className='flex items-center gap-2 text-[9px] uppercase tracking-[0.2em] text-accent'>
                    <span className='size-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]' />
                    {t('models.apiTitle')}
                  </p>
                  <h2 className='mt-3 text-[clamp(1.5rem,2.4vw,2.2rem)] font-medium tracking-[-0.04em]'>
                    {t('models.modelId')}
                    <span className='ml-2 font-mono text-accent'>{exampleModel}</span>
                  </h2>
                  <p className='mt-3 max-w-lg text-[12px] leading-6 text-muted'>
                    {t('models.apiHint')}
                  </p>
                </div>
                <pre className='overflow-x-auto rounded-md border border-line bg-[#0d1210] p-4 text-[10.5px] leading-6 text-[#c9d5ce]'>
                  <code>{`curl ${origin}/v1/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${exampleModel}",
    "messages": [{ "role": "user", "content": "Hello" }]
  }'`}</code>
                </pre>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  )
}
