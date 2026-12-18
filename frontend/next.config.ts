import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The Go API exposes some collection routes only with a trailing slash
  // (for example /api/user/ and /api/channel/). Do not let Next.js redirect
  // those requests before the API proxy sees them.
  skipTrailingSlashRedirect: true,
  // Next.js blocks cross-origin dev resources (HMR, dev fonts) by default,
  // which leaves pages unhydrated when the dev server sits behind a reverse
  // proxy or custom domain. List those hosts here.
  allowedDevOrigins: (process.env.ALLOWED_DEV_ORIGINS ?? 'ui.jushenqi.top')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
        ],
      },
      {
        source: '/console/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      {
        source: '/:locale/sign-in',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ]
  },
  async rewrites() {
    const apiOrigin = process.env.API_ORIGIN ?? 'http://localhost:3100'
    return [
      {
        source: '/v1/:path*',
        destination: `${apiOrigin}/v1/:path*`,
      },
      {
        source: '/pg/:path*',
        destination: `${apiOrigin}/pg/:path*`,
      },
      {
        source: '/v1beta/:path*',
        destination: `${apiOrigin}/v1beta/:path*`,
      },
    ]
  },
}

export default nextConfig
