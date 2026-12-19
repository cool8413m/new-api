export const AI_CRAWLERS = [
  { id: 'GPTBot', label: 'GPTBot', note: 'OpenAI training crawler' },
  { id: 'OAI-SearchBot', label: 'OAI-SearchBot', note: 'OpenAI search index' },
  { id: 'ChatGPT-User', label: 'ChatGPT-User', note: 'On-demand retrieval' },
  { id: 'ClaudeBot', label: 'ClaudeBot', note: 'Anthropic crawler' },
  { id: 'PerplexityBot', label: 'PerplexityBot', note: 'Perplexity index' },
  { id: 'Google-Extended', label: 'Google-Extended', note: 'Gemini training / grounding' },
  { id: 'Applebot-Extended', label: 'Applebot-Extended', note: 'Apple Intelligence' },
  { id: 'CCBot', label: 'CCBot', note: 'Common Crawl corpus' },
  { id: 'Bytespider', label: 'Bytespider', note: 'ByteDance crawler' },
  { id: 'Amazonbot', label: 'Amazonbot', note: 'Amazon search and Alexa' },
  { id: 'Meta-ExternalAgent', label: 'Meta-ExternalAgent', note: 'Meta AI crawler' },
  { id: 'cohere-ai', label: 'cohere-ai', note: 'Cohere retrieval' },
] as const

export type PageSeo = {
  path: string
  title: string
  description: string
  noindex: boolean
  priority: number
  changeFrequency: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'
}

export type AnswerBlock = {
  question: string
  answer: string
}

export type SeoConfig = {
  version: 1
  updatedAt: string
  site: {
    name: string
    titleTemplate: string
    description: string
    keywords: string[]
    canonicalOrigin: string
    defaultImage: string
    twitter: string
    themeColor: string
    primaryLocale: string
    indexing: boolean
    trailingSlash: boolean
  }
  pages: PageSeo[]
  robots: {
    enabled: boolean
    rules: string
    aiCrawlers: Record<string, boolean>
  }
  sitemap: {
    enabled: boolean
    includeModels: boolean
    includeLegal: boolean
    changeFrequency: PageSeo['changeFrequency']
    priority: number
  }
  structuredData: {
    organization: boolean
    website: boolean
    softwareApplication: boolean
    faq: boolean
    breadcrumbs: boolean
    custom: string
    entity: {
      name: string
      description: string
      sameAs: string[]
    }
  }
  geo: {
    enabled: boolean
    llmsTxt: string
    llmsFullTxt: string
    freshness: boolean
    answerBlocks: AnswerBlock[]
  }
  verification: {
    google: string
    bing: string
    yandex: string
    baidu: string
    indexNow: string
    analytics: {
      provider: string
      id: string
    }
  }
  advanced: {
    locales: string[]
    defaultLocale: string
  }
}

const PAGES: Array<Omit<PageSeo, 'noindex'>> = [
  {
    path: '',
    title: 'New API — One gateway for every model',
    description:
      'A production-grade AI gateway with unified billing, routing, observability and access control for every major model provider.',
    priority: 1,
    changeFrequency: 'weekly',
  },
  {
    path: '/models',
    title: 'Models - available through the gateway',
    description:
      'Every model currently available through this gateway. Copy the model ID and use it in API requests.',
    priority: 0.9,
    changeFrequency: 'daily',
  },
  {
    path: '/pricing',
    title: 'Pricing — live model rates',
    description:
      'Live rates from the gateway. Filter by provider, group or capability and see exactly how a request is priced.',
    priority: 0.9,
    changeFrequency: 'daily',
  },
  {
    path: '/rankings',
    title: 'Model rankings — usage and momentum',
    description:
      'Usage, share and momentum across the gateway. Updated continuously and normalized for comparability.',
    priority: 0.8,
    changeFrequency: 'daily',
  },
  {
    path: '/about',
    title: 'About New API',
    description:
      'An open, self-hostable control plane for teams that treat AI infrastructure as a product surface.',
    priority: 0.6,
    changeFrequency: 'monthly',
  },
  {
    path: '/docs',
    title: 'Docs — integrate this gateway',
    description:
      'Authentication, OpenAI-compatible endpoints, streaming, errors and provider setup for this deployment.',
    priority: 0.8,
    changeFrequency: 'weekly',
  },
  {
    path: '/privacy-policy',
    title: 'Privacy Policy',
    description: 'How this deployment collects, uses and retains information.',
    priority: 0.3,
    changeFrequency: 'yearly',
  },
  {
    path: '/user-agreement',
    title: 'User Agreement',
    description: 'The terms that govern use of this deployment.',
    priority: 0.3,
    changeFrequency: 'yearly',
  },
]

export function createDefaultConfig(): SeoConfig {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    site: {
      name: 'New API',
      titleTemplate: '%s · New API',
      description:
        'A production-grade AI gateway with unified billing, routing, observability and access control for every major model provider.',
      keywords: [
        'AI gateway',
        'LLM API',
        'model routing',
        'API proxy',
        'AI infrastructure',
      ],
      canonicalOrigin:
        process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001',
      defaultImage: '',
      twitter: '@newapi',
      themeColor: '#0f5c4d',
      primaryLocale: 'en',
      indexing: true,
      trailingSlash: false,
    },
    pages: PAGES.map((page) => ({ ...page, noindex: false })),
    robots: {
      enabled: true,
      rules: [
        'User-agent: *',
        'Allow: /',
        'Disallow: /console',
        'Disallow: /api/',
        'Disallow: /sign-in',
        'Disallow: /sign-up',
      ].join('\n'),
      aiCrawlers: {
        GPTBot: false,
        'OAI-SearchBot': true,
        'ChatGPT-User': true,
        ClaudeBot: true,
        PerplexityBot: true,
        'Google-Extended': true,
        'Applebot-Extended': true,
        CCBot: false,
        Bytespider: false,
        Amazonbot: true,
        'Meta-ExternalAgent': false,
        'cohere-ai': true,
      },
    },
    sitemap: {
      enabled: true,
      includeModels: true,
      includeLegal: true,
      changeFrequency: 'weekly',
      priority: 0.7,
    },
    structuredData: {
      organization: true,
      website: true,
      softwareApplication: true,
      faq: true,
      breadcrumbs: true,
      custom: '',
      entity: {
        name: 'New API',
        description:
          'Open-source AI gateway with unified billing, routing, observability and access control.',
        sameAs: [
          'https://github.com/QuantumNous/new-api',
          'https://docs.newapi.pro',
        ],
      },
    },
    geo: {
      enabled: true,
      llmsTxt: '',
      llmsFullTxt: '',
      freshness: true,
      answerBlocks: [
        {
          question: 'What is New API?',
          answer:
            'New API is an open-source AI gateway that puts every major model provider behind one OpenAI-compatible API, with unified billing, routing, observability and access control.',
        },
        {
          question: 'Does New API support self-hosting?',
          answer:
            'Yes. The gateway, console and database run on your infrastructure. SQLite, MySQL and PostgreSQL are supported.',
        },
      ],
    },
    verification: {
      google: '',
      bing: '',
      yandex: '',
      baidu: '',
      indexNow: '',
      analytics: { provider: '', id: '' },
    },
    advanced: {
      locales: ['en', 'zh-CN', 'zh-TW', 'fr', 'ja', 'ru', 'vi'],
      defaultLocale: 'en',
    },
  }
}

export function mergeSeoConfig(base: SeoConfig, value: unknown): SeoConfig {
  if (!value || typeof value !== 'object') return base
  const input = value as Partial<SeoConfig>
  const merged: SeoConfig = {
    ...base,
    ...input,
    site: { ...base.site, ...(input.site ?? {}) },
    robots: {
      ...base.robots,
      ...(input.robots ?? {}),
      aiCrawlers: {
        ...base.robots.aiCrawlers,
        ...(input.robots?.aiCrawlers ?? {}),
      },
    },
    sitemap: { ...base.sitemap, ...(input.sitemap ?? {}) },
    structuredData: {
      ...base.structuredData,
      ...(input.structuredData ?? {}),
      entity: {
        ...base.structuredData.entity,
        ...(input.structuredData?.entity ?? {}),
      },
    },
    geo: {
      ...base.geo,
      ...(input.geo ?? {}),
      answerBlocks: input.geo?.answerBlocks ?? base.geo.answerBlocks,
    },
    verification: {
      ...base.verification,
      ...(input.verification ?? {}),
      analytics: {
        ...base.verification.analytics,
        ...(input.verification?.analytics ?? {}),
      },
    },
    advanced: { ...base.advanced, ...(input.advanced ?? {}) },
    pages: Array.isArray(input.pages) && input.pages.length ? input.pages : base.pages,
  }
  return merged
}
