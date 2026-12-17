import type { LocalizedText, TaskPluginOption } from './types'

export function localizedText(value: LocalizedText | null | undefined, locale: string) {
  if (!value) return ''
  if (typeof value === 'string') return value
  if (value[locale]) return value[locale]
  if (locale === 'zh-CN' && value.zh) return value.zh
  if (value.en) return value.en
  if (value.zh) return value.zh
  return Object.values(value).find(Boolean) ?? ''
}

export function pluginLabel(plugin: TaskPluginOption | undefined, locale: string) {
  if (!plugin) return ''
  return localizedText(plugin.name_i18n, locale) || plugin.name
}

export function pluginDescription(plugin: TaskPluginOption | undefined, locale: string) {
  return localizedText(plugin?.description, locale)
}

export function defaultConfigJson(plugin: TaskPluginOption | undefined) {
  const config: Record<string, unknown> = {}
  for (const [name, field] of Object.entries(plugin?.configSchema?.properties ?? {})) {
    if (field && field.default !== undefined) {
      config[name] = field.default
    }
  }
  return JSON.stringify(config, null, 2)
}

export function splitList(value: string) {
  return value
    .split(/[,\n，]/)
    .map((item) => item.trim())
    .filter(Boolean)
}
