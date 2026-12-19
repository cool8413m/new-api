'use client'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useI18n } from '@/i18n/provider'

export const CHANNEL_TYPE_VALUES = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27,
  31, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55,
  56, 57, 58, 59, 60, 61, 62, 63,
]

const ANY_CHANNEL_TYPE = '__any__'

export function channelTypeLabel(t: (key: string) => string, type: number): string {
  const key = `console.channelTypes.${type}`
  const label = t(key)
  return label === key ? `${t('console.channelTypes.unknown')} (${type})` : label
}

export function ChannelTypeSelect(props: {
  id?: string
  value: string
  onValueChange: (value: string) => void
  allowAny?: boolean
  disabled?: boolean
  placeholder?: string
}) {
  const { t } = useI18n()
  const hasOption = CHANNEL_TYPE_VALUES.some((value) => String(value) === props.value)
  const numericValue = Number(props.value)
  const fallbackLabel =
    props.value !== '' && Number.isInteger(numericValue) && numericValue >= 0
      ? `${channelTypeLabel(t, numericValue)} (${props.value})`
      : props.value

  return (
    <Select
      value={props.allowAny ? props.value || ANY_CHANNEL_TYPE : props.value || undefined}
      onValueChange={(value) =>
        props.onValueChange(value === ANY_CHANNEL_TYPE ? '' : value)
      }
      disabled={props.disabled}
    >
      <SelectTrigger
        id={props.id}
        aria-label={props.placeholder ?? t('console.channelTypes.placeholder')}
      >
        <SelectValue placeholder={props.placeholder ?? t('console.channelTypes.placeholder')} />
      </SelectTrigger>
      <SelectContent>
        {props.allowAny ? (
          <SelectItem value={ANY_CHANNEL_TYPE}>{t('console.channelTypes.any')}</SelectItem>
        ) : null}
        {CHANNEL_TYPE_VALUES.map((value) => (
          <SelectItem key={value} value={String(value)}>
            {channelTypeLabel(t, value)} ({value})
          </SelectItem>
        ))}
        {props.value !== '' && !hasOption ? (
          <SelectItem value={props.value}>{fallbackLabel}</SelectItem>
        ) : null}
      </SelectContent>
    </Select>
  )
}
