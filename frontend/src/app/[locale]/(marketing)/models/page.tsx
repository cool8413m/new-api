import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ModelsCatalogPage } from '@/features/models/models-catalog-page'
import { isLocale, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import {
  getPublicModelDocs,
  getPublicModelProtocols,
  getPublicPricing,
} from '@/lib/public-data'
import { pageMetadata } from '@/lib/seo/page-metadata'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const messages = getMessages(safe)
  return pageMetadata({
    locale: safe,
    path: '/models',
    fallbackTitle: `${messages['nav.models']} · ${messages['models.title']} ${messages['models.accent']}`,
    fallbackDescription: messages['models.subtitle'],
  })
}

export default async function Page(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()
  const [models, seoConfig, docs] = await Promise.all([
    getPublicPricing({ fallback: false }),
    readSeoConfig(),
    getPublicModelDocs(locale),
  ])
  const enrichedModels = await Promise.all(
    models.map(async (model) => {
      const protocols = await getPublicModelProtocols(model.name)
      const endpoints =
        protocols?.task_model && protocols.protocols.length > 0
          ? Array.from(
              new Set(protocols.protocols.map((protocol) => protocol.protocol))
            )
          : model.endpoints
      const doc = docs[model.name]
      return {
        ...model,
        description:
          model.description || doc?.seo_description || doc?.geo_summary || '',
        doc,
        endpoints,
      }
    })
  )
  return (
    <ModelsCatalogPage
      locale={locale}
      models={enrichedModels}
      origin={siteOrigin(seoConfig)}
    />
  )
}
