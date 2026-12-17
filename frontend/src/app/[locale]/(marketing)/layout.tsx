import { SiteFooter } from '@/components/marketing/site-footer'
import { SiteHeader } from '@/components/marketing/site-header'
import { getPublicStatus } from '@/lib/public-data'
import { effectiveSiteName } from '@/lib/seo/brand'
import { readSeoConfig } from '@/lib/seo/store'

export default async function MarketingLayout(props: { children: React.ReactNode }) {
  const [status, config] = await Promise.all([getPublicStatus(), readSeoConfig()])
  const brandName = effectiveSiteName(config, status.systemName)

  return (
    <div className='flex min-h-screen flex-col bg-canvas'>
      <SiteHeader brandName={brandName} brandLogo={status.logo} />
      <main id='main' className='flex-1'>
        {props.children}
      </main>
      <SiteFooter
        brandName={brandName}
        brandLogo={status.logo}
        footerHtml={status.footerHtml}
      />
    </div>
  )
}
