import Link from 'next/link'
import { headers } from 'next/headers'
import { ArrowLeft, Compass } from 'lucide-react'

import { AuroraBackground } from '@/components/aurora-background'
import { Wordmark } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'
import { isLocale, type Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { getPublicStatus } from '@/lib/public-data'
import { effectiveSiteName } from '@/lib/seo/brand'
import { readSeoConfig } from '@/lib/seo/store'

export default async function NotFound() {
  const headerList = await headers()
  const rawLocale = headerList.get('x-locale') ?? 'en'
  const locale: Locale = isLocale(rawLocale) ? rawLocale : 'en'
  const messages = getMessages(locale)
  const t = (key: string) => messages[key] ?? key
  const [status, config] = await Promise.all([getPublicStatus(), readSeoConfig()])
  const brandName = effectiveSiteName(config, status.systemName)

  return (
    <div className='on-dark relative grid min-h-screen place-items-center overflow-hidden bg-[#03050a] px-5 py-20'>
      <AuroraBackground beams />
      <div aria-hidden className='surface-grid radial-fade absolute inset-0 opacity-50' />
      <div className='relative max-w-md text-center'>
        <Wordmark href={`/${locale}`} name={brandName} logo={status.logo} className='mb-10' />
        <span className='mx-auto grid size-12 place-items-center rounded-lg border border-accent/20 bg-accent/5 text-accent shadow-[0_0_28px_-12px_var(--accent)]'>
          <Compass className='size-5' />
        </span>
        <p className='mt-6 font-mono text-[10px] uppercase tracking-[0.24em] text-subtle'>404</p>
        <h1 className='mt-3 text-[clamp(2.2rem,4vw,3.4rem)] font-semibold uppercase leading-[1.02] text-gradient'>
          {t('errors.404.title')}
        </h1>
        <p className='mt-4 text-[13px] leading-6 text-muted'>{t('errors.404.body')}</p>
        <div className='mt-7 flex flex-wrap justify-center gap-2'>
          <Button asChild>
            <Link href={`/${locale}`}>
              <ArrowLeft className='size-4' />
              {t('errors.404.cta')}
            </Link>
          </Button>
          <Button asChild variant='outline'>
            <Link href={`/${locale}/pricing`}>{t('nav.pricing')}</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
