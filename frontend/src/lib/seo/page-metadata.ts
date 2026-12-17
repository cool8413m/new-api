import 'server-only'

import type { Metadata } from 'next'

import { toBcp47, type Locale } from '@/i18n/config'
import { getPublicStatus } from '@/lib/public-data'
import { effectiveSiteName } from './brand'
import { readSeoConfig, siteOrigin } from './store'

export async function pageMetadata(props: {
  locale: Locale
  path: string
  fallbackTitle: string
  fallbackDescription: string
  type?: 'website' | 'article'
}): Promise<Metadata> {
  const config = await readSeoConfig()
  const status = await getPublicStatus()
  const siteName = effectiveSiteName(config, status.systemName)
  const page = config.pages.find((item) => item.path === props.path)
  const useOverride = props.locale === config.advanced.defaultLocale
  const title = (
    useOverride && page?.title?.trim() ? page.title : props.fallbackTitle
  ).replaceAll('New API', siteName)
  const description = (
    useOverride && page?.description?.trim()
      ? page.description
      : props.fallbackDescription
  ).replaceAll('New API', siteName)
  const origin = siteOrigin(config)
  const canonicalPath = `/${props.locale}${props.path}`
  const languages = Object.fromEntries(
    config.advanced.locales.map((locale) => [
      toBcp47(locale as Locale),
      `/${locale}${props.path}`,
    ])
  )

  const indexed = config.site.indexing && !page?.noindex

  return {
    title,
    description,
    alternates: {
      canonical: canonicalPath,
      languages,
    },
    robots: indexed
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type: props.type ?? 'website',
      title,
      description,
      url: `${origin}${canonicalPath}`,
      siteName,
      images: config.site.defaultImage
        ? [{ url: config.site.defaultImage }]
        : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      site: config.site.twitter || undefined,
      title,
      description,
      images: config.site.defaultImage ? [config.site.defaultImage] : undefined,
    },
  }
}
