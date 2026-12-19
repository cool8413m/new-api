'use client'

import { Loader2, Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { channelTypeLabel } from '@/features/console/channels/channel-types'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'

import { SearchableCombobox } from './model-selectors'

type ModelRouteChannel = {
  id: number
  name: string
  type: number
  status: number
  group: string
  priority: number
  weight: number
  models: string[]
  mapping: Record<string, string>
  bound: boolean
  upstream_model: string
  suggested_upstreams: string[]
}

type ModelRouteResponse = {
  model: string
  channels: ModelRouteChannel[]
}

type BindingState = {
  bound: boolean
  upstream: string
}

function channelUpstreamOptions(channel: ModelRouteChannel) {
  const options = new Set<string>()
  for (const model of channel.models) options.add(model)
  for (const model of Object.values(channel.mapping ?? {})) {
    if (model) options.add(model)
  }
  for (const model of channel.suggested_upstreams) options.add(model)
  return [...options]
}

export function ModelRouteDialog(props: {
  modelName: string
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useI18n()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [channels, setChannels] = useState<ModelRouteChannel[]>([])
  const [bindings, setBindings] = useState<Record<number, BindingState>>({})
  const [filter, setFilter] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    api
      .get<ModelRouteResponse>(
        `/api/custom/model-routes?model=${encodeURIComponent(props.modelName)}`
      )
      .then((result) => {
        if (cancelled) return
        const nextChannels = result.channels ?? []
        const nextBindings: Record<number, BindingState> = {}
        for (const channel of nextChannels) {
          nextBindings[channel.id] = {
            bound: channel.bound,
            upstream: channel.bound
              ? channel.upstream_model || channel.suggested_upstreams[0] || ''
              : '',
          }
        }
        setChannels(nextChannels)
        setBindings(nextBindings)
        setError('')
      })
      .catch((caught) => {
        if (cancelled) return
        setError(caught instanceof Error ? caught.message : t('console.models.modelRoutesLoadFailed'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [props.modelName, t])

  const matchedChannels = useMemo(
    () => channels.filter((channel) => channel.suggested_upstreams.length > 0),
    [channels]
  )
  const filteredChannels = useMemo(() => {
    const query = filter.trim().toLowerCase()
    if (!query) return channels
    return channels.filter((channel) => {
      const haystack = [
        String(channel.id),
        channel.name,
        channel.group,
        ...channel.models,
        ...channel.suggested_upstreams,
        ...Object.values(channel.mapping ?? {}),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(query)
    })
  }, [channels, filter])

  function toggleChannel(channel: ModelRouteChannel, checked: boolean) {
    setBindings((current) => {
      const previous = current[channel.id]
      return {
        ...current,
        [channel.id]: {
          bound: checked,
          upstream: checked
            ? previous?.upstream ||
              channel.upstream_model ||
              channel.suggested_upstreams[0] ||
              ''
            : previous?.upstream || '',
        },
      }
    })
  }

  function bindSuggested(channel: ModelRouteChannel, upstream: string) {
    setBindings((current) => ({
      ...current,
      [channel.id]: { bound: true, upstream },
    }))
  }

  function updateUpstream(channelID: number, upstream: string) {
    setBindings((current) => ({
      ...current,
      [channelID]: { bound: true, upstream },
    }))
  }

  function bindAllMatches() {
    setBindings((current) => {
      const next = { ...current }
      for (const channel of matchedChannels) {
        if (next[channel.id]?.bound) continue
        next[channel.id] = {
          bound: true,
          upstream: channel.suggested_upstreams[0] ?? '',
        }
      }
      return next
    })
  }

  async function save() {
    const selected = Object.entries(bindings).filter(([, binding]) => binding.bound)
    if (selected.some(([, binding]) => binding.upstream.trim() === '')) {
      toast.error(t('console.models.modelRoutesMissingUpstream'))
      return
    }
    setSaving(true)
    try {
      const result = await api.put<ModelRouteResponse>('/api/custom/model-routes', {
        model: props.modelName,
        bindings: selected.map(([channelID, binding]) => ({
          channel_id: Number(channelID),
          upstream_model: binding.upstream.trim(),
        })),
      })
      toast.success(t('console.models.modelRoutesSaved'))
      props.onSaved()
      if (result.channels) {
        setChannels(result.channels)
      }
      props.onClose()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) props.onClose()
      }}
    >
      <DialogContent className='max-h-[90vh] max-w-3xl overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>{t('console.models.modelRoutes')}</DialogTitle>
          <DialogDescription>
            {t('console.models.modelRoutesDescription', { model: props.modelName })}
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-3'>
          <p className='rounded-sm border border-line bg-canvas/40 px-3 py-2 text-[10.5px] leading-5 text-muted'>
            {t('console.models.modelRoutesHint')}
          </p>

          <div className='flex flex-wrap items-center gap-2'>
            <div className='relative min-w-[200px] flex-1'>
              <Search className='absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-subtle' />
              <Input
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder={t('console.models.modelRoutesSearchPlaceholder')}
                className='h-9 pl-9 text-[12px]'
              />
            </div>
            {matchedChannels.length > 0 ? (
              <Button
                type='button'
                variant='outline'
                size='sm'
                className='h-9 text-[11px]'
                onClick={bindAllMatches}
              >
                {t('console.models.modelRoutesBindAllMatches')}
              </Button>
            ) : null}
          </div>

          {loading ? (
            <div className='flex items-center justify-center gap-2 py-10 text-[12px] text-subtle'>
              <Loader2 className='size-4 animate-spin' />
              {t('console.models.modelRoutesLoading')}
            </div>
          ) : error ? (
            <p className='rounded-sm border border-danger/25 bg-danger-soft px-3 py-2 text-[11.5px] text-danger'>
              {error}
            </p>
          ) : channels.length === 0 ? (
            <p className='rounded-sm border border-dashed border-line px-4 py-10 text-center text-[11.5px] text-subtle'>
              {t('console.models.modelRoutesEmpty')}
            </p>
          ) : filteredChannels.length === 0 ? (
            <p className='rounded-sm border border-dashed border-line px-4 py-10 text-center text-[11.5px] text-subtle'>
              {t('console.models.modelRoutesNoMatch')}
            </p>
          ) : (
            <div className='max-h-[48vh] space-y-2 overflow-y-auto pr-1'>
              {filteredChannels.map((channel) => {
                const binding = bindings[channel.id]
                const bound = binding?.bound ?? false
                const options = channelUpstreamOptions(channel)
                return (
                  <div
                    key={channel.id}
                    className='rounded-sm border border-line bg-canvas/30 p-3'
                  >
                    <div className='flex items-start gap-3'>
                      <Switch
                        checked={bound}
                        onCheckedChange={(checked) => toggleChannel(channel, checked)}
                        aria-label={channel.name}
                      />
                      <div className='min-w-0 flex-1'>
                        <div className='flex flex-wrap items-center gap-1.5'>
                          <span className='text-[12px] font-medium'>{channel.name}</span>
                          <Badge variant='outline'>#{channel.id}</Badge>
                          <Badge variant='outline'>{channelTypeLabel(t, channel.type)}</Badge>
                          <Badge variant='outline'>{channel.group}</Badge>
                          {channel.status !== 1 ? (
                            <Badge variant='warning'>{t('common.disabled')}</Badge>
                          ) : null}
                        </div>
                        <p className='mt-1 truncate text-[10px] text-subtle' title={channel.models.join(',')}>
                          {channel.models.length > 0 ? channel.models.join(',') : '-'}
                        </p>
                        {bound ? (
                          <div className='mt-2'>
                            <Label htmlFor={`model-route-upstream-${channel.id}`}>
                              {t('console.models.modelRoutesUpstream')}
                            </Label>
                            <SearchableCombobox
                              id={`model-route-upstream-${channel.id}`}
                              value={binding?.upstream ?? ''}
                              options={options}
                              onChange={(value) => updateUpstream(channel.id, value)}
                              placeholder={t('console.models.modelRoutesUpstream')}
                              emptyText={t('console.models.noModelOptions')}
                            />
                            {channel.suggested_upstreams.length > 0 ? (
                              <div className='mt-1 flex flex-wrap gap-1'>
                                {channel.suggested_upstreams.map((model) => (
                                  <button
                                    key={model}
                                    type='button'
                                    className='rounded-sm border border-line px-1.5 py-0.5 font-mono text-[9.5px] text-muted transition-colors hover:border-accent/50 hover:text-accent'
                                    onClick={() => bindSuggested(channel, model)}
                                  >
                                    {t('console.models.modelRoutesMatched', { model })}
                                  </button>
                                ))}
                              </div>
                            ) : null}
                          </div>
                        ) : channel.suggested_upstreams.length > 0 ? (
                          <div className='mt-2 flex flex-wrap gap-1'>
                            {channel.suggested_upstreams.map((model) => (
                              <button
                                key={model}
                                type='button'
                                className='rounded-sm border border-line px-1.5 py-0.5 font-mono text-[9.5px] text-muted transition-colors hover:border-accent/50 hover:text-accent'
                                onClick={() => bindSuggested(channel, model)}
                              >
                                {t('console.models.modelRoutesMatched', { model })}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type='button'
            variant='outline'
            size='sm'
            disabled={saving}
            onClick={props.onClose}
          >
            {t('common.cancel')}
          </Button>
          <Button type='button' size='sm' disabled={saving || loading} onClick={() => void save()}>
            {saving ? <Loader2 className='size-3.5 animate-spin' /> : null}
            {saving ? t('common.saving') : t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
