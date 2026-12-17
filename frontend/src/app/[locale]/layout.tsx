import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { I18nProvider } from '@/i18n/provider'
import { getMessages } from '@/i18n/messages'
import { isLocale, toBcp47, type Locale } from '@/i18n/config'
import { StructuredData } from '@/components/seo/structured-data'
import { getPublicStatus } from '@/lib/public-data'
import { effectiveSiteName } from '@/lib/seo/brand'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

export const dynamic = 'force-dynamic'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await props.params
  const safeLocale: Locale = isLocale(locale) ? locale : 'en'
  const config = await readSeoConfig()
  const status = await getPublicStatus()
  const siteName = effectiveSiteName(config, status.systemName)
  const page = config.pages.find((item) => item.path === '')
  const title = (page?.title || config.site.name).replaceAll('New API', siteName)
  const description = page?.description || config.site.description
  const origin = siteOrigin(config)

  const languages = Object.fromEntries(
    config.advanced.locales.map((item) => [toBcp47(item as Locale), `/${item}`])
  )

  return {
    metadataBase: new URL(origin),
    title: {
      default: title,
      template: (config.site.titleTemplate || '%s · New API').replaceAll(
        'New API',
        siteName
      ),
    },
    description,
    keywords: config.site.keywords,
    applicationName: siteName,
    alternates: {
      canonical: `/${safeLocale}`,
      languages,
    },
    robots: config.site.indexing
      ? { index: true, follow: true }
      : { index: false, follow: false },
    openGraph: {
      type: 'website',
      siteName,
      title,
      description,
      url: `/${safeLocale}`,
      locale: toBcp47(safeLocale),
      images: config.site.defaultImage ? [{ url: config.site.defaultImage }] : undefined,
    },
    twitter: {
      card: 'summary_large_image',
      site: config.site.twitter || undefined,
      title,
      description,
      images: config.site.defaultImage ? [config.site.defaultImage] : undefined,
    },
    verification: {
      google: config.verification.google || undefined,
      yandex: config.verification.yandex || undefined,
      other: {
        ...(config.verification.bing
          ? { 'msvalidate.01': config.verification.bing }
          : {}),
        ...(config.verification.baidu
          ? { 'baidu-site-verification': config.verification.baidu }
          : {}),
      },
    },
    other: {
      'theme-color': config.site.themeColor,
      ...(config.verification.indexNow
        ? { 'indexnow-key': config.verification.indexNow }
        : {}),
    },
  }
}

export default async function LocaleLayout(props: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await props.params
  if (!isLocale(locale)) notFound()

  const messages = getMessages(locale)
  const [status, config] = await Promise.all([getPublicStatus(), readSeoConfig()])
  const brandName = effectiveSiteName(config, status.systemName)

  return (
    <I18nProvider locale={locale} messages={messages}>
      <StructuredData locale={locale} siteName={brandName} />
      {props.children}
    </I18nProvider>
  )
}
