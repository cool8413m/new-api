import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ModelDetail } from '@/features/pricing/model-detail'
import { isLocale, type Locale } from '@/i18n/config'
import { modelSlug, providerSlug } from '@/lib/model-path'
import {
  getPublicModelDocs,
  getPublicModelProtocols,
  getPublicPricing,
} from '@/lib/public-data'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

function findModel(
  models: Awaited<ReturnType<typeof getPublicPricing>>,
  slug: string[]
) {
  if (slug.length >= 2) {
    const [provider, modelId] = slug
    return models.find(
      (item) =>
        providerSlug(item.provider) === provider && modelSlug(item.name) === modelId
    )
  }
  if (slug.length === 1) {
    const modelId = slug[0]
    return models.find(
      (item) => item.id === modelId || modelSlug(item.name) === modelId
    )
  }
  return undefined
}

export async function generateMetadata(props: {
  params: Promise<{ locale: string; slug: string[] }>
}): Promise<Metadata> {
  const { locale, slug } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const [models, docs] = await Promise.all([
    getPublicPricing({ fallback: false }),
    getPublicModelDocs(safe),
  ])
  const model = findModel(models, slug)
  if (!model) return { title: 'Model not found' }
  const doc = docs[model.name]
  const title = doc?.seo_title?.trim() || `${model.name} · model details`
  const description = doc?.seo_description?.trim() || model.description
  const keywords = doc?.seo_keywords
    ? doc.seo_keywords
        .split(/[,，]/)
        .map((item) => item.trim())
        .filter(Boolean)
    : undefined
  return {
    title,
    description,
    keywords,
    alternates: {
      canonical: `/${safe}/models/${providerSlug(model.provider)}/${modelSlug(model.name)}`,
    },
    openGraph: {
      title,
      description,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  }
}

export default async function Page(props: {
  params: Promise<{ locale: string; slug: string[] }>
}) {
  const { locale, slug } = await props.params
  if (!isLocale(locale)) notFound()
  const [models, docs, seoConfig] = await Promise.all([
    getPublicPricing({ fallback: false }),
    getPublicModelDocs(locale),
    readSeoConfig(),
  ])
  const model = findModel(models, slug)
  if (!model) notFound()
  const doc = docs[model.name]
  const modelWithDoc = doc ? { ...model, doc } : model
  const protocols = await getPublicModelProtocols(model.name)

  const related = models
    .filter((item) => item.id !== model.id && item.provider === model.provider)
    .slice(0, 3)
  const fallbackRelated = models.filter((item) => item.id !== model.id).slice(0, 3)

  return (
    <ModelDetail
      locale={locale}
      model={modelWithDoc}
      related={related.length ? related : fallbackRelated}
      basePath='models'
      origin={siteOrigin(seoConfig)}
      protocols={protocols}
    />
  )
}
