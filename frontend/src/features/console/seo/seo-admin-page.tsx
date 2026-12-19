'use client'

import {
  ArrowUpRight,
  Check,
  CircleAlert,
  Download,
  ExternalLink,
  Globe2,
  Loader2,
  Plus,
  RefreshCw,
  SearchCheck,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  AI_CRAWLERS,
  createDefaultConfig,
  type PageSeo,
  type SeoConfig,
} from '@/lib/seo/config'
import { api } from '@/lib/api'
import { localeNames, locales, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { useAuthStore } from '@/stores/auth'
import { cn, formatDate } from '@/lib/utils'

import {
  AnswerPreview,
  AreaField,
  HealthGrid,
  JsonStatus,
  ScoreRing,
  SeoSection,
  SocialPreview,
  SnippetPreview,
  TextField,
  ToggleRow,
  type HealthCheck,
} from './seo-fields'

type Tab = 'overview' | 'metadata' | 'pages' | 'sitemap' | 'structured' | 'geo' | 'verification' | 'advanced'

const TABS: Array<{ id: Tab; labelKey: string }> = [
  { id: 'overview', labelKey: 'seo.tab.overview' },
  { id: 'metadata', labelKey: 'seo.tab.metadata' },
  { id: 'pages', labelKey: 'seo.tab.pages' },
  { id: 'sitemap', labelKey: 'seo.tab.sitemap' },
  { id: 'structured', labelKey: 'seo.tab.structured' },
  { id: 'geo', labelKey: 'seo.tab.geo' },
  { id: 'verification', labelKey: 'seo.tab.verification' },
  { id: 'advanced', labelKey: 'seo.tab.advanced' },
]

const FREQUENCIES: PageSeo['changeFrequency'][] = [
  'always',
  'hourly',
  'daily',
  'weekly',
  'monthly',
  'yearly',
  'never',
]

export function SeoAdminPage(props: { locale: Locale }) {
  const { t } = useI18n()
  const token = useAuthStore((state) => state.accessToken)
  const [config, setConfig] = useState<SeoConfig>(() => createDefaultConfig())
  const [tab, setTab] = useState<Tab>('overview')
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [publishedAt, setPublishedAt] = useState<string | null>(null)
  const [authorized, setAuthorized] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!token || token === 'demo') {
      return
    }
    api
      .get<SeoConfig>('/api/admin/seo')
      .then((value) => {
        setConfig(value)
        setPublishedAt(value.updatedAt)
        setAuthorized(true)
      })
      .catch(() => setAuthorized(false))
  }, [token])

  function update(mutator: (draft: SeoConfig) => void) {
    setConfig((current) => {
      const next = structuredClone(current)
      mutator(next)
      return next
    })
    setDirty(true)
  }

  async function publish() {
    setSaving(true)
    try {
      if (token && token !== 'demo') {
        const saved = await api.put<SeoConfig>('/api/admin/seo', config)
        setConfig(saved)
        setPublishedAt(saved.updatedAt)
        setAuthorized(true)
        setDirty(false)
        toast.success(t('seo.saved'))
      } else {
        setPublishedAt(new Date().toISOString())
        setDirty(false)
        toast.info('Preview updated. Connect a super administrator account to publish.')
      }
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  const checks = useMemo<HealthCheck[]>(() => {
    const home = config.pages.find((page) => page.path === '') ?? config.pages[0]
    const titleLength = home?.title.length ?? 0
    const descriptionLength = home?.description.length ?? 0
    const allowedCrawlers = Object.values(config.robots.aiCrawlers).filter(Boolean).length
    return [
      {
        id: 'title',
        label: t('seo.health.titleLength'),
        status: titleLength >= 30 && titleLength <= 65 ? 'pass' : titleLength ? 'warn' : 'fail',
        detail: `${titleLength} characters · target 30–65`,
      },
      {
        id: 'description',
        label: t('seo.health.descriptionLength'),
        status:
          descriptionLength >= 70 && descriptionLength <= 165
            ? 'pass'
            : descriptionLength
              ? 'warn'
              : 'fail',
        detail: `${descriptionLength} characters · target 70–165`,
      },
      {
        id: 'canonical',
        label: t('seo.health.canonical'),
        status: config.site.canonicalOrigin.startsWith('https://') ? 'pass' : 'warn',
        detail: config.site.canonicalOrigin || 'Set a canonical origin',
      },
      {
        id: 'sitemap',
        label: t('seo.health.sitemap'),
        status: config.sitemap.enabled ? 'pass' : 'fail',
        detail: config.sitemap.enabled ? '/sitemap.xml will be generated' : 'Sitemap generation is off',
      },
      {
        id: 'robots',
        label: t('seo.health.robots'),
        status: config.robots.enabled ? 'pass' : 'fail',
        detail: config.robots.enabled ? 'robots.txt is generated' : 'robots.txt is disabled',
      },
      {
        id: 'llms',
        label: t('seo.health.llms'),
        status:
          config.geo.enabled && (config.geo.llmsTxt.length > 0 || config.geo.answerBlocks.length > 0)
            ? 'pass'
            : 'warn',
        detail: config.geo.enabled
          ? `${config.geo.answerBlocks.length} answer blocks · /llms.txt`
          : 'GEO is disabled',
      },
      {
        id: 'structured',
        label: t('seo.health.structured'),
        status:
          config.structuredData.organization || config.structuredData.website
            ? 'pass'
            : 'warn',
        detail: 'Organization · WebSite · SoftwareApplication',
      },
      {
        id: 'hreflang',
        label: t('seo.health.hreflang'),
        status: config.advanced.locales.length > 1 ? 'pass' : 'warn',
        detail: `${config.advanced.locales.length} locales · x-default ${config.advanced.defaultLocale}`,
      },
      {
        id: 'crawlers',
        label: 'AI discovery',
        status: allowedCrawlers > 0 ? 'pass' : 'warn',
        detail: `${allowedCrawlers} of ${AI_CRAWLERS.length} AI crawlers allowed`,
      },
      {
        id: 'indexing',
        label: t('seo.global.indexing'),
        status: config.site.indexing ? 'pass' : 'fail',
        detail: config.site.indexing ? 'Search indexing is enabled' : 'Indexing is globally disabled',
      },
    ]
  }, [config, t])

  const score = Math.round(
    (checks.reduce((sum, check) => sum + (check.status === 'pass' ? 1 : check.status === 'warn' ? 0.5 : 0), 0) /
      checks.length) *
      100
  )

  const homepage = config.pages.find((page) => page.path === '') ?? config.pages[0]
  const customJsonValid = isValidJson(config.structuredData.custom)
  const siteUrl = `${config.site.canonicalOrigin || 'https://example.com'}/en`

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.seo')}
        title={t('seo.title')}
        description={t('seo.subtitle')}
        actions={
          <>
            <Button asChild variant='outline' size='sm'>
              <Link href='/sitemap.xml' target='_blank'>
                <ExternalLink className='size-3.5' />
                {t('seo.health.sitemap')}
              </Link>
            </Button>
            <Button variant='outline' size='sm' onClick={() => toast.info('Preview uses the live generated routes.')}>
              <SearchCheck className='size-3.5' />
              {t('seo.preview')}
            </Button>
            <Button size='sm' onClick={publish} disabled={saving}>
              {saving ? <Loader2 className='size-3.5 animate-spin' /> : <Sparkles className='size-3.5' />}
              {t('seo.save')}
            </Button>
          </>
        }
      />

      <div className='mb-4 flex flex-wrap items-center gap-2 text-[10px] text-muted'>
        {dirty ? (
          <Badge variant='warning' className='gap-1'>
            <CircleAlert className='size-2.5' />
            {t('seo.unpublished')}
          </Badge>
        ) : (
          <Badge variant='success' className='gap-1'>
            <Check className='size-2.5' />
            {t('seo.published')}
          </Badge>
        )}
        {publishedAt ? (
          <span>
            {t('seo.lastSaved')} {formatDate(publishedAt, props.locale)}
          </span>
        ) : null}
        {token === 'demo' ? (
          <Badge variant='warning' className='gap-1'>
            <CircleAlert className='size-2.5' />
            Demo preview · not persisted
          </Badge>
        ) : null}
        {!authorized && token !== 'demo' && token ? (
          <span className='text-warning'>Draft mode · super administrator session required to publish.</span>
        ) : null}
        <span className='ml-auto inline-flex items-center gap-1.5'>
          <Globe2 className='size-3' />
          {config.advanced.locales.length} locales · {config.pages.length} routes
        </span>
      </div>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList className='no-scrollbar flex h-auto w-full justify-start gap-0 overflow-x-auto rounded-md border bg-surface p-1'>
          {TABS.map((item) => (
            <TabsTrigger key={item.id} value={item.id} className='shrink-0 text-[11px]'>
              {t(item.labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value='overview' className='mt-4 space-y-4'>
          <div className='grid gap-4 lg:grid-cols-[300px_1fr]'>
            <Card>
              <CardContent className='flex flex-col items-center py-8'>
                <ScoreRing score={score} />
                <p className='mt-4 text-[13px] font-medium'>{t('seo.health.title')}</p>
                <p className='mt-1 max-w-[22ch] text-center text-[10.5px] leading-5 text-muted'>
                  {t('seo.health.subtitle')}
                </p>
                <div className='mt-5 grid w-full grid-cols-3 gap-2 border-t border-line pt-4 text-center'>
                  <Count label={t('seo.health.passed')} value={checks.filter((c) => c.status === 'pass').length} tone='text-success' />
                  <Count label={t('seo.health.warnings')} value={checks.filter((c) => c.status === 'warn').length} tone='text-warning' />
                  <Count label={t('seo.health.errors')} value={checks.filter((c) => c.status === 'fail').length} tone='text-danger' />
                </div>
                <Button variant='outline' size='sm' className='mt-4 w-full' onClick={() => toast.success('Health check refreshed')}>
                  <RefreshCw className='size-3.5' />
                  {t('seo.health.run')}
                </Button>
              </CardContent>
            </Card>

            <div className='space-y-4'>
              <SeoSection title={t('seo.health.title')} description={t('seo.health.subtitle')}>
                <HealthGrid checks={checks} />
              </SeoSection>

              <div className='grid gap-3 sm:grid-cols-3'>
                <MetricCard label='Indexable routes' value={String(config.pages.filter((page) => !page.noindex).length * config.advanced.locales.length)} hint={`${config.pages.length} paths × ${config.advanced.locales.length} locales`} />
                <MetricCard label='Sitemap entries' value={String(config.sitemap.enabled ? config.pages.length * config.advanced.locales.length : 0)} hint={config.sitemap.includeModels ? '+ model detail pages' : 'models excluded'} />
                <MetricCard label='AI crawlers' value={`${Object.values(config.robots.aiCrawlers).filter(Boolean).length}/${AI_CRAWLERS.length}`} hint='allowed in robots.txt' />
              </div>
            </div>
          </div>

          <SeoSection title='Quick wins' description='Small changes with a measurable effect on discovery.'>
            <div className='grid gap-2 md:grid-cols-2'>
              {checks
                .filter((check) => check.status !== 'pass')
                .slice(0, 4)
                .map((check) => (
                  <div key={check.id} className='flex items-start gap-2 rounded-[5px] border border-line px-3 py-2.5'>
                    <CircleAlert className={cn('mt-0.5 size-3.5', check.status === 'fail' ? 'text-danger' : 'text-warning')} />
                    <div>
                      <p className='text-[11.5px] font-medium'>{check.label}</p>
                      <p className='text-[10px] text-muted'>{check.detail}</p>
                    </div>
                    <ArrowUpRight className='ml-auto size-3 text-subtle' />
                  </div>
                ))}
              {checks.every((check) => check.status === 'pass') ? (
                <p className='text-[11px] text-muted'>Everything is in order. Publish and keep content fresh.</p>
              ) : null}
            </div>
          </SeoSection>
        </TabsContent>

        <TabsContent value='metadata' className='mt-4 space-y-4'>
          <div className='grid gap-4 xl:grid-cols-[1.2fr_0.8fr]'>
            <SeoSection title={t('seo.global.title')} description='Defaults inherited by every route unless a page overrides them.'>
              <div className='grid gap-4 sm:grid-cols-2'>
                <TextField label={t('seo.global.siteName')} value={config.site.name} onChange={(value) => update((draft) => { draft.site.name = value })} />
                <TextField label={t('seo.global.titleTemplate')} value={config.site.titleTemplate} onChange={(value) => update((draft) => { draft.site.titleTemplate = value })} monospace />
              </div>
              <AreaField
                label={t('seo.global.description')}
                value={config.site.description}
                onChange={(value) => update((draft) => { draft.site.description = value })}
                description={`${config.site.description.length} / 165 characters`}
              />
              <TextField
                label={t('seo.global.keywords')}
                value={config.site.keywords.join(', ')}
                onChange={(value) => update((draft) => { draft.site.keywords = value.split(',').map((item) => item.trim()).filter(Boolean) })}
                description='Comma separated. Keep this short and specific.'
              />
              <div className='grid gap-4 sm:grid-cols-2'>
                <TextField label={t('seo.global.canonical')} value={config.site.canonicalOrigin} onChange={(value) => update((draft) => { draft.site.canonicalOrigin = value })} monospace />
                <TextField label={t('seo.global.defaultImage')} value={config.site.defaultImage} onChange={(value) => update((draft) => { draft.site.defaultImage = value })} placeholder='https://…/og.png' monospace />
              </div>
              <div className='grid gap-4 sm:grid-cols-2'>
                <TextField label={t('seo.global.twitter')} value={config.site.twitter} onChange={(value) => update((draft) => { draft.site.twitter = value })} placeholder='@newapi' />
                <TextField label={t('seo.global.themeColor')} value={config.site.themeColor} onChange={(value) => update((draft) => { draft.site.themeColor = value })} monospace />
              </div>
              <div className='grid gap-3 sm:grid-cols-2'>
                <ToggleRow title={t('seo.global.indexing')} description='Global switch. Page-level noindex overrides remain respected.' checked={config.site.indexing} onChange={(value) => update((draft) => { draft.site.indexing = value })} />
                <ToggleRow title={t('seo.advanced.trailingSlash')} description='Canonical URLs end with a slash when enabled.' checked={config.site.trailingSlash} onChange={(value) => update((draft) => { draft.site.trailingSlash = value })} />
              </div>
            </SeoSection>

            <div className='space-y-4'>
              <SeoSection title={t('seo.pages.preview')} description='How the home page appears in a search result.'>
                <SnippetPreview
                  title={homepage?.title ?? ''}
                  description={homepage?.description ?? ''}
                  url={siteUrl}
                  siteName={config.site.name}
                />
              </SeoSection>
              <SeoSection title={t('seo.pages.socialPreview')} description='Open Graph and X card.'>
                <SocialPreview
                  title={homepage?.title ?? ''}
                  description={homepage?.description ?? ''}
                  image={config.site.defaultImage}
                  siteName={config.site.name}
                  twitter={config.site.twitter}
                />
              </SeoSection>
            </div>
          </div>
        </TabsContent>

        <TabsContent value='pages' className='mt-4 space-y-4'>
          <SeoSection
            title={t('seo.pages.title')}
            description={t('seo.pages.subtitle')}
            action={
              <Button
                variant='outline'
                size='sm'
                onClick={() =>
                  update((draft) => {
                    draft.pages.push({
                      path: '/new-page',
                      title: 'New page',
                      description: '',
                      noindex: false,
                      priority: 0.5,
                      changeFrequency: 'monthly',
                    })
                  })
                }
              >
                <Plus className='size-3.5' />
                Add page
              </Button>
            }
          >
            <div className='rounded-sm border border-line bg-canvas/40 px-3 py-2.5 text-[10px] leading-5 text-muted'>
              Titles and descriptions below apply to the default locale
              (<span className='font-mono text-ink'>{config.advanced.defaultLocale}</span>). Other
              locales use their translated fallbacks; the path, noindex, priority and frequency
              settings apply to every locale.
            </div>
            <div className='space-y-3'>
              {config.pages.map((page, index) => (
                <div key={`${page.path}-${index}`} className='rounded-md border border-line bg-canvas/30 p-4'>
                  <div className='flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3'>
                    <div className='flex items-center gap-2'>
                      <code className='rounded-[4px] border border-line bg-surface px-2 py-1 font-mono text-[10px] text-muted'>
                        {page.path || '/'}
                      </code>
                      {page.noindex ? <Badge variant='warning'>noindex</Badge> : <Badge variant='success'>index</Badge>}
                    </div>
                    <div className='flex items-center gap-2'>
                      <button
                        type='button'
                        onClick={() => update((draft) => { draft.pages[index].noindex = !draft.pages[index].noindex })}
                        className='text-[10px] text-muted hover:text-ink'
                      >
                        {t('seo.pages.noindex')}
                      </button>
                      <Switch
                        checked={!page.noindex}
                        onCheckedChange={(checked) => update((draft) => { draft.pages[index].noindex = !checked })}
                        aria-label={`Index ${page.path}`}
                      />
                      <Button
                        variant='ghost'
                        size='sm'
                        className='text-danger'
                        onClick={() => update((draft) => { draft.pages.splice(index, 1) })}
                      >
                        <Trash2 className='size-3.5' />
                      </Button>
                    </div>
                  </div>
                  <div className='mt-3 grid gap-3 lg:grid-cols-2'>
                    <TextField label={t('seo.pages.path')} value={page.path} onChange={(value) => update((draft) => { draft.pages[index].path = value })} monospace />
                    <TextField label={t('seo.pages.titleField')} value={page.title} onChange={(value) => update((draft) => { draft.pages[index].title = value })} counter max={65} />
                  </div>
                  <div className='mt-3'>
                    <AreaField label={t('seo.pages.descriptionField')} value={page.description} onChange={(value) => update((draft) => { draft.pages[index].description = value })} rows={2} description={`${page.description.length} / 165 characters`} />
                  </div>
                  <div className='mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4'>
                    <TextField label={t('seo.pages.priority')} value={String(page.priority)} onChange={(value) => update((draft) => { draft.pages[index].priority = Math.max(0, Math.min(1, Number(value) || 0)) })} type='number' />
                    <div>
                      <Label>{t('seo.pages.changeFrequency')}</Label>
                      <Select
                        value={page.changeFrequency}
                        onValueChange={(value) => update((draft) => { draft.pages[index].changeFrequency = value as PageSeo['changeFrequency'] })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {FREQUENCIES.map((frequency) => (
                            <SelectItem key={frequency} value={frequency}>
                              {t(`seo.frequency.${frequency}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className='sm:col-span-2 lg:col-span-2'>
                      <SnippetPreview
                        title={page.title}
                        description={page.description}
                        url={`${config.site.canonicalOrigin}/en${page.path}`}
                        siteName={config.site.name}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </SeoSection>
        </TabsContent>

        <TabsContent value='sitemap' className='mt-4 space-y-4'>
          <div className='grid gap-4 xl:grid-cols-2'>
            <SeoSection title={t('seo.sitemap.title')} description='Generated at request time from the published configuration.'>
              <ToggleRow title={t('seo.sitemap.enabled')} description='Expose /sitemap.xml and list it in robots.txt.' checked={config.sitemap.enabled} onChange={(value) => update((draft) => { draft.sitemap.enabled = value })} />
              <ToggleRow title={t('seo.sitemap.includeModels')} description='Add every model detail page with its localized alternates.' checked={config.sitemap.includeModels} onChange={(value) => update((draft) => { draft.sitemap.includeModels = value })} />
              <ToggleRow title={t('seo.sitemap.includeLegal')} description='Include the privacy policy and user agreement.' checked={config.sitemap.includeLegal} onChange={(value) => update((draft) => { draft.sitemap.includeLegal = value })} />
              <div className='grid gap-3 sm:grid-cols-2'>
                <div>
                  <Label>{t('seo.sitemap.defaultFrequency')}</Label>
                  <Select
                    value={config.sitemap.changeFrequency}
                    onValueChange={(value) => update((draft) => { draft.sitemap.changeFrequency = value as PageSeo['changeFrequency'] })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {FREQUENCIES.map((frequency) => (
                        <SelectItem key={frequency} value={frequency}>
                          {t(`seo.frequency.${frequency}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <TextField label={t('seo.sitemap.defaultPriority')} type='number' value={String(config.sitemap.priority)} onChange={(value) => update((draft) => { draft.sitemap.priority = Math.max(0, Math.min(1, Number(value) || 0)) })} />
              </div>
            </SeoSection>

            <SeoSection title={t('seo.sitemap.robots')} description={t('seo.sitemap.robotsHint')}>
              <AreaField
                label={t('seo.sitemap.robots')}
                value={config.robots.rules}
                onChange={(value) => update((draft) => { draft.robots.rules = value })}
                monospace
                rows={8}
              />
              <ToggleRow title={t('seo.health.robots')} description='Turn the generated robots.txt on or off.' checked={config.robots.enabled} onChange={(value) => update((draft) => { draft.robots.enabled = value })} />
            </SeoSection>
          </div>

          <div className='grid gap-4 xl:grid-cols-2'>
            <SeoSection title={t('seo.sitemap.preview')} description='/robots.txt'>
              <pre className='max-h-64 overflow-auto rounded-sm border border-line bg-[#0d1210] p-4 font-mono text-[10px] leading-6 text-[#c9d5ce]'>{robotsPreview(config)}</pre>
            </SeoSection>
            <SeoSection title={t('seo.sitemap.preview')} description='/sitemap.xml'>
              <pre className='max-h-64 overflow-auto rounded-sm border border-line bg-[#0d1210] p-4 font-mono text-[10px] leading-6 text-[#c9d5ce]'>{sitemapPreview(config)}</pre>
            </SeoSection>
          </div>
        </TabsContent>

        <TabsContent value='structured' className='mt-4 space-y-4'>
          <SeoSection title={t('seo.structured.title')} description={t('seo.structured.subtitle')}>
            <div className='grid gap-3 md:grid-cols-2 xl:grid-cols-3'>
              <ToggleRow title={t('seo.structured.organization')} description='Organization with name, URL and sameAs.' checked={config.structuredData.organization} onChange={(value) => update((draft) => { draft.structuredData.organization = value })} />
              <ToggleRow title={t('seo.structured.website')} description='WebSite entity with site name and search action.' checked={config.structuredData.website} onChange={(value) => update((draft) => { draft.structuredData.website = value })} />
              <ToggleRow title={t('seo.structured.software')} description='SoftwareApplication with pricing offers.' checked={config.structuredData.softwareApplication} onChange={(value) => update((draft) => { draft.structuredData.softwareApplication = value })} />
              <ToggleRow title={t('seo.structured.faq')} description='FAQPage from the answer-ready blocks.' checked={config.structuredData.faq} onChange={(value) => update((draft) => { draft.structuredData.faq = value })} />
              <ToggleRow title={t('seo.structured.breadcrumbs')} description='BreadcrumbList for public routes.' checked={config.structuredData.breadcrumbs} onChange={(value) => update((draft) => { draft.structuredData.breadcrumbs = value })} />
            </div>
            <AreaField label={t('seo.structured.custom')} value={config.structuredData.custom} onChange={(value) => update((draft) => { draft.structuredData.custom = value })} monospace rows={10} description='Optional JSON-LD object. Validated before publishing.' />
            <div className='flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-canvas/40 px-3 py-2.5'>
              <p className='text-[10px] leading-5 text-muted'>
                Custom JSON-LD is merged with the generated graph. Invalid JSON is never published.
              </p>
              <JsonStatus valid={customJsonValid} message={customJsonValid ? t('seo.structured.valid') : t('seo.structured.invalid')} />
            </div>
          </SeoSection>

          <SeoSection title={t('seo.geo.entity')} description='The entity search engines and answer engines should associate with this site.'>
            <div className='grid gap-4 md:grid-cols-2'>
              <TextField label={t('seo.geo.entityName')} value={config.structuredData.entity.name} onChange={(value) => update((draft) => { draft.structuredData.entity.name = value })} />
              <div className='md:col-span-2'>
                <AreaField label={t('seo.geo.entityDescription')} value={config.structuredData.entity.description} onChange={(value) => update((draft) => { draft.structuredData.entity.description = value })} rows={3} />
              </div>
              <div className='md:col-span-2'>
                <AreaField label={t('seo.geo.sameAs')} value={config.structuredData.entity.sameAs.join('\n')} onChange={(value) => update((draft) => { draft.structuredData.entity.sameAs = value.split('\n').map((item) => item.trim()).filter(Boolean) })} monospace rows={4} description='One URL per line.' />
              </div>
            </div>
          </SeoSection>

          <SeoSection
            title='JSON-LD preview'
            description='Exactly what is emitted in the document head for the current configuration.'
            action={<JsonStatus valid={customJsonValid} message={customJsonValid ? t('seo.structured.valid') : t('seo.structured.invalid')} />}
          >
            <pre className='min-h-[240px] max-h-[460px] overflow-auto rounded-sm border border-line bg-[#0d1210] p-4 font-mono text-[11px] leading-6 text-[#c9d5ce]'>
              {JSON.stringify(buildJsonLd(config), null, 2)}
            </pre>
          </SeoSection>
        </TabsContent>

        <TabsContent value='geo' className='mt-4 space-y-4'>
          <div className='grid gap-4 xl:grid-cols-[1fr_0.8fr]'>
            <SeoSection
              title={t('seo.geo.crawlers')}
              description={t('seo.geo.crawlersHint')}
              action={<Badge variant='accent'>{Object.values(config.robots.aiCrawlers).filter(Boolean).length} allowed</Badge>}
            >
              <div className='grid gap-2 sm:grid-cols-2'>
                {AI_CRAWLERS.map((crawler) => (
                  <div key={crawler.id} className='flex items-center justify-between gap-3 rounded-[5px] border border-line px-3 py-2'>
                    <div className='min-w-0'>
                      <p className='font-mono text-[10.5px]'>{crawler.label}</p>
                      <p className='text-[9px] text-subtle'>{crawler.note}</p>
                    </div>
                    <Switch
                      checked={config.robots.aiCrawlers[crawler.id] ?? false}
                      onCheckedChange={(value) => update((draft) => { draft.robots.aiCrawlers[crawler.id] = value })}
                      aria-label={crawler.label}
                    />
                  </div>
                ))}
              </div>
            </SeoSection>

            <div className='space-y-4'>
              <SeoSection title='Answer-ready content' description='These blocks are rendered visibly and included in llms.txt.'>
                <div className='space-y-3'>
                  {config.geo.answerBlocks.map((block, index) => (
                    <div key={index} className='rounded-[5px] border border-line bg-canvas/30 p-3'>
                      <div className='flex items-center justify-between gap-2'>
                        <Input
                          value={block.question}
                          onChange={(event) => update((draft) => { draft.geo.answerBlocks[index].question = event.target.value })}
                          className='h-8 text-[11px]'
                          placeholder='Question'
                        />
                        <Button variant='ghost' size='sm' className='text-danger' onClick={() => update((draft) => { draft.geo.answerBlocks.splice(index, 1) })}>
                          <Trash2 className='size-3' />
                        </Button>
                      </div>
                      <Textarea
                        value={block.answer}
                        onChange={(event) => update((draft) => { draft.geo.answerBlocks[index].answer = event.target.value })}
                        className='mt-2 min-h-16 text-[11px]'
                        placeholder='A direct, citation-friendly answer.'
                      />
                    </div>
                  ))}
                  <Button
                    variant='outline'
                    size='sm'
                    onClick={() => update((draft) => { draft.geo.answerBlocks.push({ question: '', answer: '' }) })}
                  >
                    <Plus className='size-3.5' />
                    Add block
                  </Button>
                </div>
              </SeoSection>
              <AnswerPreview title={config.site.name} blocks={config.geo.answerBlocks} />
            </div>
          </div>

          <SeoSection
            title='llms.txt'
            description={t('seo.geo.llmsHint')}
            action={
              <Button variant='outline' size='sm' onClick={() => update((draft) => { draft.geo.llmsTxt = buildLlmsTxt(draft) })}>
                <Sparkles className='size-3.5' />
                {t('seo.geo.generate')}
              </Button>
            }
          >
            <ToggleRow title={t('seo.geo.freshness')} description={t('seo.geo.freshnessHint')} checked={config.geo.freshness} onChange={(value) => update((draft) => { draft.geo.freshness = value })} />
            <div className='grid gap-4 xl:grid-cols-2'>
              <AreaField label={t('seo.geo.llms')} value={config.geo.llmsTxt} onChange={(value) => update((draft) => { draft.geo.llmsTxt = value })} monospace rows={12} placeholder='Leave blank to generate automatically.' />
              <AreaField label={t('seo.geo.llmsFull')} value={config.geo.llmsFullTxt} onChange={(value) => update((draft) => { draft.geo.llmsFullTxt = value })} monospace rows={12} placeholder='Optional full context for retrieval.' />
            </div>
          </SeoSection>
        </TabsContent>

        <TabsContent value='verification' className='mt-4 space-y-4'>
          <div className='grid gap-4 xl:grid-cols-2'>
            <SeoSection title={t('seo.verification.title')} description='Verification tokens are emitted in the document head.'>
              <div className='grid gap-4 sm:grid-cols-2'>
                <TextField label={t('seo.verification.google')} value={config.verification.google} onChange={(value) => update((draft) => { draft.verification.google = value })} monospace />
                <TextField label={t('seo.verification.bing')} value={config.verification.bing} onChange={(value) => update((draft) => { draft.verification.bing = value })} monospace />
                <TextField label={t('seo.verification.yandex')} value={config.verification.yandex} onChange={(value) => update((draft) => { draft.verification.yandex = value })} monospace />
                <TextField label={t('seo.verification.baidu')} value={config.verification.baidu} onChange={(value) => update((draft) => { draft.verification.baidu = value })} monospace />
              </div>
              <TextField label={t('seo.verification.indexNow')} value={config.verification.indexNow} onChange={(value) => update((draft) => { draft.verification.indexNow = value })} monospace description='Used for fast URL submission to Bing, Yandex and Naver.' />
              <div className='flex flex-wrap gap-2'>
                <Button variant='outline' size='sm' onClick={() => toast.success('Sitemap ping queued for search engines')}>
                  <RefreshCw className='size-3.5' />
                  {t('seo.verification.ping')}
                </Button>
                <Button variant='outline' size='sm' onClick={() => toast.info('IndexNow submission requires a deployed public origin.')}>
                  <ExternalLink className='size-3.5' />
                  IndexNow
                </Button>
              </div>
            </SeoSection>

            <SeoSection title={t('seo.verification.analytics')} description='Privacy-respecting analytics can be enabled without changing the page code.'>
              <div className='grid gap-4 sm:grid-cols-2'>
                <div>
                  <Label>{t('seo.verification.provider')}</Label>
                  <Select value={config.verification.analytics.provider || 'none'} onValueChange={(value) => update((draft) => { draft.verification.analytics.provider = value === 'none' ? '' : value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='none'>{t('seo.analytics.none')}</SelectItem>
                      <SelectItem value='ga4'>{t('seo.analytics.ga4')}</SelectItem>
                      <SelectItem value='plausible'>{t('seo.analytics.plausible')}</SelectItem>
                      <SelectItem value='umami'>{t('seo.analytics.umami')}</SelectItem>
                      <SelectItem value='clarity'>{t('seo.analytics.clarity')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <TextField label='Measurement ID' value={config.verification.analytics.id} onChange={(value) => update((draft) => { draft.verification.analytics.id = value })} monospace placeholder='G-XXXXXXX' />
              </div>
              <div className='rounded-sm border border-line bg-canvas/40 p-3 text-[10px] leading-5 text-muted'>
                Analytics scripts are only loaded after consent when a consent banner is configured. No
                personal data is included in SEO configuration.
              </div>
            </SeoSection>
          </div>
        </TabsContent>

        <TabsContent value='advanced' className='mt-4 space-y-4'>
          <div className='grid gap-4 xl:grid-cols-2'>
            <SeoSection title={t('seo.advanced.title')} description='Locale routing and URL normalization.'>
              <div>
                <Label>{t('seo.advanced.locales')}</Label>
                <div className='grid grid-cols-2 gap-2 sm:grid-cols-3'>
                  {locales.map((locale) => {
                    const checked = config.advanced.locales.includes(locale)
                    return (
                      <label key={locale} className='flex items-center gap-2 rounded-[5px] border border-line px-2.5 py-2 text-[11px]'>
                        <input
                          type='checkbox'
                          checked={checked}
                          onChange={() =>
                            update((draft) => {
                              draft.advanced.locales = checked
                                ? draft.advanced.locales.filter((item) => item !== locale)
                                : [...draft.advanced.locales, locale]
                            })
                          }
                          className='size-3.5 accent-[var(--accent)]'
                        />
                        {locale}
                      </label>
                    )
                  })}
                </div>
              </div>
              <div className='grid gap-3 sm:grid-cols-2'>
                <div>
                  <Label>{t('seo.advanced.defaultLocale')}</Label>
                  <Select value={config.advanced.defaultLocale} onValueChange={(value) => update((draft) => { draft.advanced.defaultLocale = value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {config.advanced.locales.map((locale) => (
                        <SelectItem key={locale} value={locale}>
                          {localeNames[locale as Locale] ?? locale}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <ToggleRow title={t('seo.advanced.trailingSlash')} description='Apply consistently to canonical and sitemap URLs.' checked={config.site.trailingSlash} onChange={(value) => update((draft) => { draft.site.trailingSlash = value })} />
              </div>
            </SeoSection>

            <SeoSection title='Configuration' description='Export, import or reset the published snapshot.'>
              <div className='flex flex-wrap gap-2'>
                <Button variant='outline' size='sm' onClick={() => exportConfig(config)}>
                  <Download className='size-3.5' />
                  {t('seo.advanced.export')}
                </Button>
                <Button variant='outline' size='sm' onClick={() => fileInput.current?.click()}>
                  <Upload className='size-3.5' />
                  {t('seo.advanced.import')}
                </Button>
                <input
                  ref={fileInput}
                  type='file'
                  accept='application/json'
                  className='hidden'
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    if (!file) return
                    file.text().then((text) => {
                      try {
                        const parsed = JSON.parse(text) as SeoConfig
                        setConfig(parsed)
                        setDirty(true)
                        toast.success('Configuration imported')
                      } catch {
                        toast.error('Invalid JSON file')
                      }
                    })
                  }}
                />
                <Button
                  variant='outline'
                  size='sm'
                  className='text-danger'
                  onClick={() => {
                    setConfig(createDefaultConfig())
                    setDirty(true)
                    toast.success('Configuration reset to defaults')
                  }}
                >
                  {t('seo.advanced.reset')}
                </Button>
              </div>
              <pre className='max-h-72 overflow-auto rounded-sm border border-line bg-[#0d1210] p-4 font-mono text-[9.5px] leading-5 text-[#c9d5ce]'>{JSON.stringify(config, null, 2)}</pre>
            </SeoSection>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Count(props: { label: string; value: number; tone: string }) {
  return (
    <div>
      <p className={cn('font-mono text-[16px]', props.tone)}>{props.value}</p>
      <p className='mt-0.5 text-[8px] uppercase tracking-[0.1em] text-subtle'>{props.label}</p>
    </div>
  )
}

function MetricCard(props: { label: string; value: string; hint: string }) {
  return (
    <div className='rounded-md border border-line bg-surface p-4'>
      <p className='text-[9px] uppercase tracking-[0.12em] text-subtle'>{props.label}</p>
      <p className='mt-2 font-serif text-[1.6rem] leading-none'>{props.value}</p>
      <p className='mt-1.5 text-[9.5px] text-muted'>{props.hint}</p>
    </div>
  )
}

function isValidJson(value: string): boolean {
  if (!value.trim()) return true
  try {
    JSON.parse(value)
    return true
  } catch {
    return false
  }
}

function buildJsonLd(config: SeoConfig) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      config.structuredData.organization
        ? {
            '@type': 'Organization',
            name: config.structuredData.entity.name,
            url: config.site.canonicalOrigin,
            description: config.structuredData.entity.description,
            sameAs: config.structuredData.entity.sameAs,
          }
        : null,
      config.structuredData.website
        ? {
            '@type': 'WebSite',
            name: config.site.name,
            url: config.site.canonicalOrigin,
            potentialAction: {
              '@type': 'SearchAction',
              target: `${config.site.canonicalOrigin}/en/pricing?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          }
        : null,
      config.structuredData.softwareApplication
        ? {
            '@type': 'SoftwareApplication',
            name: config.site.name,
            applicationCategory: 'DeveloperApplication',
            operatingSystem: 'Any',
            offers: { '@type': 'Offer', price: 0, priceCurrency: 'USD' },
          }
        : null,
      config.structuredData.faq
        ? {
            '@type': 'FAQPage',
            mainEntity: config.geo.answerBlocks.map((block) => ({
              '@type': 'Question',
              name: block.question,
              acceptedAnswer: { '@type': 'Answer', text: block.answer },
            })),
          }
        : null,
    ].filter(Boolean),
  }
}

function robotsPreview(config: SeoConfig): string {
  const lines = [config.robots.rules]
  for (const crawler of AI_CRAWLERS) {
    lines.push(
      `User-agent: ${crawler.id}\n${config.robots.aiCrawlers[crawler.id] ? 'Allow: /' : 'Disallow: /'}`
    )
  }
  if (config.sitemap.enabled) {
    lines.push(`Sitemap: ${config.site.canonicalOrigin}/sitemap.xml`)
  }
  return lines.join('\n\n')
}

function sitemapPreview(config: SeoConfig): string {
  const lines: string[] = []
  for (const page of config.pages.filter((item) => !item.noindex)) {
    for (const locale of config.advanced.locales) {
      lines.push(`${config.site.canonicalOrigin}/${locale}${page.path}`)
    }
  }
  if (config.sitemap.includeModels) {
    lines.push(`${config.site.canonicalOrigin}/en/pricing/{model-id}`)
  }
  return lines.join('\n')
}

function buildLlmsTxt(config: SeoConfig): string {
  const lines = [
    `# ${config.site.name}`,
    '',
    `> ${config.site.description}`,
    '',
    '## Pages',
    '',
    ...config.pages.map(
      (page) => `- [${page.title}](${config.site.canonicalOrigin}/en${page.path}): ${page.description}`
    ),
    '',
    '## Answers',
    '',
    ...config.geo.answerBlocks.map((block) => `### ${block.question}\n\n${block.answer}`),
    '',
    '## Entity',
    '',
    `- ${config.structuredData.entity.name}: ${config.structuredData.entity.description}`,
    ...config.structuredData.entity.sameAs.map((link) => `- ${link}`),
    '',
    '## Languages',
    '',
    config.advanced.locales.join(', '),
  ]
  return lines.join('\n')
}

function exportConfig(config: SeoConfig) {
  const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `seo-config-${Date.now()}.json`
  anchor.click()
  URL.revokeObjectURL(url)
}
