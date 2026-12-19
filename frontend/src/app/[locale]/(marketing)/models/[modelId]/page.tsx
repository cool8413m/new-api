import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { ModelDetail } from '@/features/pricing/model-detail'
import { isLocale, type Locale } from '@/i18n/config'
import { getPublicModelDocs, getPublicPricing } from '@/lib/public-data'

export async function generateMetadata(props: {
  params: Promise<{ locale: string; modelId: string }>
}): Promise<Metadata> {
  const { locale, modelId } = await props.params
  const safe: Locale = isLocale(locale) ? locale : 'en'
  const [models, docs] = await Promise.all([
    getPublicPricing({ fallback: false }),
    getPublicModelDocs(),
  ])
  const model = models.find((item) => item.id === modelId)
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
    alternates: { canonical: `/${safe}/models/${model.id}` },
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
  params: Promise<{ locale: string; modelId: string }>
}) {
  const { locale, modelId } = await props.params
  if (!isLocale(locale)) notFound()
  const [models, docs] = await Promise.all([
    getPublicPricing({ fallback: false }),
    getPublicModelDocs(),
  ])
  const model = models.find((item) => item.id === modelId)
  if (!model) notFound()
  const doc = docs[model.name]
  const modelWithDoc = doc ? { ...model, doc } : model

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
    />
  )
}
