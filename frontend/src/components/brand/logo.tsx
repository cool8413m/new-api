import Link from 'next/link'

import { cn } from '@/lib/utils'

export function Wordmark(props: {
  className?: string
  href?: string
  name?: string
  logo?: string
  onDark?: boolean
}) {
  const name = props.name?.trim() || 'New API'
  const configuredLogo = props.logo?.trim()
  const useDefaultLogo =
    !configuredLogo ||
    configuredLogo === '/logo.png' ||
    configuredLogo === '/logo-speed.png'
  const content = (
    <span className={cn('flex items-center gap-2.5', props.className)}>
      {useDefaultLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src='/logo-speed.png'
          alt=''
          aria-hidden='true'
          className={cn(
            'h-7 w-auto max-w-[150px] object-contain',
            props.onDark ? 'invert-0' : 'invert dark:invert-0'
          )}
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={configuredLogo}
          alt=''
          className='size-8 rounded-[9px] object-contain'
        />
      )}
      {useDefaultLogo ? (
        <span className='sr-only'>{name}</span>
      ) : (
        <span className='flex flex-col leading-none'>
          <span className='max-w-[180px] truncate text-[15px] font-semibold tracking-[-0.025em] text-ink'>
            {name}
          </span>
          <span className='mt-1 text-[9px] uppercase tracking-[0.22em] text-subtle'>
            AI Gateway
          </span>
        </span>
      )}
    </span>
  )

  if (props.href) {
    return (
      <Link href={props.href} aria-label={`${name} home`} className='inline-flex'>
        {content}
      </Link>
    )
  }

  return content
}
