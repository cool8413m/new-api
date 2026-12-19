import { notFound } from 'next/navigation'

import { localePath, toBcp47, type Locale } from '@/i18n/config'
import {
  getPublicErrorCatalog,
  getPublicPricing,
  getPublicStatus,
} from '@/lib/public-data'
import { effectiveSiteName } from '@/lib/seo/brand'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

import {
  docPath,
  docsLocaleFor,
  flattenDocText,
  getDocsPages,
  interpolateDocPage,
  normalizeDocSlug,
  type DocErrorCatalogItem,
  type DocVariables,
  type DocsNavPage,
  type DocsSearchEntry,
} from './docs-content'
import { fallbackErrorCatalog } from './docs-errors'
import { DocsView } from './docs-view'

export async function DocsPage(props: { locale: Locale; slug?: string[] }) {
  const slug = normalizeDocSlug(props.slug)
  const [status, models, config, errorCatalogSource] = await Promise.all([
    getPublicStatus(),
    getPublicPricing(),
    readSeoConfig(),
    getPublicErrorCatalog(),
  ])
  const errorCatalog: DocErrorCatalogItem[] =
    errorCatalogSource.length > 0
      ? errorCatalogSource.map((item) => ({
          code: item.code,
          category: item.category,
          retryable: item.retryable,
          http_status: item.http_status,
          message:
            item.messages[props.locale] ?? item.messages.en ?? item.code,
        }))
      : fallbackErrorCatalog(props.locale)
  const origin = siteOrigin(config)
  const brandName = effectiveSiteName(config, status.systemName)
  const exampleModel =
    models.find((model) =>
      model.endpoints.some((endpoint) =>
        ['chat', 'openai', 'openai-response', 'responses'].includes(endpoint)
      )
    )?.name ??
    models[0]?.name ??
    'gpt-4o'
  const variables: DocVariables = {
    origin,
    model: exampleModel,
    brand: brandName,
    modelCount: String(models.length),
  }

  const pages = getDocsPages(props.locale).map((page) =>
    interpolateDocPage(page, variables)
  )
  const page = pages.find((item) => item.slug === slug)
  if (!page) notFound()

  const navPages: DocsNavPage[] = pages.map((item) => ({
    slug: item.slug,
    group: item.group,
    title: item.title,
    description: item.description,
  }))
  const searchEntries: DocsSearchEntry[] = pages.map((item) => ({
    slug: item.slug,
    group: item.group,
    title: item.title,
    description: item.description,
    text: [
      flattenDocText(item),
      item.slug === 'api/errors'
        ? errorCatalog
            .map((entry) => `${entry.code} ${entry.message}`)
            .join(' ')
        : '',
    ]
      .filter(Boolean)
      .join(' '),
  }))
  const canonicalPath = localePath(props.locale, docPath(page.slug))
  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    headline: page.title,
    description: page.description,
    inLanguage: toBcp47(props.locale),
    url: `${origin}${canonicalPath}`,
    mainEntityOfPage: `${origin}${canonicalPath}`,
    isPartOf: {
      '@type': 'WebSite',
      name: brandName,
      url: origin,
    },
  }

  return (
    <>
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleLd) }}
      />
      <DocsView
        key={page.slug}
        locale={props.locale}
        page={page}
        pages={navPages}
        searchEntries={searchEntries}
        origin={origin}
        brandName={brandName}
        model={exampleModel}
        modelCount={models.length}
        errorCatalog={errorCatalog}
        upstreamDocsUrl={status.docsLink}
        showFallbackNotice={
          props.locale !== 'en' && docsLocaleFor(props.locale) === 'en'
        }
      />
    </>
  )
}
