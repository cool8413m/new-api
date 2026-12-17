import type { MetadataRoute } from 'next'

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
      }
    }
  }

  return entries
}
