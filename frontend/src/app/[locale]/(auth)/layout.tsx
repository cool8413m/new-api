import { ShieldCheck, Sparkles, Waypoints } from 'lucide-react'
import Link from 'next/link'

import { AuroraBackground } from '@/components/aurora-background'
import { Wordmark } from '@/components/brand/logo'
import { OrbitCore, WireSphere } from '@/features/home/impact/visuals'
import { Badge } from '@/components/ui/badge'
import type { Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { getPublicStatus } from '@/lib/public-data'
import { effectiveSiteName } from '@/lib/seo/brand'
import { readSeoConfig } from '@/lib/seo/store'

export default async function AuthLayout(props: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await props.params
  const messages = getMessages(locale as Locale)
  const t = (key: string) => messages[key] ?? key
  const [status, config] = await Promise.all([getPublicStatus(), readSeoConfig()])
  const brandName = effectiveSiteName(config, status.systemName)

  return (
    <div className='grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_0.95fr]'>
      <aside className='on-dark relative hidden overflow-hidden border-r border-line/60 bg-[#03050a] p-12 lg:flex lg:flex-col'>
        <AuroraBackground beams />
        <WireSphere className='-right-56 -top-56 h-[620px] w-[620px] opacity-50' />
        <OrbitCore className='-bottom-48 -left-32 size-[460px] opacity-70' />
        <div className='relative'>
          <Wordmark name={brandName} logo={status.logo} onDark />
        </div>

        <div className='relative my-auto max-w-md'>
          <Badge variant='accent' className='gap-1'>
            <Sparkles className='size-3' />
            {t('home.eyebrow')}
          </Badge>
          <h1 className='mt-6 text-[clamp(2.4rem,4vw,3.6rem)] font-semibold uppercase leading-[0.9] tracking-[-0.06em] text-gradient'>
            {t('auth.signInTitle')}
          </h1>
          <p className='mt-5 max-w-sm text-[13px] leading-7 text-muted'>
            {t('home.subtitle')}
          </p>

          <div className='mt-10 space-y-4 border-t border-line/60 pt-8'>
            {[
              { icon: Waypoints, label: t('auth.bullet1') },
              { icon: ShieldCheck, label: t('auth.bullet2') },
              { icon: Sparkles, label: t('auth.bullet3') },
            ].map((item) => {
              const Icon = item.icon
              return (
                <div key={item.label} className='flex items-center gap-3 text-[12px] text-muted'>
                  <span className='grid size-7 place-items-center rounded-[6px] border border-accent/20 bg-accent/5 text-accent shadow-[0_0_18px_-10px_var(--accent)]'>
                    <Icon className='size-3.5' />
                  </span>
                  {item.label}
                </div>
              )
            })}
          </div>
        </div>

        <div className='relative flex items-center justify-between border-t border-line/60 pt-6 text-[10px] text-subtle'>
          <span>© {new Date().getFullYear()} QuantumNous</span>
          <span className='font-mono'>gateway · console</span>
        </div>
      </aside>

      <main className='flex min-h-screen flex-col'>
        <div className='flex items-center justify-between border-b border-line px-5 py-4 lg:hidden'>
          <Wordmark href={`/${locale}`} name={brandName} logo={status.logo} />
          <Link href={`/${locale}`} className='text-[11px] text-muted hover:text-ink'>
            {t('common.back')}
          </Link>
        </div>
        <div className='flex flex-1 items-center justify-center px-5 py-12'>
          <div className='w-full max-w-[400px]'>{props.children}</div>
        </div>
        <footer className='flex items-center justify-between border-t border-line px-5 py-4 text-[10px] text-subtle'>
          <span>{brandName} · Atelier</span>
          <div className='flex items-center gap-3'>
            <Link href={`/${locale}/user-agreement`} className='hover:text-ink'>
              {t('auth.termsLink')}
            </Link>
            <Link href={`/${locale}/privacy-policy`} className='hover:text-ink'>
              {t('auth.privacyLink')}
            </Link>
          </div>
        </footer>
      </main>
    </div>
  )
}
