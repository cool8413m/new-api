'use client'

import { AlertTriangle, RotateCcw } from 'lucide-react'
import Link from 'next/link'

import { Button } from '@/components/ui/button'
import { useI18n } from '@/i18n/provider'

export default function ErrorPage(props: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const { t, locale } = useI18n()

  return (
    <div className='grid min-h-[70vh] place-items-center px-5 py-20'>
      <div className='max-w-md text-center'>
        <span className='mx-auto grid size-12 place-items-center rounded-lg border border-danger/20 bg-danger-soft text-danger'>
          <AlertTriangle className='size-5' />
        </span>
        <p className='mt-6 font-mono text-[10px] uppercase tracking-[0.2em] text-subtle'>500</p>
        <h1 className='mt-3 font-serif text-[clamp(2.2rem,4vw,3.2rem)] leading-[1.05]'>
          {t('errors.500.title')}
        </h1>
        <p className='mt-4 text-[13px] leading-6 text-muted'>{t('errors.500.body')}</p>
        {props.error.digest ? (
          <p className='mt-2 font-mono text-[9px] text-subtle'>ref {props.error.digest}</p>
        ) : null}
        <div className='mt-7 flex flex-wrap justify-center gap-2'>
          <Button onClick={props.reset}>
            <RotateCcw className='size-4' />
            {t('errors.500.cta')}
          </Button>
          <Button asChild variant='outline'>
            <Link href={`/${locale}`}>{t('errors.404.cta')}</Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
