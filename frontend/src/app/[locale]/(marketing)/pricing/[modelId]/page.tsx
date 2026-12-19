import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ModelDetail } from '@/features/pricing/model-detail'
import { isLocale, type Locale } from '@/i18n/config'
import { getPublicModelProtocols, getPublicPricing } from '@/lib/public-data'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

export async function generateMetadata(props: {
  params: Promise<{ locale: string; modelId: string }>
}): Promise<Metadata> {
  const { locale, modelId } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const models = await getPublicPricing()
  const model = models.find((item) => item.id === modelId)
  if (!model) return { title: 'Model not found' }
  return {
    title: `${model.name} pricing`,
    description: model.description,
    alternates: { canonical: `/${safe}/pricing/${model.id}` },
    openGraph: {
      title: `${model.name} — pricing and performance`,
      description: model.description,
      type: 'website',
    },
  }
}

export default async function Page(props: {
  params: Promise<{ locale: string; modelId: string }>
}) {
  const { locale, modelId } = await props.params
  if (!isLocale(locale)) notFound()
  const [models, seoConfig] = await Promise.all([
    getPublicPricing(),
    readSeoConfig(),
  ])
  const model = models.find((item) => item.id === modelId)
  if (!model) notFound()
  const protocols = await getPublicModelProtocols(model.name)

  const related = models
    .filter((item) => item.id !== model.id && item.provider === model.provider)
    .slice(0, 3)
  const fallbackRelated = models.filter((item) => item.id !== model.id).slice(0, 3)

  return (
    <ModelDetail
      locale={locale}
      model={model}
      related={related.length ? related : fallbackRelated}
      origin={siteOrigin(seoConfig)}
      protocols={protocols}
    />
  )
}
