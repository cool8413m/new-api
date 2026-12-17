'use client'

import { ArrowLeft, Boxes, Loader2 } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FieldError, FieldHint, Input, Label, Textarea } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useI18n } from '@/i18n/provider'

import {
  defaultConfigJson,
  pluginDescription,
  pluginLabel,
  splitList,
} from './plugin-helpers'
import type { RequestPluginInstance, TaskPluginOption } from './types'

type InstanceEditorDialogProps = {
  instance: RequestPluginInstance | null
  plugins: TaskPluginOption[]
  pluginsLoading: boolean
  pluginsError: string | null
  onRetryPlugins: () => void
  saving: boolean
  error: string | null
  onClose: () => void
  onSave: (instance: RequestPluginInstance) => void
}

export function InstanceEditorDialog(props: InstanceEditorDialogProps) {
  const { t, locale } = useI18n()
  const isEdit = Boolean(props.instance)
  const [pluginKey, setPluginKey] = useState(props.instance?.plugin ?? '')
  const [name, setName] = useState(props.instance?.name ?? '')
  const [enabled, setEnabled] = useState(props.instance?.enabled ?? true)
  const [global, setGlobal] = useState(props.instance ? props.instance.global : true)
  const [groups, setGroups] = useState((props.instance?.groups ?? []).join(', '))
  const [models, setModels] = useState((props.instance?.models ?? []).join(', '))
  const [configText, setConfigText] = useState(() => {
    if (props.instance) return JSON.stringify(props.instance.config ?? {}, null, 2)
    return '{}'
  })
  const [validationError, setValidationError] = useState('')

  const selectedPlugin = props.plugins.find((item) => item.key === pluginKey)
  const hasPluginScope = Boolean(props.instance?.plugin_scope)
  const scopeLocked = hasPluginScope || global

  function pickPlugin(plugin: TaskPluginOption) {
    setPluginKey(plugin.key)
    setName(pluginLabel(plugin, locale))
    setConfigText(defaultConfigJson(plugin))
    setValidationError('')
  }

  function close() {
    if (!props.saving) props.onClose()
  }

  function submit() {
    if (props.saving) return
    if (!pluginKey) {
      setValidationError(t('console.requestProcessing.pluginRequired'))
      return
    }
    const trimmedName = name.trim()
    if (!trimmedName || [...trimmedName].length > 64) {
      setValidationError(t('console.requestProcessing.nameRequired'))
      return
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(configText.trim() || '{}')
    } catch {
      setValidationError(t('console.requestProcessing.invalidJson'))
      return
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setValidationError(t('console.requestProcessing.configObject'))
      return
    }
    const config = parsed as Record<string, unknown>
    const nextGroups = global ? [] : splitList(groups)
    const nextModels = splitList(models)
    const instance: RequestPluginInstance = props.instance
      ? {
          ...props.instance,
          name: trimmedName,
          enabled,
          global,
          groups: nextGroups,
          models: nextModels,
          config,
        }
      : {
          id: '',
          name: trimmedName,
          plugin: pluginKey,
          enabled,
          global,
          groups: nextGroups,
          models: nextModels,
          config,
        }
    props.onSave(instance)
  }

  if (!isEdit && !pluginKey) {
    return (
      <Dialog
        open
        onOpenChange={(open) => {
          if (!open) close()
        }}
      >
        <DialogContent className='max-h-[90vh] max-w-2xl overflow-y-auto'>
          <DialogHeader>
            <DialogTitle>{t('console.requestProcessing.add')}</DialogTitle>
            <DialogDescription>{t('console.requestProcessing.addHint')}</DialogDescription>
          </DialogHeader>

          {props.pluginsLoading ? (
            <p className='flex items-center justify-center gap-2 py-10 text-[12px] text-subtle'>
              <Loader2 className='size-3.5 animate-spin' />
              {t('common.loading')}
            </p>
          ) : props.pluginsError ? (
            <div className='space-y-3 py-6 text-center'>
              <p className='text-[12px] text-muted'>
                {t('console.requestProcessing.pluginsUnavailable')}
              </p>
              <FieldError className='mt-0'>{props.pluginsError}</FieldError>
              <Button type='button' variant='outline' size='sm' onClick={props.onRetryPlugins}>
                {t('common.retry')}
              </Button>
            </div>
          ) : props.plugins.length === 0 ? (
            <p className='rounded-sm border border-dashed border-line px-4 py-10 text-center text-[12px] text-subtle'>
              {t('console.requestProcessing.noPlugins')}
            </p>
          ) : (
            <div className='space-y-3'>
              <p className='text-[11px] font-medium uppercase tracking-[0.12em] text-subtle'>
                {t('console.requestProcessing.pickPlugin')}
              </p>
              <div className='grid gap-2 sm:grid-cols-2'>
                {props.plugins.map((plugin) => {
                  const description = pluginDescription(plugin, locale)
                  return (
                    <Button
                      key={plugin.key}
                      type='button'
                      variant='outline'
                      className='h-auto w-full items-start justify-start gap-3 whitespace-normal p-3 text-left'
                      onClick={() => pickPlugin(plugin)}
                    >
                      <span className='mt-0.5 grid size-8 shrink-0 place-items-center rounded-sm border border-line bg-canvas text-accent'>
                        <Boxes className='size-4' />
                      </span>
                      <span className='min-w-0 flex-1'>
                        <span className='flex flex-wrap items-center gap-2 text-[12.5px] font-medium'>
                          {pluginLabel(plugin, locale)}
                          <span className='font-mono text-[9px] font-normal text-subtle'>
                            {plugin.key}
                          </span>
                        </span>
                        {description ? (
                          <span className='mt-1 block text-[11px] font-normal leading-5 text-muted'>
                            {description}
                          </span>
                        ) : null}
                      </span>
                    </Button>
                  )
                })}
              </div>
            </div>
          )}

          <DialogFooter>
            <Button type='button' variant='outline' size='sm' onClick={close}>
              {t('common.cancel')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    )
  }

  const description = isEdit
    ? t('console.requestProcessing.editHint')
    : pluginDescription(selectedPlugin, locale) || t('console.requestProcessing.addHint')
  let displayedPluginName = pluginKey
  if (selectedPlugin) {
    displayedPluginName = pluginLabel(selectedPlugin, locale)
  } else if (isEdit && props.instance) {
    displayedPluginName = props.instance.plugin
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent className='max-h-[90vh] max-w-lg overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>
            {isEdit ? t('console.requestProcessing.edit') : t('console.requestProcessing.add')}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className='space-y-3'>
          <div>
            <Label>{t('console.requestProcessing.plugin')}</Label>
            <div className='flex items-center justify-between gap-3 rounded-sm border border-line bg-canvas/40 px-3 py-2'>
              <div className='min-w-0'>
                <p className='truncate text-[12.5px] font-medium'>{displayedPluginName}</p>
                <p className='truncate font-mono text-[9.5px] text-subtle'>{pluginKey}</p>
              </div>
              {!isEdit ? (
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  disabled={props.saving}
                  onClick={() => {
                    setPluginKey('')
                    setValidationError('')
                  }}
                >
                  <ArrowLeft className='size-3.5' />
                  {t('console.requestProcessing.changePlugin')}
                </Button>
              ) : null}
            </div>
          </div>

          <div>
            <Label htmlFor='instance-name'>{t('common.name')}</Label>
            <Input
              id='instance-name'
              value={name}
              maxLength={64}
              disabled={props.saving}
              onChange={(event) => {
                setName(event.target.value)
                setValidationError('')
              }}
            />
          </div>

          <div className='grid gap-3 sm:grid-cols-2'>
            <div className='flex items-center justify-between gap-3 rounded-sm border border-line px-3 py-2'>
              <div>
                <p className='text-[12.5px] font-medium'>{t('common.enabled')}</p>
                <p className='mt-0.5 text-[10.5px] leading-4 text-muted'>
                  {t('console.requestProcessing.enabledHint')}
                </p>
              </div>
              <Switch
                checked={enabled}
                disabled={props.saving}
                aria-label={t('common.enabled')}
                onCheckedChange={setEnabled}
              />
            </div>
            <div className='flex items-center justify-between gap-3 rounded-sm border border-line px-3 py-2'>
              <div>
                <p className='text-[12.5px] font-medium'>{t('console.requestProcessing.global')}</p>
                <p className='mt-0.5 text-[10.5px] leading-4 text-muted'>
                  {hasPluginScope
                    ? t('console.requestProcessing.pluginScopeHint')
                    : t('console.requestProcessing.globalHint')}
                </p>
              </div>
              <Switch
                checked={global}
                disabled={props.saving || hasPluginScope}
                aria-label={t('console.requestProcessing.global')}
                onCheckedChange={setGlobal}
              />
            </div>
          </div>

          <div className='grid gap-3 sm:grid-cols-2'>
            <div>
              <Label htmlFor='instance-groups'>{t('console.requestProcessing.groups')}</Label>
              <Input
                id='instance-groups'
                value={groups}
                disabled={props.saving || scopeLocked}
                placeholder='default, vip'
                onChange={(event) => setGroups(event.target.value)}
              />
              <FieldHint>{t('console.requestProcessing.groupsHint')}</FieldHint>
            </div>
            <div>
              <Label htmlFor='instance-models'>{t('console.requestProcessing.models')}</Label>
              <Input
                id='instance-models'
                value={models}
                disabled={props.saving || hasPluginScope}
                placeholder='gpt-5.2, claude-*'
                onChange={(event) => setModels(event.target.value)}
              />
              <FieldHint>{t('console.requestProcessing.modelsHint')}</FieldHint>
            </div>
          </div>

          <div>
            <Label htmlFor='instance-config'>{t('console.requestProcessing.config')}</Label>
            <Textarea
              id='instance-config'
              rows={8}
              value={configText}
              disabled={props.saving}
              className='font-mono text-[11px]'
              onChange={(event) => {
                setConfigText(event.target.value)
                setValidationError('')
              }}
            />
            <FieldHint>{t('console.requestProcessing.configHint')}</FieldHint>
          </div>

          {props.error ? (
            <FieldError className='whitespace-pre-wrap'>{props.error}</FieldError>
          ) : null}
          {validationError ? <FieldError>{validationError}</FieldError> : null}
        </div>

        <DialogFooter>
          <Button type='button' variant='outline' size='sm' disabled={props.saving} onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button
            type='button'
            size='sm'
            disabled={props.saving || !pluginKey}
            onClick={submit}
          >
            {props.saving ? <Loader2 className='size-3.5 animate-spin' /> : null}
            {props.saving ? t('common.saving') : t('common.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
