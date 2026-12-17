import type { Metadata, Viewport } from 'next'
import { headers } from 'next/headers'
import Script from 'next/script'

import '@fontsource-variable/geist-mono'
import '@fontsource-variable/manrope'

import { Providers } from '@/components/providers'
import { isLocale, toBcp47, type Locale } from '@/i18n/config'

import './globals.css'

export const metadata: Metadata = {
  title: {
    default: 'New API — One gateway for every model',
    template: '%s · New API',
  },
  description:
    'A production-grade AI gateway with unified billing, routing, observability and access control for every major model provider.',
  applicationName: 'New API',
  authors: [{ name: 'QuantumNous' }],
  creator: 'QuantumNous',
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001'),
  icons: {
    icon: [
      { url: '/favicon-v2.ico', sizes: 'any' },
      { url: '/icon-256-v2.png', type: 'image/png', sizes: '256x256' },
    ],
    apple: '/icon-256-v2.png',
  },
  openGraph: {
    type: 'website',
    siteName: 'New API',
    title: 'New API — One gateway for every model',
    description:
      'Route, meter and govern traffic across every major AI provider from a single control plane.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'New API — One gateway for every model',
    description:
      'Route, meter and govern traffic across every major AI provider from a single control plane.',
  },
  robots: {
    index: true,
    follow: true,
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f7ff' },
    { media: '(prefers-color-scheme: dark)', color: '#05060b' },
  ],
}

export default async function RootLayout(props: { children: React.ReactNode }) {
  const headerList = await headers()
  const rawLocale = headerList.get('x-locale') ?? 'en'
  const locale: Locale = isLocale(rawLocale) ? rawLocale : 'en'

  return (
    <html
      lang={toBcp47(locale)}
      className='dark'
      data-scroll-behavior='smooth'
      suppressHydrationWarning
    >
      <body className='min-h-screen antialiased'>
        <Script id='atelier-theme-init' strategy='beforeInteractive'>
          {`(function(){try{var t=localStorage.getItem('atelier-theme-v2')||'dark';var r=t==='system'?(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):t;var d=document.documentElement;d.classList.remove('light','dark');d.classList.add(r);d.style.colorScheme=r;}catch(e){}})();`}
        </Script>
        <Providers>{props.children}</Providers>
      </body>
    </html>
  )
}
