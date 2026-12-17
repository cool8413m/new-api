'use client'

import {
  Activity,
  Boxes,
  Layers,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Store,
  Trash2,
  Upload,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader } from '@/components/console/page-header'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/utils'
import { useRemote } from '@/lib/use-remote'

import { MarketplaceSourcesDialog } from './marketplace-sources-dialog'
import { PluginDryRunDialog } from './plugin-dryrun-dialog'
import { PluginUploadDialog } from './plugin-upload-dialog'
import { RuntimeStatusDialog } from './runtime-status-dialog'

type PluginMeta = {
  key: string
  name: string
  version: string
  author?: { name: string }
  description?: Record<string, string>
  models?: string[] | null
}

type PluginItem = {
  meta: PluginMeta
  enabled: boolean
  active: boolean
  source: string
  runtime_status: string
  runtime_error?: string
  channel_count: number
  remark: string
  task?: boolean
  provider?: boolean
  transform?: boolean
}

type PluginVersion = {
  id: number
  key: string
  version: string
  active: boolean
  enabled: boolean
  remark?: string
  created_at?: number
}

export function PluginsPage() {
  const { t, locale } = useI18n()
  const remote = useRemote<PluginItem[]>('/api/plugin/task', [])
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState('')
  const [versionTarget, setVersionTarget] = useState<PluginItem | null>(null)
  const [versions, setVersions] = useState<PluginVersion[] | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ plugin: PluginItem; version: string } | null>(null)
  const [uploadTarget, setUploadTarget] = useState<{ pluginKey?: string } | null>(null)
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const [runtimeOpen, setRuntimeOpen] = useState(false)
  const [dryRunTarget, setDryRunTarget] = useState<PluginItem | null>(null)

  const plugins = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return remote.data ?? []
    return (remote.data ?? []).filter(
      (plugin) =>
        plugin.meta.name.toLowerCase().includes(normalized) ||
        plugin.meta.key.toLowerCase().includes(normalized) ||
        (plugin.meta.author?.name ?? '').toLowerCase().includes(normalized)
    )
  }, [remote.data, query])

  async function toggle(plugin: PluginItem, enabled: boolean) {
    setBusy(plugin.meta.key)
    try {
      await api.post(`/api/plugin/task/${encodeURIComponent(plugin.meta.key)}/status`, { enabled })
      toast.success(t('common.success'))
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy('')
    }
  }

  async function openVersions(plugin: PluginItem) {
    setVersionTarget(plugin)
    setVersions(null)
    try {
      setVersions(
        await api.get<PluginVersion[]>(`/api/plugin/task/${encodeURIComponent(plugin.meta.key)}/versions`)
      )
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function activate(plugin: PluginItem, version: string) {
    setBusy(version)
    try {
      await api.post(`/api/plugin/task/${encodeURIComponent(plugin.meta.key)}/activate`, { version })
      toast.success(t('common.success'))
      remote.refresh()
      await openVersions(plugin)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy('')
    }
  }

  async function removeVersion() {
    if (!deleteTarget) return
    try {
      await api.delete(
        `/api/plugin/task/${encodeURIComponent(deleteTarget.plugin.meta.key)}/versions/${encodeURIComponent(deleteTarget.version)}`
      )
      toast.success(t('common.success'))
      remote.refresh()
      if (versionTarget) await openVersions(versionTarget)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.plugins.title')}
        description={t('console.plugins.subtitle')}
        actions={
          <>
            <Button variant='outline' size='sm' onClick={() => setSourcesOpen(true)}>
              <Store className='size-3.5' />
              {t('console.plugins.marketplaceSources')}
            </Button>
            <Button variant='outline' size='sm' onClick={() => setRuntimeOpen(true)}>
              <Activity className='size-3.5' />
              {t('console.plugins.runtimeStatus')}
            </Button>
            <Button variant='outline' size='sm' onClick={remote.refresh} disabled={remote.loading}>
              <RefreshCw className={remote.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              {t('common.refresh')}
            </Button>
            <Button size='sm' onClick={() => setUploadTarget({})}>
              <Upload className='size-3.5' />
              {t('console.plugins.upload')}
            </Button>
          </>
        }
      />

      <div className='relative w-full max-w-[300px]'>
        <Search className='absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-subtle' />
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('console.plugins.searchPlaceholder')}
          className='h-9 pl-9 text-[12px]'
        />
      </div>

      <div className='mt-3 overflow-hidden rounded-md border border-line bg-surface/50 backdrop-blur-xl'>
        <Table>
          <TableHeader>
            <TableRow className='hover:bg-transparent'>
              <TableHead className='pl-5'>{t('common.name')}</TableHead>
              <TableHead>{t('console.plugins.capabilities')}</TableHead>
              <TableHead className='hidden md:table-cell'>{t('console.plugins.runtime')}</TableHead>
              <TableHead className='hidden text-right lg:table-cell'>{t('console.plugins.channels')}</TableHead>
              <TableHead className='w-16 text-right'>{t('common.enabled')}</TableHead>
              <TableHead className='w-36 text-right'>{t('common.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {plugins.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className='py-12 text-center text-[11px] text-subtle'>
                  {remote.loading ? t('common.loading') : t('console.plugins.empty')}
                </TableCell>
              </TableRow>
            ) : (
              plugins.map((plugin) => (
                <TableRow key={plugin.meta.key}>
                  <TableCell className='pl-5'>
                    <div className='flex items-center gap-2.5'>
                      <span className='grid size-8 place-items-center rounded-md border border-line bg-canvas text-accent'>
                        <Boxes className='size-4' />
                      </span>
                      <div className='min-w-0'>
                        <p className='truncate text-[12px] font-medium'>{plugin.meta.name}</p>
                        <p className='truncate font-mono text-[9px] text-subtle'>
                          {plugin.meta.key} · v{plugin.meta.version} · {plugin.meta.author?.name || '—'}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className='flex flex-wrap gap-1'>
                      {plugin.task ? <Badge variant='outline'>task</Badge> : null}
                      {plugin.provider ? <Badge variant='outline'>provider</Badge> : null}
                      {plugin.transform ? <Badge variant='outline'>transform</Badge> : null}
                    </div>
                  </TableCell>
                  <TableCell className='hidden md:table-cell'>
                    <Badge
                      variant={
                        plugin.runtime_status === 'registered'
                          ? 'success'
                          : plugin.runtime_status === 'compile_failed'
                            ? 'danger'
                            : 'outline'
                      }
                    >
                      {plugin.runtime_status}
                    </Badge>
                  </TableCell>
                  <TableCell className='hidden text-right font-mono text-[10.5px] text-muted lg:table-cell'>
                    {plugin.channel_count}
                  </TableCell>
                  <TableCell className='text-right'>
                    <Switch
                      checked={plugin.enabled}
                      disabled={busy === plugin.meta.key}
                      onCheckedChange={(checked) => toggle(plugin, checked)}
                    />
                  </TableCell>
                  <TableCell className='text-right'>
                    <div className='flex items-center justify-end gap-1'>
                      <Button
                        variant='ghost'
                        size='icon-sm'
                        title={t('console.plugins.dryRun')}
                        aria-label={t('console.plugins.dryRun')}
                        onClick={() => setDryRunTarget(plugin)}
                      >
                        <Play className='size-3.5' />
                      </Button>
                      <Button
                        variant='ghost'
                        size='icon-sm'
                        title={t('console.plugins.update')}
                        aria-label={t('console.plugins.update')}
                        onClick={() => setUploadTarget({ pluginKey: plugin.meta.key })}
                      >
                        <Upload className='size-3.5' />
                      </Button>
                      <Button variant='ghost' size='sm' onClick={() => openVersions(plugin)}>
                        {busy === plugin.meta.key ? (
                          <Loader2 className='size-3.5 animate-spin' />
                        ) : (
                          <Layers className='size-3.5' />
                        )}
                        {t('console.plugins.versions')}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <Dialog open={Boolean(versionTarget)} onOpenChange={(open) => !open && setVersionTarget(null)}>
        <DialogContent className='max-w-lg'>
          <DialogHeader>
            <DialogTitle>{versionTarget?.meta.name}</DialogTitle>
            <DialogDescription>{t('console.plugins.versionsHint')}</DialogDescription>
          </DialogHeader>
          <div className='space-y-2'>
            {versions === null ? (
              <p className='py-6 text-center text-[11px] text-subtle'>{t('common.loading')}</p>
            ) : versions.length === 0 ? (
              <p className='py-6 text-center text-[11px] text-subtle'>{t('console.plugins.noVersions')}</p>
            ) : (
              versions.map((version) => (
                <div
                  key={version.id}
                  className='flex items-center justify-between gap-3 rounded-sm border border-line px-3 py-2'
                >
                  <div>
                    <p className='font-mono text-[11px]'>v{version.version}</p>
                    <p className='text-[9.5px] text-subtle'>
                      {version.created_at ? formatDate(version.created_at * 1000, locale) : '—'}
                      {version.remark ? ` · ${version.remark}` : ''}
                    </p>
                  </div>
                  <div className='flex items-center gap-2'>
                    {version.active ? <Badge variant='success'>{t('console.plugins.active')}</Badge> : null}
                    {!version.active ? (
                      <Button
                        variant='outline'
                        size='sm'
                        disabled={busy === version.version}
                        onClick={() => versionTarget && activate(versionTarget, version.version)}
                      >
                        {t('console.plugins.activate')}
                      </Button>
                    ) : null}
                    <Button
                      variant='ghost'
                      size='sm'
                      className='text-danger'
                      onClick={() =>
                        versionTarget &&
                        setDeleteTarget({ plugin: versionTarget, version: version.version })
                      }
                    >
                      <Trash2 className='size-3.5' />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('common.delete')}
        description={t('console.plugins.deleteVersionConfirm')}
        danger
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={removeVersion}
      />

      {uploadTarget ? (
        <PluginUploadDialog
          key={uploadTarget.pluginKey ?? 'new'}
          pluginKey={uploadTarget.pluginKey}
          onClose={() => setUploadTarget(null)}
          onUploaded={() => remote.refresh()}
        />
      ) : null}
      {sourcesOpen ? <MarketplaceSourcesDialog onClose={() => setSourcesOpen(false)} /> : null}
      {runtimeOpen ? <RuntimeStatusDialog onClose={() => setRuntimeOpen(false)} /> : null}
      {dryRunTarget ? (
        <PluginDryRunDialog
          plugin={{ key: dryRunTarget.meta.key, name: dryRunTarget.meta.name }}
          onClose={() => setDryRunTarget(null)}
        />
      ) : null}
    </div>
  )
}
