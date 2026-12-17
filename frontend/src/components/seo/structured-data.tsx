import 'server-only'

import { toBcp47, type Locale } from '@/i18n/config'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

export async function StructuredData(props: { locale: Locale; siteName?: string }) {
  const config = await readSeoConfig()
  const { structuredData, geo, site } = config
  const origin = siteOrigin(config)
  const siteName = props.siteName?.trim() || site.name
  const graph: Array<Record<string, unknown>> = []

  if (structuredData.organization) {
    graph.push({
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: structuredData.entity.name,
      url: origin,
      description: structuredData.entity.description,
      sameAs: structuredData.entity.sameAs,
    })
  }

  if (structuredData.website) {
    graph.push({
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      name: siteName,
      url: origin,
      inLanguage: toBcp47(props.locale),
      publisher: { '@id': `${origin}/#organization` },
      potentialAction: {
        '@type': 'SearchAction',
        target: `${origin}/${props.locale}/pricing?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    })
  }

  if (structuredData.softwareApplication) {
    graph.push({
      '@type': 'SoftwareApplication',
      name: siteName,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Any',
      description: site.description,
      offers: {
        '@type': 'Offer',
        price: 0,
        priceCurrency: 'USD',
        availability: 'https://schema.org/OnlineOnly',
      },
    })
  }

  if (structuredData.faq && geo.answerBlocks.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: geo.answerBlocks.map((block) => ({
        '@type': 'Question',
        name: block.question,
        acceptedAnswer: { '@type': 'Answer', text: block.answer },
      })),
    })
  }

  if (structuredData.breadcrumbs) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: siteName,
          item: `${origin}/${props.locale}`,
        },
      ],
    })
  }

  if (structuredData.custom.trim()) {
    try {
      const custom = JSON.parse(structuredData.custom) as Record<string, unknown>
      graph.push(custom)
    } catch {
      // Invalid custom JSON-LD is ignored until the administrator fixes it.
    }
  }

  if (graph.length === 0) return null

  const payload =
    graph.length === 1
      ? { '@context': 'https://schema.org', ...graph[0] }
      : { '@context': 'https://schema.org', '@graph': graph }

  return (
    <script
      type='application/ld+json'
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload) }}
    />
  )
}
