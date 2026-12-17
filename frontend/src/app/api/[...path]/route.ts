import { NextResponse, type NextRequest } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const API_ORIGIN = (process.env.API_ORIGIN ?? 'http://localhost:3100').replace(
  /\/$/,
  ''
)

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'expect',
  'host',
  'content-length',
  'content-encoding',
])

type RouteContext = {
  params: Promise<{ path: string[] }>
}

async function proxy(request: NextRequest, context: RouteContext) {
  const { path } = await context.params
  const rawPath = request.nextUrl.pathname
  const apiPath = rawPath.startsWith('/api')
    ? rawPath.slice('/api'.length) || '/'
    : `/${path.join('/')}`
  const target = `${API_ORIGIN}/api${apiPath}${request.nextUrl.search}`

  const headers = new Headers(request.headers)
  for (const name of HOP_BY_HOP_HEADERS) headers.delete(name)
  headers.set('x-forwarded-host', request.headers.get('host') ?? '')
  headers.set('x-forwarded-proto', request.nextUrl.protocol.replace(':', ''))

  const init: RequestInit = {
    method: request.method,
    headers,
    redirect: 'manual',
    cache: 'no-store',
  }

  let bodyBuffer: ArrayBuffer | null = null
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    bodyBuffer = await request.arrayBuffer()
    if (bodyBuffer.byteLength > 0) {
      init.body = bodyBuffer
    }
  }

  let response: Response | null = null
  let targetUrl = target

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      response = await fetch(targetUrl, init)
    } catch (error) {
      console.error('[api-proxy] upstream request failed', targetUrl, error)
      return NextResponse.json(
        { success: false, message: 'The gateway backend is unavailable.' },
        { status: 502 }
      )
    }

    const location = response.headers.get('location')
    if (![301, 302, 307, 308].includes(response.status) || !location) break

    let nextUrl: string
    try {
      nextUrl = new URL(location, targetUrl).toString()
    } catch {
      break
    }

    // Follow same-origin normalization redirects (for example Gin's
    // trailing-slash redirect) inside the proxy. External redirects such as
    // OAuth authorization URLs are returned to the browser untouched.
    if (!nextUrl.startsWith(API_ORIGIN)) break
    targetUrl = nextUrl
    if (response.status === 303) {
      init.method = 'GET'
      init.body = undefined
    }
  }

  if (!response) {
    return NextResponse.json(
      { success: false, message: 'The gateway backend is unavailable.' },
      { status: 502 }
    )
  }

  const responseHeaders = new Headers(response.headers)
  for (const name of HOP_BY_HOP_HEADERS) responseHeaders.delete(name)
  responseHeaders.delete('content-encoding')

  const setCookies = response.headers.getSetCookie?.() ?? []
  if (setCookies.length > 0) {
    responseHeaders.delete('set-cookie')
    for (const cookie of setCookies) {
      responseHeaders.append('set-cookie', cookie)
    }
  }

  const location = responseHeaders.get('location')
  if (location?.startsWith(API_ORIGIN)) {
    responseHeaders.set(
      'location',
      location.replace(API_ORIGIN, request.nextUrl.origin)
    )
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders,
  })
}

export {
  proxy as GET,
  proxy as POST,
  proxy as PUT,
  proxy as PATCH,
  proxy as DELETE,
  proxy as OPTIONS,
  proxy as HEAD,
}
