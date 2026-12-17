import { readFileSync } from 'node:fs'
import path from 'node:path'

import { ImageResponse } from 'next/og'

import { readSeoConfig } from '@/lib/seo/store'

export const runtime = 'nodejs'
export const alt = 'New API — One gateway for every model'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default async function Image() {
  const config = await readSeoConfig()
  const logo = readFileSync(path.join(process.cwd(), 'public', 'logo.png'))
  const logoUrl = `data:image/png;base64,${logo.toString('base64')}`

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0c1411',
          color: '#f4f3ee',
          padding: '72px',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'linear-gradient(to right, rgba(244,243,238,0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(244,243,238,0.055) 1px, transparent 1px)',
            backgroundSize: '56px 56px',
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} width={214} height={48} alt='' />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 24, fontWeight: 600 }}>{config.site.name}</span>
            <span style={{ fontSize: 13, letterSpacing: 4, color: '#7f8f87' }}>
              AI GATEWAY
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 920 }}>
          <span style={{ fontSize: 20, color: '#7ce3c8', letterSpacing: 4 }}>
            ONE CONTROL PLANE
          </span>
          <span
            style={{
              marginTop: 20,
              fontSize: 72,
              lineHeight: 1.02,
              letterSpacing: -3,
              fontWeight: 500,
            }}
          >
            Every model. One accountable gateway.
          </span>
          <span style={{ marginTop: 24, fontSize: 24, lineHeight: 1.4, color: '#a9b3ad' }}>
            {config.site.description}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            borderTop: '1px solid #23302a',
            paddingTop: 24,
            fontSize: 18,
            color: '#7f8f87',
          }}
        >
          <span>Unified billing · Routing · Observability</span>
          <span>{config.site.canonicalOrigin.replace(/^https?:\/\//, '')}</span>
        </div>
      </div>
    ),
    size
  )
}
