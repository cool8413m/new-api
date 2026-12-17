'use client'

import {
  ArrowDown,
  ArrowUp,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Workflow,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, EmptyPanel } from '@/components/console/page-header'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { useRemote } from '@/lib/use-remote'

import { RequestProcessingDryRunDialog } from './dry-run-dialog'
import { InstanceEditorDialog } from './instance-editor-dialog'
import { pluginLabel } from './plugin-helpers'
import type {
  RequestPluginInstance,
  RequestPluginInstanceList,
  TaskPluginOption,
} from './types'

type EditorState =
  | { mode: 'create' }
  | { mode: 'edit'; instance: RequestPluginInstance }

export function RequestProcessingPage() {
  const { t, locale } = useI18n()
  const remote = useRemote<RequestPluginInstanceList>('/api/request_plugin/instances', {
    instances: [],
  })
  const pluginsRemote = useRemote<TaskPluginOption[]>('/api/task_plugin_options', [])
  const instances = useMemo(() => remote.data.instances ?? [], [remote.data.instances])
  const plugins = useMemo(
    () => (pluginsRemote.data ?? []).filter((plugin) => plugin.transform === true),
    [pluginsRemote.data]
  )
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [editorError, setEditorError] = useState<string | null>(null)
  const [dryRunOpen, setDryRunOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<RequestPluginInstance | null>(null)

  async function save(next: RequestPluginInstance[]): Promise<string | null> {
    setSaving(true)
    try {
      await api.put('/api/request_plugin/instances', { instances: next })
      remote.refresh()
      return null
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : t('common.error')
      toast.error(message)
      return message
    } finally {
      setSaving(false)
    }
  }

  function move(index: number, offset: -1 | 1) {
    const next = [...instances]
    const target = index + offset
    if (target < 0 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    void save(next)
  }

  function toggle(instance: RequestPluginInstance, enabled: boolean) {
    void save(instances.map((item) => (item.id === instance.id ? { ...item, enabled } : item)))
  }

  function openCreate() {
    setEditorError(null)
    setEditor({ mode: 'create' })
  }

  function openEdit(instance: RequestPluginInstance) {
    setEditorError(null)
    setEditor({ mode: 'edit', instance })
  }

  function closeEditor() {
    if (saving) return
    setEditor(null)
    setEditorError(null)
  }

  async function saveEditor(instance: RequestPluginInstance) {
    if (!editor) return
    let next: RequestPluginInstance[]
    if (editor.mode === 'create') {
      next = [...instances, instance]
    } else {
      next = instances.map((item) => (item.id === editor.instance.id ? instance : item))
    }
    const error = await save(next)
    if (error) {
      setEditorError(error)
      return
    }
    setEditor(null)
    setEditorError(null)
  }

  async function remove() {
    if (!deleteTarget) return
    await save(instances.filter((item) => item.id !== deleteTarget.id))
    setDeleteTarget(null)
  }

  function refreshAll() {
    remote.refresh()
    pluginsRemote.refresh()
  }

  const editingInstance = editor?.mode === 'edit' ? editor.instance : null

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.requestProcessing.title')}
        description={t('console.requestProcessing.subtitle')}
        actions={
          <>
            <Button
              variant='outline'
              size='sm'
              onClick={refreshAll}
              disabled={remote.loading || saving}
            >
              <RefreshCw className={remote.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              {t('common.refresh')}
            </Button>
            <Button
              variant='outline'
              size='sm'
              onClick={() => setDryRunOpen(true)}
              disabled={remote.loading || saving}
            >
              <Play className='size-3.5' />
              {t('console.requestProcessing.dryRun')}
            </Button>
            <Button variant='outline' size='sm' onClick={openCreate} disabled={saving}>
              <Plus className='size-3.5' />
              {t('console.requestProcessing.add')}
            </Button>
          </>
        }
      />

      <div className='space-y-2'>
        {instances.length === 0 ? (
          <EmptyPanel
            icon={<Workflow className='size-5' />}
            title={t('console.requestProcessing.empty')}
            description={t('console.requestProcessing.emptyHint')}
            action={
              <Button size='sm' onClick={openCreate} disabled={saving}>
                <Plus className='size-3.5' />
                {t('console.requestProcessing.add')}
              </Button>
            }
          />
        ) : (
          instances.map((instance, index) => {
            const plugin = plugins.find((item) => item.key === instance.plugin)
            const pluginName = plugin ? pluginLabel(plugin, locale) : instance.plugin
            return (
              <div
                key={instance.id}
                className='flex flex-col gap-3 rounded-md border border-line bg-surface/50 px-4 py-3 md:flex-row md:items-center md:justify-between'
              >
                <div className='min-w-0'>
                  <div className='flex items-center gap-2'>
                    <span className='font-mono text-[10px] text-subtle'>
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <p className='truncate text-[12.5px] font-medium'>{instance.name}</p>
                    <Badge variant='outline'>{pluginName}</Badge>
                    {instance.global ? (
                      <Badge variant='accent'>{t('console.requestProcessing.global')}</Badge>
                    ) : null}
                  </div>
                  <p className='mt-1 truncate font-mono text-[9.5px] text-subtle'>
                    {instance.id}
                    {instance.groups?.length
                      ? ` · ${t('common.group')}: ${instance.groups.join(', ')}`
                      : ''}
                    {instance.models?.length
                      ? ` · ${t('common.model')}: ${instance.models.join(', ')}`
                      : ''}
                  </p>
                </div>
                <div className='flex items-center gap-2'>
                  <Button
                    variant='ghost'
                    size='sm'
                    onClick={() => move(index, -1)}
                    disabled={index === 0 || saving}
                  >
                    <ArrowUp className='size-3.5' />
                  </Button>
                  <Button
                    variant='ghost'
                    size='sm'
                    onClick={() => move(index, 1)}
                    disabled={index === instances.length - 1 || saving}
                  >
                    <ArrowDown className='size-3.5' />
                  </Button>
                  <Switch
                    checked={instance.enabled}
                    disabled={saving}
                    onCheckedChange={(checked) => toggle(instance, checked)}
                  />
                  <Button variant='outline' size='sm' onClick={() => openEdit(instance)} disabled={saving}>
                    <Pencil className='size-3.5' />
                    {t('common.edit')}
                  </Button>
                  <Button
                    variant='ghost'
                    size='sm'
                    className='text-danger'
                    disabled={saving}
                    onClick={() => setDeleteTarget(instance)}
                  >
                    <Trash2 className='size-3.5' />
                  </Button>
                </div>
              </div>
            )
          })
        )}
      </div>

      {editor ? (
        <InstanceEditorDialog
          key={editor.mode === 'create' ? 'create' : editor.instance.id}
          instance={editingInstance}
          plugins={plugins}
          pluginsLoading={pluginsRemote.loading}
          pluginsError={pluginsRemote.error}
          onRetryPlugins={pluginsRemote.refresh}
          saving={saving}
          error={editorError}
          onClose={closeEditor}
          onSave={(instance) => void saveEditor(instance)}
        />
      ) : null}

      {dryRunOpen ? (
        <RequestProcessingDryRunDialog
          plugins={plugins}
          instances={instances}
          onClose={() => setDryRunOpen(false)}
        />
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('common.delete')}
        description={t('console.requestProcessing.deleteConfirm')}
        danger
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          void remove()
        }}
      />
    </div>
  )
}
