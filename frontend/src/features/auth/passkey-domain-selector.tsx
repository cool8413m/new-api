'use client'

import { useEffect, useId, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'

import type { PasskeyDomains } from './passkey'

export function PasskeyDomainSelector(props: {
  domains?: PasskeyDomains | null
  value?: string
  onChange: (rpID: string) => void
  disabled?: boolean
  configuredRPIDs?: string[]
}) {
  const { t } = useI18n()
  const id = useId()
  const [expanded, setExpanded] = useState(false)
  const [hostname, setHostname] = useState('')
  const [configured, setConfigured] = useState<string[]>([])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHostname(window.location.hostname.toLowerCase())
  }, [])

  useEffect(() => {
    if (props.configuredRPIDs) return
    let cancelled = false
    api
      .get<{ passkey_rp_ids?: string[] }>('/api/status', { skipAuth: true })
      .then((status) => {
        if (cancelled || !Array.isArray(status?.passkey_rp_ids)) return
        setConfigured(
          status.passkey_rp_ids.filter((value): value is string => typeof value === 'string')
        )
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [props.configuredRPIDs])

  const candidates = props.domains?.rpIDs ?? props.configuredRPIDs ?? configured
  const available = candidates.filter((rpID) => {
    if (!hostname) return false
    const domain = rpID.toLowerCase()
    return hostname === domain || hostname.endsWith(`.${domain}`)
  })
  if (available.length < 2) return null
  const value = props.value ?? props.domains?.rpID ?? available[0]
  const selected = available.includes(value) ? value : available[0]

  return (
    <div className='space-y-2 text-[11px]'>
      <Button
        type='button'
        variant='link'
        size='sm'
        className='h-auto p-0 text-[11px]'
        disabled={props.disabled}
        onClick={() => setExpanded((current) => !current)}
        aria-expanded={expanded}
        aria-controls={id}
      >
        {t('auth.passkeyOtherDomain')}
      </Button>
      {expanded ? (
        <div id={id} className='space-y-2'>
          <div>
            <Label htmlFor={`${id}-domain`}>{t('auth.passkeyDomain')}</Label>
            <Select
              value={selected}
              onValueChange={(next) => {
                if (next) props.onChange(next)
              }}
              disabled={props.disabled}
            >
              <SelectTrigger id={`${id}-domain`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {available.map((domain) => (
                  <SelectItem key={domain} value={domain}>
                    {domain}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className='text-muted'>{t('auth.passkeyDomainHint')}</p>
        </div>
      ) : null}
    </div>
  )
}
