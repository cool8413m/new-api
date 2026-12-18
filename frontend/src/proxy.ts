import { NextResponse, type NextRequest } from 'next/server'

import { defaultLocale, isLocale, locales } from '@/i18n/config'

function preferredLocale(request: NextRequest): string {
  const cookie = request.cookies.get('NEXT_LOCALE')?.value
  if (isLocale(cookie)) return cookie

  const acceptLanguage = request.headers.get('accept-language') ?? ''
  for (const part of acceptLanguage.split(',')) {
    const code = part.split(';')[0]?.trim()
    if (!code) continue
    if (code.startsWith('zh-TW') || code.startsWith('zh-HK')) return 'zh-TW'
    if (code.startsWith('zh')) return 'zh-CN'
    const base = code.split('-')[0]
    if (isLocale(base)) return base
  }
  return defaultLocale
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const segments = pathname.split('/')
  const first = segments[1]

  if (isLocale(first)) {
    const requestHeaders = new Headers(request.headers)
    requestHeaders.set('x-locale', first)
    return NextResponse.next({ request: { headers: requestHeaders } })
  }

  const locale = preferredLocale(request)
  const url = request.nextUrl.clone()
  url.pathname = `/${locale}${pathname === '/' ? '' : pathname}`
  return NextResponse.redirect(url)
}

export const config = {
  matcher: ['/((?!api|v1|v1beta|pg|mj|assets|custom|dashboard|_next|_vercel|.*\\..*).*)'],
}

export const supportedLocales = locales
