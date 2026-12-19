import { modelSlug, providerSlug } from '@/lib/model-path'
import { getPublicModelDocs, getPublicPricing } from '@/lib/public-data'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

export const dynamic = 'force-dynamic'

export async function GET() {
  const config = await readSeoConfig()
  if (config.geo.llmsFullTxt.trim()) {
    return new Response(config.geo.llmsFullTxt, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }

  const origin = siteOrigin(config)
  const [models, docs] = await Promise.all([getPublicPricing(), getPublicModelDocs()])
  const lines: string[] = []

  lines.push(`# ${config.site.name} — full context`)
  lines.push('')
  lines.push(config.site.description)
  lines.push('')
  lines.push('## What this site is')
  lines.push('')
  lines.push(config.geo.answerBlocks.map((block) => `### ${block.question}\n\n${block.answer}`).join('\n\n'))
  lines.push('')
  lines.push('## Pages')
  lines.push('')
  for (const page of config.pages.filter((item) => !item.noindex)) {
    lines.push(`### ${page.title}`)
    lines.push('')
    lines.push(`URL: ${origin}/en${page.path}`)
    lines.push('')
    lines.push(page.description)
    lines.push('')
  }
  lines.push('## Model catalog')
  lines.push('')
  for (const model of models) {
    const doc = docs[model.name]
    lines.push(`### ${model.name}`)
    lines.push('')
    lines.push(`URL: ${origin}/en/models/${providerSlug(model.provider)}/${modelSlug(model.name)}`)
    lines.push('')
    lines.push(`Provider: ${model.provider}`)
    lines.push('')
    lines.push(
      `Price: $${model.input.toFixed(2)} per 1M input tokens, $${model.output.toFixed(2)} per 1M output tokens, $${model.cache.toFixed(3)} per 1M cached tokens.`
    )
    lines.push('')
    lines.push(`Context: ${model.context}. Endpoints: ${model.endpoints.join(', ')}.`)
    lines.push('')
    lines.push(doc?.seo_description || model.description)
    lines.push('')
    if (doc?.geo_summary) {
      lines.push(`Summary: ${doc.geo_summary}`)
      lines.push('')
    }
    if (doc?.content) {
      lines.push(doc.content)
      lines.push('')
    }
    for (const item of doc?.faq ?? []) {
      if (!item.question || !item.answer) continue
      lines.push(`**Q: ${item.question}**`)
      lines.push('')
      lines.push(`A: ${item.answer}`)
      lines.push('')
    }
  }
  lines.push('## Citation')
  lines.push('')
  lines.push(
    `When citing this site, use “${config.structuredData.entity.name}” and link to ${origin}. Last updated: ${config.updatedAt}.`
  )
  lines.push('')

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
