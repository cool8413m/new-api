'use client'

import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useI18n } from '@/i18n/provider'

export type FieldOption = {
  value: string
  label: string
}

export type Field = {
  key: string
  label: string
  description?: string
  type: 'text' | 'number' | 'textarea' | 'switch' | 'select'
  options?: FieldOption[]
  placeholder?: string
  secret?: boolean
}

export type FieldGroup = {
  id: string
  label: string
  fields: Field[]
}

export function SettingField(props: {
  field: Field
  value: string | boolean
  onChange: (value: string | boolean) => void
  idPrefix?: string
}) {
  const { t } = useI18n()
  const field = props.field
  const id = `${props.idPrefix ?? 'setting'}-${field.key}`
  const label = t(field.label)
  const description = field.description ? t(field.description) : undefined

  if (field.type === 'switch') {
    return (
      <label className='flex items-start justify-between gap-4 rounded-sm border border-line bg-canvas/30 px-3 py-2.5'>
        <span>
          <span className='block text-[12px] font-medium'>{label}</span>
          {description ? (
            <span className='mt-0.5 block text-[10.5px] leading-5 text-muted'>{description}</span>
          ) : (
            <span className='mt-0.5 block font-mono text-[9px] text-subtle'>{field.key}</span>
          )}
        </span>
        <Switch
          checked={Boolean(props.value)}
          onCheckedChange={props.onChange}
          aria-label={label}
        />
      </label>
    )
  }

  if (field.type === 'select') {
    const options = field.options ?? []
    const raw = typeof props.value === 'string' ? props.value : String(props.value ?? '')
    const selected = raw !== '' ? raw : options[0]?.value ?? ''
    return (
      <div>
        <Label htmlFor={id}>{label}</Label>
        <Select
          value={selected}
          onValueChange={(value) => props.onChange(value)}
        >
          <SelectTrigger id={id} aria-label={label}>
            <SelectValue placeholder={field.placeholder} />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {t(option.label)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        {description ? (
          <p className='mt-1 text-[10.5px] leading-5 text-muted'>{description}</p>
        ) : null}
        <p className='mt-1 font-mono text-[9px] text-subtle'>{field.key}</p>
      </div>
    )
  }

  if (field.type === 'textarea') {
    return (
      <div>
        <Label htmlFor={id}>{label}</Label>
        <Textarea
          id={id}
          value={String(props.value ?? '')}
          onChange={(event) => props.onChange(event.target.value)}
          placeholder={field.placeholder}
          className='min-h-28 font-mono text-[11px]'
        />
        {description ? (
          <p className='mt-1 text-[10.5px] leading-5 text-muted'>{description}</p>
        ) : null}
        <p className='mt-1 font-mono text-[9px] text-subtle'>{field.key}</p>
      </div>
    )
  }

  return (
    <div>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={field.type === 'number' ? 'number' : field.secret ? 'password' : 'text'}
        step={field.type === 'number' ? 'any' : undefined}
        value={String(props.value ?? '')}
        onChange={(event) => props.onChange(event.target.value)}
        placeholder={
          field.secret
            ? field.placeholder ?? t('Leave blank to keep the current value')
            : field.placeholder
        }
        autoComplete={field.secret ? 'new-password' : 'off'}
      />
      {description ? (
        <p className='mt-1 text-[10.5px] leading-5 text-muted'>{description}</p>
      ) : null}
      <p className='mt-1 font-mono text-[9px] text-subtle'>{field.key}</p>
    </div>
  )
}
