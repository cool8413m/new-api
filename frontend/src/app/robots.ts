import type { MetadataRoute } from 'next'

import { AI_CRAWLERS } from '@/lib/seo/config'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

export const dynamic = 'force-dynamic'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const config = await readSeoConfig()
  const origin = siteOrigin(config)

  const rules: MetadataRoute.Robots['rules'] = [
    {
      userAgent: '*',
      allow: '/',
      disallow: ['/console', '/api/', '/sign-in', '/sign-up'],
    },
  ]

  if (config.robots.enabled) {
    for (const crawler of AI_CRAWLERS) {
      const allowed = config.robots.aiCrawlers[crawler.id] ?? false
      rules.push(
        allowed
          ? { userAgent: crawler.id, allow: '/' }
          : { userAgent: crawler.id, disallow: '/' }
      )
    }
  }

  return {
    rules,
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  }
}
