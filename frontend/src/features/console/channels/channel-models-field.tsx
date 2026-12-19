'use client'

import { Loader2, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input, Label } from '@/components/ui/input'
import { SearchableMultiSelect } from '@/features/console/models/model-selectors'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'

function modelList(value: string) {
  const seen = new Set<string>()
  const models: string[] = []
  for (const part of value.split(/[,\n]/)) {
    const name = part.trim()
    if (!name) continue
    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    models.push(name)
  }
  return models
}

function formatModels(values: string[]) {
  return modelList(values.join('\n')).join(', ')
}

type FetchStatus = 'idle' | 'loading' | 'success' | 'empty' | 'error'

export function ChannelModelsField(props: {
  id?: string
  value: string
  onChange: (value: string) => void
  type: string
  baseUrl: string
  keyText: string
  channelId?: number
  savedType?: number
  savedBaseUrl?: string
  onOptionsChange?: (models: string[]) => void
}) {
  const { t } = useI18n()
  const { channelId, keyText, onOptionsChange } = props
  const [status, setStatus] = useState<FetchStatus>('idle')
  const [options, setOptions] = useState<string[]>([])
  const [error, setError] = useState('')
  const sequence = useRef(0)
  const trimmedType = props.type.trim()
  const trimmedBaseUrl = props.baseUrl.trim()
  const trimmedKey = props.keyText.trim()
  const savedConfigUnchanged =
    props.channelId !== undefined &&
    props.savedType !== undefined &&
    String(props.savedType) === trimmedType &&
    (props.savedBaseUrl ?? '').trim() === trimmedBaseUrl

  const fetchModels = useCallback(async () => {
    const requestSequence = ++sequence.current
    setStatus('loading')
    setError('')
    try {
      let models: string[]
      if (channelId && !trimmedKey && savedConfigUnchanged) {
        models = await api.get<string[]>(`/api/channel/fetch_models/${channelId}`)
      } else {
        models = await api.post<string[]>('/api/channel/fetch_models', {
          type: Number(trimmedType) || 0,
          base_url: trimmedBaseUrl,
          key: keyText,
        })
      }
      if (requestSequence !== sequence.current) return
      const list = Array.isArray(models) ? modelList(models.join('\n')) : []
      setOptions(list)
      onOptionsChange?.(list)
      setStatus(list.length > 0 ? 'success' : 'empty')
    } catch (caught) {
      if (requestSequence !== sequence.current) return
      setOptions([])
      onOptionsChange?.([])
      setStatus('error')
      setError(caught instanceof Error ? caught.message : t('common.error'))
    }
  }, [
    channelId,
    keyText,
    onOptionsChange,
    savedConfigUnchanged,
    t,
    trimmedBaseUrl,
    trimmedKey,
    trimmedType,
  ])

  useEffect(() => {
    return () => {
      sequence.current += 1
    }
  }, [])

  useEffect(() => {
    const canAutoFetch = channelId !== undefined || trimmedKey !== '' || trimmedBaseUrl !== ''
    if (!canAutoFetch) {
      sequence.current += 1
      const timer = setTimeout(() => {
        setStatus('idle')
        setOptions([])
        onOptionsChange?.([])
        setError('')
      }, 0)
      return () => clearTimeout(timer)
    }
    const delay = channelId !== undefined && trimmedKey === '' && savedConfigUnchanged ? 0 : 700
    const timer = setTimeout(() => {
      void fetchModels()
    }, delay)
    return () => clearTimeout(timer)
  }, [
    channelId,
    fetchModels,
    onOptionsChange,
    savedConfigUnchanged,
    trimmedBaseUrl,
    trimmedKey,
  ])

  const selectedModels = modelList(props.value)
  const id = props.id ?? 'channel-models'

  return (
    <div>
      <div className='flex items-center justify-between gap-2'>
        <Label htmlFor={id}>{t('console.channels.models')}</Label>
        <Button
          type='button'
          variant='outline'
          size='sm'
          className='h-7 px-2 text-[10px]'
          onClick={() => void fetchModels()}
          disabled={status === 'loading'}
        >
          {status === 'loading' ? (
            <Loader2 className='size-3 animate-spin' />
          ) : (
            <RefreshCw className='size-3' />
          )}
          {status === 'loading'
            ? t('console.channels.fetchingModels')
            : status === 'idle'
              ? t('console.channels.fetchModels')
              : t('console.channels.refreshModels')}
        </Button>
      </div>
      {status === 'loading' ? (
        <div className='mt-1 flex h-10 items-center gap-2 rounded-sm border border-line bg-canvas/60 px-3 text-[11.5px] text-subtle'>
          <Loader2 className='size-3.5 animate-spin' />
          {t('console.channels.fetchingModels')}
        </div>
      ) : status === 'success' ? (
        <>
          <SearchableMultiSelect
            id={id}
            values={selectedModels}
            options={options}
            onChange={(values) => props.onChange(formatModels(values))}
            placeholder={t('console.channels.modelsSearchPlaceholder')}
            emptyText={t('console.channels.modelsNoMatch')}
            allowCustom={false}
            keepSearchOnSelect
          />
          <p className='mt-1 text-[10px] leading-4 text-muted'>
            {t('console.channels.modelsFetchedHint', { count: options.length })}
          </p>
        </>
      ) : status === 'error' || status === 'empty' ? (
        <>
          <Input
            id={id}
            value={props.value}
            onChange={(event) => props.onChange(event.target.value)}
            placeholder='gpt-5.2, o4'
          />
          <p className='mt-1 text-[10px] leading-4 text-warning'>
            {status === 'empty'
              ? t('console.channels.modelsEmptyManual')
              : t('console.channels.modelsFetchFailed', { error })}
          </p>
        </>
      ) : (
        <div className='mt-1 rounded-sm border border-dashed border-line bg-canvas/40 px-3 py-2.5 text-[10.5px] leading-5 text-muted'>
          {t('console.channels.modelsIdleHint')}
        </div>
      )}
    </div>
  )
}
