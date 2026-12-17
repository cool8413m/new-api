import type { SeoConfig } from './config'

/**
 * Resolve the name shown in the UI and metadata.
 *
 * The SEO & GEO site name is authoritative when it has been customized.
 * Otherwise the backend SystemName setting is used, so changing either
 * setting is reflected on the public site.
 */
export function effectiveSiteName(
  config: SeoConfig,
  systemName: string | undefined
): string {
  const seoName = config.site.name?.trim() ?? ''
  if (seoName && seoName !== 'New API') return seoName
  const fallback = systemName?.trim() ?? ''
  return fallback || 'New API'
}
