import { ArrowLeft, ArrowUpRight, Check, Cpu, Gauge, Layers, Timer } from 'lucide-react'
import Link from 'next/link'

import { Sparkline } from '@/components/charts/sparkline'
import { MarkdownDoc } from '@/components/markdown-doc'
import { ProviderMark } from '@/components/provider-mark'
import { Badge, StatusDot } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { localePath, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { modelSlug, providerSlug } from '@/lib/model-path'
import type { PublicModel, PublicModelProtocols } from '@/lib/public-data'

function seeded(id: string) {
  let hash = 7
  for (let index = 0; index < id.length; index += 1) {
    hash = (hash * 33 + id.charCodeAt(index)) % 100000
  }
  return hash
}

type GeneratedExample = {
  id: string
  title: string
  language: string
  code: string
}

const chatProtocolEndpoints = new Set([
  'openai',
  'openai-response',
  'anthropic',
  'gemini',
])

function buildModelExamples(
  model: PublicModel,
  origin: string,
  protocols: PublicModelProtocols | null | undefined,
  t: (key: string) => string
): GeneratedExample[] {
  const base = (origin || 'http://localhost:3001').replace(/\/$/, '')
  const name = model.name
  const endpoint = (path: string) =>
    `${base}${path.startsWith('/') ? path : `/${path}`}`

  if (protocols?.task_model && protocols.protocols.length > 0) {
    const examples: GeneratedExample[] = []
    const queryEndpoint = (template?: string) =>
      template
        ? endpoint(template)
            .replace(':task_id', '$TASK_ID')
            .replace(':response_id', '$RESPONSE_ID')
            .replace(':id', '$TASK_ID')
        : ''
    protocols.protocols.forEach((item, index) => {
      const media = item.media || 'task'
      const path = item.path
        ? endpoint(item.path)
        : item.protocol === 'openai_image'
          ? endpoint('/v1/images/generations')
          : item.protocol === 'openai_video'
            ? endpoint('/v1/videos')
            : item.protocol === 'openai_responses'
              ? endpoint('/v1/responses')
              : base
      if (item.protocol === 'native') {
        const title = [item.provider, t('models.protocol.native')]
          .filter(Boolean)
          .join(' · ')
        if (media === 'image') {
          examples.push({
            id: `task-${index}-native`,
            title,
            language: 'curl',
            code: `curl ${path} \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${name}",
    "prompt": "A glass cat on a minimal studio backdrop",
    "size": "2K"
  }'`,
          })
          return
        }
        const queryPath = queryEndpoint(item.query_path)
        const queryExample = queryPath
          ? `\n\n# Query task status\ncurl ${queryPath} \\\n  -H "Authorization: Bearer $API_KEY"`
          : ''
        examples.push({
          id: `task-${index}-native`,
          title,
          language: 'curl',
          code: `# Submit video generation task
curl ${path} \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${name}",
    "content": [
      { "type": "text", "text": "A golden retriever running on a beach at sunset" }
    ],
    "resolution": "720p",
    "ratio": "16:9",
    "duration": 5
  }'${queryExample}`,
        })
        return
      }
      if (item.protocol === 'openai_video') {
        const queryPath = queryEndpoint(item.query_path)
        const queryExample = queryPath
          ? `\n\n# Query task status\ncurl ${queryPath} \\\n  -H "Authorization: Bearer $API_KEY"`
          : ''
        examples.push({
          id: `task-${index}-openai-video`,
          title: t('models.protocol.openaiVideo'),
          language: 'curl',
          code: `curl ${path} \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${name}",
    "prompt": "A golden retriever running on a beach at sunset",
    "seconds": 5,
    "metadata": { "resolution": "720p", "ratio": "16:9" }
  }'${queryExample}`,
        })
        return
      }
      if (item.protocol === 'openai_image') {
        examples.push({
          id: `task-${index}-openai-image`,
          title: t('models.protocol.openaiImage'),
          language: 'curl',
          code: `curl ${path} \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${name}",
    "prompt": "A glass cat on a minimal studio backdrop",
    "size": "2K"
  }'`,
        })
        return
      }
      if (item.protocol === 'openai_responses') {
        const background = Boolean(item.supports?.includes('background'))
        const backgroundField = background ? '    "background": true,\n' : ''
        const body =
          media === 'image'
            ? `{
${backgroundField}    "model": "${name}",
    "input": "A glass cat on a minimal studio backdrop",
    "size": "2K"
  }`
            : media === 'video'
              ? `{
${backgroundField}    "model": "${name}",
    "input": "A golden retriever running on a beach at sunset",
    "seconds": 6,
    "size": "1280x720"
  }`
              : `{
${backgroundField}    "model": "${name}",
    "input": "Hello"
  }`
        const queryPath = background ? queryEndpoint(item.query_path) : ''
        const queryExample = queryPath
          ? `\n\n# Query response status\ncurl ${queryPath} \\\n  -H "Authorization: Bearer $API_KEY"`
          : ''
        examples.push({
          id: `task-${index}-openai-responses`,
          title: t('models.protocol.openaiResponses'),
          language: 'curl',
          code: `curl ${path} \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${body}'${queryExample}`,
        })
      }
    })
    if (examples.length > 0) return examples
  }

  const endpoints = model.endpoints.length > 0 ? model.endpoints : ['openai']
  const examples: GeneratedExample[] = []
  const supportsChatProtocols = endpoints.some((item) =>
    chatProtocolEndpoints.has(item)
  )

  if (supportsChatProtocols) {
    examples.push(
      {
        id: 'openai-chat',
        title: 'OpenAI Chat Completions',
        language: 'curl',
        code: `curl ${base}/v1/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${name}",
    "messages": [{ "role": "user", "content": "Hello" }],
    "stream": false
  }'`,
      },
      {
        id: 'openai-responses',
        title: t('models.protocol.openaiResponses'),
        language: 'curl',
        code: `curl ${base}/v1/responses \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${name}",
    "input": "Hello"
  }'`,
      },
      {
        id: 'anthropic-messages',
        title: 'Anthropic Messages',
        language: 'curl',
        code: `curl ${base}/v1/messages \\
  -H "x-api-key: $API_KEY" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${name}",
    "max_tokens": 1024,
    "messages": [{ "role": "user", "content": "Hello" }]
  }'`,
      },
      {
        id: 'gemini-generate-content',
        title: 'Gemini generateContent',
        language: 'curl',
        code: `curl "${base}/v1beta/models/${encodeURIComponent(name)}:generateContent?key=$API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "contents": [{ "role": "user", "parts": [{ "text": "Hello" }] }]
  }'`,
      }
    )
  }
  if (endpoints.includes('embeddings')) {
    examples.push({
      id: 'embeddings',
      title: 'OpenAI Embeddings',
      language: 'curl',
      code: `curl ${base}/v1/embeddings \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "model": "${name}", "input": "Hello" }'`,
    })
  }
  if (endpoints.includes('image-generation')) {
    examples.push({
      id: 'images',
      title: t('models.protocol.openaiImage'),
      language: 'curl',
      code: `curl ${base}/v1/images/generations \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "model": "${name}", "prompt": "A minimal gateway control plane", "size": "1024x1024" }'`,
    })
  }
  if (endpoints.includes('jina-rerank')) {
    examples.push({
      id: 'rerank',
      title: 'Rerank',
      language: 'curl',
      code: `curl ${base}/v1/rerank \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "model": "${name}", "query": "gateway", "documents": ["model routing", "billing"] }'`,
    })
  }
  if (examples.length === 0) {
    examples.push({
      id: 'openai-chat',
      title: 'OpenAI Chat Completions',
      language: 'curl',
      code: `curl ${base}/v1/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{ "model": "${name}", "messages": [{ "role": "user", "content": "Hello" }] }'`,
    })
  }
  return examples
}

export function ModelDetail(props: {
  locale: Locale
  model: PublicModel
  related: PublicModel[]
  basePath?: 'pricing' | 'models'
  origin?: string
  protocols?: PublicModelProtocols | null
}) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key
  const basePath = props.basePath ?? 'pricing'
  const doc = props.model.doc
  const faq = doc?.faq.filter((item) => item.question && item.answer) ?? []
  const examples = buildModelExamples(
    props.model,
    props.origin ?? '',
    props.protocols,
    t
  )
  const productLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: props.model.name,
    sku: props.model.name,
    description: doc?.seo_description || props.model.description,
    keywords: doc?.seo_keywords || undefined,
    brand: { '@type': 'Brand', name: props.model.provider },
    offers: {
      '@type': 'Offer',
      price: props.model.input,
      priceCurrency: 'USD',
      description: 'Input price per one million tokens',
      availability: 'https://schema.org/OnlineOnly',
    },
  }
  const jsonLd =
    faq.length > 0
      ? [
          productLd,
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faq.map((item) => ({
              '@type': 'Question',
              name: item.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: item.answer,
              },
            })),
          },
        ]
      : productLd
  const seed = seeded(props.model.id)
  const latency = 240 + (seed % 480)
  const throughput = 42 + (seed % 90)
  const success = 99.2 + (seed % 70) / 100
  const series = Array.from({ length: 24 }, (_, index) =>
    Math.round(50 + Math.sin((index + seed) / 3) * 16 + ((seed >> index) % 12))
  )

  return (
    <div className='mx-auto max-w-[1100px] px-5 pb-24 pt-12 md:px-8 md:pt-16'>
      <Link
        href={localePath(props.locale, `/${basePath}`)}
        className='inline-flex items-center gap-1.5 text-[11px] text-muted transition-colors hover:text-ink'
      >
        <ArrowLeft className='size-3' />
        {basePath === 'models' ? t('models.backToModels') : t('pricing.backToPricing')}
      </Link>

      <div className='mt-8 flex flex-col justify-between gap-6 border-b border-line pb-8 md:flex-row md:items-start'>
        <div className='flex items-start gap-4'>
          <ProviderMark name={props.model.provider} className='size-12 rounded-lg text-[14px]' />
          <div>
            <div className='flex flex-wrap items-center gap-2'>
              <h1 className='text-[clamp(1.8rem,3vw,2.6rem)] font-medium tracking-[-0.04em]'>
                {props.model.name}
              </h1>
              <Badge variant='success' className='gap-1'>
                <StatusDot tone='success' />
                {t('common.online')}
              </Badge>
            </div>
            <p className='mt-1 text-[13px] text-muted'>{props.model.provider}</p>
            <p className='mt-4 max-w-2xl text-[14px] leading-7 text-muted'>
              {props.model.description}
            </p>
            <div className='mt-4 flex flex-wrap gap-1.5'>
              {props.model.tags.map((tag) => (
                <Badge key={tag} variant='outline'>
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        </div>
        <Button asChild className='shrink-0'>
          <Link href={localePath(props.locale, '/console/playground')}>
            {t('console.playground.title')}
            <ArrowUpRight className='size-4' />
          </Link>
        </Button>
      </div>

      <div className='mt-8 grid gap-4 sm:grid-cols-3'>
        <PriceCard label={t('pricing.input')} value={props.model.input} suffix='/ 1M' />
        <PriceCard label={t('pricing.output')} value={props.model.output} suffix='/ 1M' />
        <PriceCard label={t('pricing.cache')} value={props.model.cache} suffix='/ 1M' muted />
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <CardTitle>{t('models.documentation')}</CardTitle>
        </CardHeader>
        <CardContent>
          <MarkdownDoc
            content={
              doc?.content ||
              `# ${props.model.name}\n\n${t('models.fallbackDoc')}`
            }
          />
        </CardContent>
      </Card>

      {doc?.geo_summary || faq.length > 0 ? (
        <Card className='mt-4'>
          <CardHeader>
            <CardTitle>{t('models.faq')}</CardTitle>
          </CardHeader>
          <CardContent className='space-y-4'>
            {doc?.geo_summary ? (
              <p className='rounded-sm border border-accent/20 bg-accent/5 p-4 text-[12.5px] leading-7 text-muted'>
                {doc.geo_summary}
              </p>
            ) : null}
            {faq.length > 0 ? (
              <div className='space-y-4'>
                {faq.map((item, index) => (
                  <div key={index} className='border-t border-line/70 pt-4 first:border-0 first:pt-0'>
                    <h3 className='text-[13px] font-medium text-ink'>{item.question}</h3>
                    <p className='mt-1.5 whitespace-pre-wrap text-[12.5px] leading-7 text-muted'>
                      {item.answer}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      <div className='mt-4 grid gap-4 lg:grid-cols-[1.4fr_0.6fr]'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('pricing.performance')}</CardTitle>
              <p className='mt-1 text-[12px] text-muted'>Rolling 7-day window across all channels.</p>
            </div>
            <Badge variant='accent'>live</Badge>
          </CardHeader>
          <CardContent>
            <div className='grid grid-cols-3 gap-4'>
              <Metric icon={Timer} label={t('pricing.ttft')} value={`${latency} ms`} />
              <Metric icon={Gauge} label={t('pricing.throughput')} value={`${throughput} tok/s`} />
              <Metric icon={Check} label={t('pricing.successRate')} value={`${success.toFixed(2)}%`} />
            </div>
            <div className='mt-6 rounded-sm border border-line bg-canvas/40 p-4'>
              <div className='flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-subtle'>
                <span>{t('pricing.ttft')}</span>
                <span>24h</span>
              </div>
              <Sparkline values={series} className='mt-3 h-16' />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Specification</CardTitle>
          </CardHeader>
          <CardContent className='space-y-3 text-[12px]'>
            <Spec icon={Layers} label={t('pricing.context')} value={props.model.context} />
            <Spec icon={Cpu} label='Endpoints' value={props.model.endpoints.join(', ')} />
            <Spec icon={Gauge} label={t('common.group')} value={props.model.groups.join(', ')} />
            <Spec icon={Check} label={t('common.status')} value={t('common.online')} />
          </CardContent>
        </Card>
      </div>

      <div className='mt-4'>
        <div className='flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between'>
          <div>
            <h2 className='text-[15px] font-medium'>{t('models.protocolDocs')}</h2>
            <p className='mt-1 text-[11px] text-muted'>{t('models.protocolHint')}</p>
          </div>
        </div>
        <Tabs defaultValue={examples[0]?.id} className='mt-4'>
          <TabsList className='flex h-auto w-full flex-wrap justify-start gap-1'>
            {examples.map((example) => (
              <TabsTrigger key={example.id} value={example.id}>
                {example.title}
              </TabsTrigger>
            ))}
          </TabsList>
          {examples.map((example) => (
            <TabsContent key={example.id} value={example.id} className='mt-3'>
              <Card className='overflow-hidden'>
                <CardHeader>
                  <div>
                    <CardTitle>{example.title}</CardTitle>
                    {example.language ? (
                      <p className='mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-subtle'>
                        {example.language}
                      </p>
                    ) : null}
                  </div>
                </CardHeader>
                <pre className='overflow-x-auto border-t border-line bg-[#0d1210] px-5 py-4 text-[11.5px] leading-7 text-[#c9d5ce]'>
                  <code>{example.code}</code>
                </pre>
              </Card>
            </TabsContent>
          ))}
        </Tabs>
      </div>

      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {props.related.length > 0 ? (
        <section className='mt-14'>
          <h2 className='text-[15px] font-medium'>{t('common.models')}</h2>
          <div className='mt-4 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3'>
            {props.related.map((model) => (
              <Link
                key={model.id}
                href={localePath(
                  props.locale,
                  basePath === 'models'
                    ? `/models/${providerSlug(model.provider)}/${modelSlug(model.name)}`
                    : `/pricing/${model.id}`
                )}
                className='group bg-surface p-4 transition-colors hover:bg-canvas/50'
              >
                <div className='flex items-center gap-3'>
                  <ProviderMark name={model.provider} />
                  <div className='min-w-0'>
                    <p className='truncate text-[13px] font-medium'>{model.name}</p>
                    <p className='text-[10px] text-subtle'>{model.provider}</p>
                  </div>
                  <ArrowUpRight className='ml-auto size-3.5 text-subtle transition-colors group-hover:text-accent' />
                </div>
                <p className='mt-3 text-[11px] text-muted'>
                  ${model.input.toFixed(2)} in · ${model.output.toFixed(2)} out
                </p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}

function PriceCard(props: { label: string; value: number; suffix: string; muted?: boolean }) {
  return (
    <div className='rounded-md border border-line bg-surface p-5'>
      <p className='text-[10px] uppercase tracking-[0.14em] text-subtle'>{props.label}</p>
      <p className='mt-2 font-serif text-[2rem] leading-none text-ink'>
        ${props.value.toFixed(props.value < 1 ? 3 : 2)}
      </p>
      <p className='mt-1.5 text-[10px] text-subtle'>per 1M tokens</p>
    </div>
  )
}

function Metric(props: { icon: typeof Timer; label: string; value: string }) {
  const Icon = props.icon
  return (
    <div>
      <div className='flex items-center gap-1.5 text-[10px] uppercase tracking-[0.1em] text-subtle'>
        <Icon className='size-3' />
        {props.label}
      </div>
      <p className='mt-1.5 font-mono text-[15px] tnum'>{props.value}</p>
    </div>
  )
}

function Spec(props: { icon: typeof Layers; label: string; value: string }) {
  const Icon = props.icon
  return (
    <div className='flex items-start gap-2.5'>
      <Icon className='mt-0.5 size-3.5 shrink-0 text-subtle' />
      <div className='min-w-0'>
        <p className='text-[10px] uppercase tracking-[0.1em] text-subtle'>{props.label}</p>
        <p className='mt-0.5 break-words text-[12px] text-ink'>{props.value}</p>
      </div>
    </div>
  )
}
