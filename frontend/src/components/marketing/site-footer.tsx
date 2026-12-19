'use client'

import Link from 'next/link'

import { Wordmark } from '@/components/brand/logo'
import { StatusDot } from '@/components/ui/badge'
import { localePath } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'

export function SiteFooter(props: { brandName?: string; brandLogo?: string; footerHtml?: string }) {
  const { t, locale } = useI18n()
  const year = new Date().getFullYear()

  const columns = [
    {
      title: t('footer.product'),
      links: [
        { label: t('nav.models'), href: '/models' },
        { label: t('nav.pricing'), href: '/pricing' },
        { label: t('nav.rankings'), href: '/rankings' },
        { label: t('nav.console'), href: '/console' },
      ],
    },
    {
      title: t('footer.resources'),
      links: [
        { label: t('nav.docs'), href: '/docs', external: false },
        { label: t('footer.status'), href: '/about', external: false },
        { label: t('footer.changelog'), href: 'https://github.com/QuantumNous/new-api/releases', external: true },
      ],
    },
    {
      title: t('footer.company'),
      links: [
        { label: t('nav.about'), href: '/about' },
        { label: t('about.contact'), href: 'mailto:support@quantumnous.com', external: true },
      ],
    },
    {
      title: t('footer.legal'),
      links: [
        { label: t('auth.termsLink'), href: '/user-agreement' },
        { label: t('auth.privacyLink'), href: '/privacy-policy' },
      ],
    },
  ]

  return (
    <footer className='relative overflow-hidden border-t border-line/70 bg-surface/30'>
      <div
        aria-hidden
        className='pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,var(--accent-strong),var(--accent),transparent)] opacity-50'
      />
      <div aria-hidden className='surface-grid pointer-events-none absolute inset-0 opacity-40' />
      <div className='relative w-full px-5 py-14 md:px-[5vw]'>
        <div className='grid gap-10 md:grid-cols-[1.4fr_repeat(4,1fr)]'>
          <div>
            <Wordmark name={props.brandName} logo={props.brandLogo} />
            <p className='mt-4 max-w-56 text-[13px] leading-6 text-muted'>
              {t('footer.builtWith')}
            </p>
            <div className='mt-5 inline-flex items-center gap-2 rounded-full border border-accent/20 bg-accent/5 px-3 py-1.5 text-[11px] text-accent'>
              <StatusDot tone='success' />
              {t('footer.status')}
            </div>
          </div>
          {columns.map((column) => (
            <div key={column.title}>
              <p className='text-[11px] font-medium uppercase tracking-[0.16em] text-subtle'>
                {column.title}
              </p>
              <ul className='mt-4 space-y-2.5'>
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target='_blank'
                        rel='noreferrer'
                        className='text-[13px] text-muted transition-colors hover:text-accent'
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={localePath(locale, link.href)}
                        className='text-[13px] text-muted transition-colors hover:text-accent'
                      >
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {props.footerHtml?.trim() ? (
          <div
            className='mt-12 border-t border-line pt-6 text-[12px] leading-6 text-muted [&_a]:text-accent [&_a]:underline'
            dangerouslySetInnerHTML={{ __html: props.footerHtml }}
          />
        ) : null}
        <div className='mt-12 flex flex-col gap-3 border-t border-line pt-6 text-[11px] text-subtle sm:flex-row sm:items-center sm:justify-between'>
          <p>
            © {year} QuantumNous. {t('footer.rights')}
          </p>
          <p className='font-mono tracking-[0.04em]'>{props.brandName || 'New API'} · AI gateway</p>
        </div>
      </div>
    </footer>
  )
}
