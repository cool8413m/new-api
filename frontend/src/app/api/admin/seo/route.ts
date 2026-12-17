import { revalidatePath } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'

import { mergeSeoConfig, createDefaultConfig } from '@/lib/seo/config'
import { readSeoConfig, writeSeoConfig } from '@/lib/seo/store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const API_ORIGIN = process.env.API_ORIGIN ?? 'http://localhost:3100'

async function isSuperAdmin(request: NextRequest): Promise<boolean> {
  if (process.env.SEO_ADMIN_BYPASS === 'true') return true
  const authorization = request.headers.get('authorization')
  if (!authorization) return false
  try {
    const response = await fetch(`${API_ORIGIN}/api/user/self`, {
      headers: { Authorization: authorization, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(3500),
    })
    if (!response.ok) return false
    const payload = (await response.json()) as {
      success?: boolean
      data?: { role?: number }
    }
    return Boolean(payload.success && (payload.data?.role ?? 0) >= 100)
  } catch {
    return false
  }
}

export async function GET(request: NextRequest) {
  if (!(await isSuperAdmin(request))) {
    return NextResponse.json(
      { success: false, message: 'Super administrator access is required.' },
      { status: 403 }
    )
  }
  const config = await readSeoConfig()
  return NextResponse.json({ success: true, data: config })
}

export async function PUT(request: NextRequest) {
  if (!(await isSuperAdmin(request))) {
    return NextResponse.json(
      { success: false, message: 'Super administrator access is required.' },
      { status: 403 }
    )
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json(
      { success: false, message: 'Invalid JSON body.' },
      { status: 400 }
    )
  }

  const config = mergeSeoConfig(createDefaultConfig(), body)
  const saved = await writeSeoConfig(config)

  revalidatePath('/', 'layout')
  revalidatePath('/sitemap.xml')
  revalidatePath('/robots.txt')
  revalidatePath('/llms.txt')
  revalidatePath('/llms-full.txt')

  return NextResponse.json({ success: true, data: saved })
}
