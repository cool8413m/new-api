import { modelSlug, providerSlug } from '@/lib/model-path'
import { getPublicModelDocs, getPublicPricing } from '@/lib/public-data'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

export const dynamic = 'force-dynamic'

export async function GET() {
  const config = await readSeoConfig()
  if (config.geo.llmsTxt.trim()) {
    return new Response(config.geo.llmsTxt, {
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    })
  }

  const origin = siteOrigin(config)
  const [models, docs] = await Promise.all([getPublicPricing(), getPublicModelDocs()])
  const lines: string[] = []

  lines.push(`# ${config.site.name}`)
  lines.push('')
  lines.push(`> ${config.site.description}`)
  lines.push('')
  lines.push('## Product')
  lines.push('')
  for (const page of config.pages.filter((item) => !item.noindex)) {
    lines.push(`- [${page.title}](${origin}/en${page.path}): ${page.description}`)
  }
  lines.push('')
  lines.push('## Models')
  lines.push('')
  for (const model of models.slice(0, 12)) {
    const doc = docs[model.name]
    lines.push(
      `- [${model.name}](${origin}/en/models/${providerSlug(model.provider)}/${modelSlug(model.name)}): ${model.provider} · $${model.input.toFixed(2)} input / $${model.output.toFixed(2)} output per 1M tokens. ${doc?.geo_summary || doc?.seo_description || model.description}`
    )
  }
  lines.push('')
  lines.push('## Entity')
  lines.push('')
  lines.push(`- Name: ${config.structuredData.entity.name}`)
  lines.push(`- Description: ${config.structuredData.entity.description}`)
  for (const link of config.structuredData.entity.sameAs) {
    lines.push(`- Same as: ${link}`)
  }
  lines.push('')
  lines.push('## Languages')
  lines.push('')
  lines.push(config.advanced.locales.join(', '))
  lines.push('')
  lines.push('## Contact')
  lines.push('')
  lines.push('support@quantumnous.com')
  lines.push('')

  return new Response(lines.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
