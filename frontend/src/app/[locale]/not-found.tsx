'use client'

import Link from 'next/link'
import { ArrowLeft, Compass } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/provider'

export default function NotFound() {
  const { t, locale } = useI18n()

  return (
    <div className='grid min-h-[70vh] place-items-center px-5 py-20'>
      <div className='max-w-md text-center'>
        <span className='mx-auto grid size-12 place-items-center rounded-lg border border-line bg-surface text-accent'>
          <Compass className='size-5' />
        </span>
        <p className='mt-6 font-mono text-[10px] uppercase tracking-[0.2em] text-subtle'>404</p>
        <h1 className='mt-3 text-[clamp(2.2rem,4vw,3.2rem)] font-semibold uppercase leading-[1.05] text-gradient'>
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
