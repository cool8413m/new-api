import type { MetadataRoute } from 'next'

import {
  DEFAULT_DOC_SLUG,
  docPath,
  getDocsPages,
} from '@/features/docs/docs-content'
import { modelSlug, providerSlug } from '@/lib/model-path'
import { getPublicPricing } from '@/lib/public-data'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const config = await readSeoConfig()
  if (!config.sitemap.enabled) return []

  const origin = siteOrigin(config)
  const locales = config.advanced.locales.length
    ? config.advanced.locales
    : ['en']
  const now = new Date()

  const entries: MetadataRoute.Sitemap = []
  const languageAlternates = Object.fromEntries(
    locales.map((locale) => [locale, `${origin}/${locale}`])
  )

  for (const page of config.pages) {
    if (page.noindex) continue
    if (
      !config.sitemap.includeLegal &&
      (page.path === '/privacy-policy' || page.path === '/user-agreement')
    ) {
      continue
    }
    for (const locale of locales) {
      entries.push({
        url: `${origin}/${locale}${page.path}`,
        lastModified: now,
        changeFrequency: page.changeFrequency,
        priority: page.priority,
        alternates: { languages: languageAlternates },
      })
    }
  }

  const docsConfig = config.pages.find((page) => page.path === '/docs')
  if (docsConfig && !docsConfig.noindex) {
    const docPages = getDocsPages('en')
      .filter((page) => page.slug !== DEFAULT_DOC_SLUG)
      .map((page) => docPath(page.slug))
    const docAlternates = (path: string) =>
      Object.fromEntries(locales.map((item) => [item, `${origin}/${item}${path}`]))
    for (const locale of locales) {
      for (const docsPath of docPages) {
        entries.push({
          url: `${origin}/${locale}${docsPath}`,
          lastModified: now,
          changeFrequency: docsConfig.changeFrequency,
          priority: Math.min(0.75, docsConfig.priority),
          alternates: { languages: docAlternates(docsPath) },
        })
      }
    }
  }

  if (config.sitemap.includeModels) {
    const models = await getPublicPricing()
    for (const model of models) {
      for (const locale of locales) {
        entries.push({
          url: `${origin}/${locale}/pricing/${model.id}`,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: Math.min(0.8, config.sitemap.priority),
          alternates: {
            languages: Object.fromEntries(
              locales.map((item) => [
                item,
                `${origin}/${item}/pricing/${model.id}`,
              ])
            ),
          },
        })
        const modelPath = `${providerSlug(model.provider)}/${modelSlug(model.name)}`
        entries.push({
          url: `${origin}/${locale}/models/${modelPath}`,
          lastModified: now,
          changeFrequency: 'weekly',
          priority: Math.min(0.85, config.sitemap.priority),
          alternates: {
            languages: Object.fromEntries(
              locales.map((item) => [
                item,
                `${origin}/${item}/models/${modelPath}`,
              ])
            ),
          },
        })
      }
    }
  }

  return entries
}
