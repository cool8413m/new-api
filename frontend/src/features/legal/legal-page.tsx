import { FileText } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import type { Locale } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'

const fallbackPrivacy = `This privacy policy explains what information the service collects, why it is collected, and how it is handled.

1. Information we collect
Account information such as username, email address and authentication metadata. Request metadata such as model, token counts, timestamps, latency and billing records. Operational logs required to secure and debug the service.

2. How information is used
To provide the gateway, authenticate requests, meter usage, prevent abuse, and improve reliability. We do not sell personal information.

3. Retention
Request and billing records are retained according to the administrator's configured retention policy. Authentication logs are retained only as long as needed for security and audit purposes.

4. Your choices
You may request access, correction or deletion of your account information by contacting the administrator.

5. Contact
For privacy questions, contact the operator of this deployment.`

const fallbackTerms = `These terms govern your use of the service.

1. Acceptable use
Do not use the service to violate law, infringe rights, distribute malware, or attempt to bypass access controls. You are responsible for the content you submit and for the keys you issue.

2. Accounts and security
Keep credentials confidential. Notify the operator if you suspect unauthorized access. The operator may suspend accounts that threaten the service or other users.

3. Billing
Usage is metered according to the active model configuration. Prices are shown in the console before use. Credits are non-transferable unless the operator states otherwise.

4. Availability
The service is provided on an as-available basis. The operator may change, suspend or discontinue features with reasonable notice where practical.

5. Limitation of liability
To the maximum extent permitted by law, the operator is not liable for indirect or consequential damages arising from use of the service.

6. Contact
For questions about these terms, contact the operator of this deployment.`

export function LegalPage(props: {
  locale: Locale
  kind: 'privacy' | 'terms'
  document: { title: string; content: string } | null
}) {
  const messages = getMessages(props.locale)
  const t = (key: string) => messages[key] ?? key
  const fallback = props.kind === 'privacy' ? fallbackPrivacy : fallbackTerms
  const title =
    props.document?.title?.trim() ||
    (props.kind === 'privacy' ? t('auth.privacyLink') : t('auth.termsLink'))
  const content = props.document?.content?.trim() || fallback

  return (
    <div className='mx-auto max-w-[820px] px-5 pb-24 pt-16 md:px-8 md:pt-20'>
      <Badge variant='outline' className='gap-1'>
        <FileText className='size-3' />
        Legal
      </Badge>
      <h1 className='mt-4 text-[clamp(2rem,4vw,3rem)] font-medium leading-tight tracking-[-0.04em]'>
        {title}
      </h1>
      <p className='mt-3 text-[11px] text-subtle'>
        Last updated <time dateTime='2026-12-04'>December 4, 2026</time>
      </p>
      <div className='mt-10 whitespace-pre-wrap border-t border-line pt-8 text-[14px] leading-8 text-muted'>
        {content}
      </div>
    </div>
  )
}
