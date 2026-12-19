import 'server-only'

import { promises as fs } from 'node:fs'
import path from 'node:path'

import { createDefaultConfig, mergeSeoConfig, type SeoConfig } from './config'

const DATA_DIR = path.join(process.cwd(), 'data')
const CONFIG_FILE = path.join(DATA_DIR, 'seo-config.json')

let memory: { value: SeoConfig; at: number } | null = null

export async function readSeoConfig(): Promise<SeoConfig> {
  if (memory && Date.now() - memory.at < 1000) return memory.value
  const defaults = createDefaultConfig()
  try {
    const raw = await fs.readFile(CONFIG_FILE, 'utf8')
    const value = mergeSeoConfig(defaults, JSON.parse(raw))
    if (!value.pages.some((page) => page.path === '/docs')) {
      const docsPage = defaults.pages.find((page) => page.path === '/docs')
      if (docsPage) value.pages.push(docsPage)
    }
    if (!value.pages.some((page) => page.path === '/models')) {
      const modelsPage = defaults.pages.find((page) => page.path === '/models')
      if (modelsPage) value.pages.push(modelsPage)
    }
    memory = { value, at: Date.now() }
    return value
  } catch {
    memory = { value: defaults, at: Date.now() }
    return defaults
  }
}

export async function writeSeoConfig(config: SeoConfig): Promise<SeoConfig> {
  const next = mergeSeoConfig(createDefaultConfig(), {
    ...config,
    updatedAt: new Date().toISOString(),
  })
  await fs.mkdir(DATA_DIR, { recursive: true })
  const temp = `${CONFIG_FILE}.${process.pid}.tmp`
  await fs.writeFile(temp, JSON.stringify(next, null, 2), 'utf8')
  await fs.rename(temp, CONFIG_FILE)
  memory = { value: next, at: Date.now() }
  return next
}

export function siteOrigin(config: SeoConfig): string {
  return (
    config.site.canonicalOrigin ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    'http://localhost:3001'
  ).replace(/\/$/, '')
}

export function absoluteUrl(config: SeoConfig, pathname: string): string {
  return `${siteOrigin(config)}${pathname.startsWith('/') ? pathname : `/${pathname}`}`
}
