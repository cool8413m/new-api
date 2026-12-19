'use client'

import { Database, Plus, RefreshCw, Save, Trash2, UploadCloud } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, StatCard } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { toBcp47, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { useRemote } from '@/lib/use-remote'
import { formatDate, formatNumber } from '@/lib/utils'
import { ChannelTypeSelect } from '@/features/console/channels/channel-types'

type SettingEntry = {
  key: string
  value: string
  default: string
  description: string
}

type Backend = {
  id: number
  name: string
  provider: string
  region_label: string
  endpoint: string
  bucket: string
  region: string
  prefix: string
  public_base_url: string
  path_style: boolean
  presign_ttl_seconds: number
  enabled: boolean
  has_access_key: boolean
  has_secret_key: boolean
  created_at: number
  updated_at: number
}

type BackendDraft = {
  id: number
  name: string
  provider: string
  region_label: string
  endpoint: string
  bucket: string
  region: string
  prefix: string
  access_key: string
  secret_key: string
  public_base_url: string
  path_style: boolean
  presign_ttl_seconds: number
  enabled: boolean
}

type StorageRoute = {
  id: number
  name: string
  match_type: string
  match_value: string
  backend_id: number
  priority: number
  enabled: boolean
}

type FileAsset = {
  id: number
  user_id: number
  request_id: string
  task_id: string
  direction: string
  channel_id: number
  channel_type: number
  plugin_key: string
  model_name: string
  artifact_key: string
  backend_id: number
  bucket: string
  object_key: string
  mime_type: string
  size: number
  status: string
  error: string
  created_at: number
  url: string
}

type TransferJob = {
  id: number
  task_id: string
  asset_id: number
  operation: string
  status: string
  attempts: number
  max_attempts: number
  last_error: string
  created_at: number
  updated_at: number
}

const emptyBackend: BackendDraft = {
  id: 0,
  name: '',
  provider: 's3',
  region_label: 'default',
  endpoint: '',
  bucket: '',
  region: 'us-east-1',
  prefix: '',
  access_key: '',
  secret_key: '',
  public_base_url: '',
  path_style: true,
  presign_ttl_seconds: 900,
  enabled: true,
}

const emptyRoute: StorageRoute = {
  id: 0,
  name: '',
  match_type: 'default',
  match_value: '',
  backend_id: 0,
  priority: 100,
  enabled: true,
}

const storageSettingKeys = new Set([
  'file_storage.enabled',
  'file_storage.input_transfer_enabled',
  'file_storage.output_transfer_enabled',
  'file_storage.max_file_mb',
])

const providerOptions = ['s3', 'minio', 'oss', 'cos', 'r2']
const regionOptions = ['default', 'domestic', 'overseas']
const matchTypeOptions = ['default', 'channel_id', 'channel_type', 'plugin', 'model', 'group']

function formatBytes(value: number) {
  if (!value) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let size = value
  let idx = 0
  while (size >= 1024 && idx < units.length - 1) {
    size /= 1024
    idx++
  }
  return `${size.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`
}

export function FileStoragePage(props: { locale: Locale }) {
  const { t } = useI18n()
  const locale = toBcp47(props.locale)
  const settingsRemote = useRemote<{ entries: SettingEntry[] }>('/api/custom/settings', { entries: [] })
  const backendsRemote = useRemote<{ items: Backend[] }>('/api/custom/storage/backends', { items: [] })
  const routesRemote = useRemote<{ items: StorageRoute[] }>('/api/custom/storage/routes', { items: [] })
  const assetsRemote = useRemote<{ items: FileAsset[]; total: number }>(
    '/api/custom/storage/assets?limit=50',
    { items: [], total: 0 }
  )
  const jobsRemote = useRemote<{ items: TransferJob[]; total: number }>(
    '/api/custom/storage/jobs',
    { items: [], total: 0 }
  )
  const statsRemote = useRemote<{
    assets: number
    total_size: number
    backends: number
    routes: number
    failed_jobs: number
  }>('/api/custom/storage/stats', {
    assets: 0,
    total_size: 0,
    backends: 0,
    routes: 0,
    failed_jobs: 0,
  })

  const [settingsDraft, setSettingsDraft] = useState<Record<string, string>>({})
  const [savingSettings, setSavingSettings] = useState(false)
  const [backendDialog, setBackendDialog] = useState(false)
  const [backendDraft, setBackendDraft] = useState<BackendDraft>(emptyBackend)
  const [savingBackend, setSavingBackend] = useState(false)
  const [routeDialog, setRouteDialog] = useState(false)
  const [routeDraft, setRouteDraft] = useState<StorageRoute>(emptyRoute)
  const [savingRoute, setSavingRoute] = useState(false)
  const [deleteBackend, setDeleteBackend] = useState<Backend | null>(null)
  const [deleteRoute, setDeleteRoute] = useState<StorageRoute | null>(null)
  const [deleteAsset, setDeleteAsset] = useState<FileAsset | null>(null)

  const storageSettings = useMemo(
    () => settingsRemote.data.entries.filter((entry) => storageSettingKeys.has(entry.key)),
    [settingsRemote.data.entries]
  )
  const backendNames = useMemo(
    () => new Map(backendsRemote.data.items.map((backend) => [backend.id, backend.name])),
    [backendsRemote.data.items]
  )

  function enumLabel(prefix: string, value: string) {
    const key = `${prefix}.${value}`
    const label = t(key)
    return label === key ? value : label
  }

  function settingValue(entry: SettingEntry) {
    return settingsDraft[entry.key] ?? entry.value
  }

  function refreshAll() {
    settingsRemote.refresh()
    backendsRemote.refresh()
    routesRemote.refresh()
    assetsRemote.refresh()
    jobsRemote.refresh()
    statsRemote.refresh()
  }

  async function saveSettings() {
    setSavingSettings(true)
    try {
      const values = Object.fromEntries(storageSettings.map((entry) => [entry.key, settingValue(entry)]))
      await api.put('/api/custom/settings', { values })
      settingsRemote.refresh()
      toast.success(t('console.fileStorage.settings.saved'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingSettings(false)
    }
  }

  function openCreateBackend() {
    setBackendDraft({ ...emptyBackend })
    setBackendDialog(true)
  }

  function openEditBackend(backend: Backend) {
    setBackendDraft({
      ...backend,
      access_key: '',
      secret_key: '',
    })
    setBackendDialog(true)
  }

  async function saveBackend() {
    setSavingBackend(true)
    try {
      await api.post('/api/custom/storage/backends', backendDraft)
      setBackendDialog(false)
      backendsRemote.refresh()
      statsRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingBackend(false)
    }
  }

  async function testBackend(id: number) {
    try {
      await api.post(`/api/custom/storage/backends/${id}/test`)
      toast.success(t('console.fileStorage.backends.testSuccess'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function removeBackend() {
    if (!deleteBackend) return
    try {
      await api.delete(`/api/custom/storage/backends/${deleteBackend.id}`)
      setDeleteBackend(null)
      backendsRemote.refresh()
      statsRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  function openCreateRoute() {
    const firstBackend = backendsRemote.data.items[0]?.id ?? 0
    setRouteDraft({ ...emptyRoute, backend_id: firstBackend })
    setRouteDialog(true)
  }

  function openEditRoute(route: StorageRoute) {
    setRouteDraft({ ...route })
    setRouteDialog(true)
  }

  async function saveRoute() {
    setSavingRoute(true)
    try {
      await api.post('/api/custom/storage/routes', routeDraft)
      setRouteDialog(false)
      routesRemote.refresh()
      statsRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSavingRoute(false)
    }
  }

  async function removeRoute() {
    if (!deleteRoute) return
    try {
      await api.delete(`/api/custom/storage/routes/${deleteRoute.id}`)
      setDeleteRoute(null)
      routesRemote.refresh()
      statsRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function removeAsset() {
    if (!deleteAsset) return
    try {
      await api.delete(`/api/custom/storage/assets/${deleteAsset.id}`)
      setDeleteAsset(null)
      assetsRemote.refresh()
      statsRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function openAsset(asset: FileAsset) {
    try {
      const result = await api.get<{ url: string }>(`/api/custom/storage/assets/${asset.id}/url`)
      if (result.url) {
        window.open(result.url, '_blank', 'noopener,noreferrer')
      } else {
        toast.error(t('console.fileStorage.assets.noUrl'))
      }
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function retryJob(id: number) {
    try {
      await api.post(`/api/custom/storage/jobs/${id}/retry`)
      jobsRemote.refresh()
      assetsRemote.refresh()
      statsRemote.refresh()
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.fileStorage.title')}
        description={t('console.fileStorage.subtitle')}
        actions={
          <Button variant='outline' size='sm' onClick={refreshAll}>
            <RefreshCw className='size-3.5' />
            {t('common.refresh')}
          </Button>
        }
      />

      <div className='grid gap-3 sm:grid-cols-2 xl:grid-cols-4'>
        <StatCard
          label={t('console.fileStorage.stats.assets')}
          value={formatNumber(statsRemote.data.assets, locale)}
          icon={<Database className='size-4' />}
        />
        <StatCard
          label={t('console.fileStorage.stats.size')}
          value={formatBytes(statsRemote.data.total_size)}
          icon={<UploadCloud className='size-4' />}
        />
        <StatCard
          label={t('console.fileStorage.stats.backends')}
          value={String(statsRemote.data.backends)}
        />
        <StatCard
          label={t('console.fileStorage.stats.failedJobs')}
          value={String(statsRemote.data.failed_jobs)}
        />
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.fileStorage.settings.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.fileStorage.settings.description')}</p>
          </div>
          <Button size='sm' onClick={saveSettings} disabled={savingSettings}>
            <Save className='size-3.5' />
            {t('common.save')}
          </Button>
        </CardHeader>
        <CardContent className='grid gap-3 md:grid-cols-2 xl:grid-cols-4'>
          {storageSettings.map((entry) => {
            const isBool = entry.default === 'true' || entry.default === 'false'
            return (
              <div key={entry.key} className='rounded-sm border border-line/70 p-3'>
                <div className='flex items-start justify-between gap-3'>
                  <div>
                    <Label className='mb-0.5'>
                      {t(`console.fileStorage.setting.${entry.key}`) === `console.fileStorage.setting.${entry.key}`
                        ? entry.key
                        : t(`console.fileStorage.setting.${entry.key}`)}
                    </Label>
                    <p className='text-[10px] leading-4 text-subtle'>{entry.description}</p>
                  </div>
                  {isBool ? (
                    <Switch
                      checked={settingValue(entry) === 'true'}
                      onCheckedChange={(checked) =>
                        setSettingsDraft((current) => ({
                          ...current,
                          [entry.key]: checked ? 'true' : 'false',
                        }))
                      }
                    />
                  ) : null}
                </div>
                {!isBool ? (
                  <Input
                    className='mt-2 h-9'
                    type='number'
                    value={settingValue(entry)}
                    onChange={(event) =>
                      setSettingsDraft((current) => ({
                        ...current,
                        [entry.key]: event.target.value,
                      }))
                    }
                  />
                ) : null}
              </div>
            )
          })}
        </CardContent>
      </Card>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.fileStorage.backends.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.fileStorage.backends.description')}</p>
          </div>
          <Button size='sm' onClick={openCreateBackend}>
            <Plus className='size-3.5' />
            {t('console.fileStorage.backends.add')}
          </Button>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.fileStorage.backends.name')}</TableHead>
                <TableHead>{t('console.fileStorage.backends.provider')}</TableHead>
                <TableHead>{t('console.fileStorage.backends.region')}</TableHead>
                <TableHead>{t('console.fileStorage.backends.bucket')}</TableHead>
                <TableHead>{t('console.fileStorage.backends.enabled')}</TableHead>
                <TableHead className='text-right'>{t('console.fileStorage.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {backendsRemote.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className='py-10 text-center text-[11px] text-subtle'>
                    {backendsRemote.loading ? t('common.loading') : t('console.fileStorage.backends.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                backendsRemote.data.items.map((backend) => (
                  <TableRow key={backend.id}>
                    <TableCell className='pl-5'>
                      <div className='font-medium'>{backend.name}</div>
                      <div className='max-w-[280px] truncate font-mono text-[10px] text-subtle'>{backend.endpoint}</div>
                    </TableCell>
                    <TableCell className='text-[11px]'>
                      {enumLabel('console.fileStorage.provider', backend.provider)}
                    </TableCell>
                    <TableCell className='text-[11px]'>
                      {enumLabel('console.fileStorage.region', backend.region_label)}
                    </TableCell>
                    <TableCell className='font-mono text-[11px]'>{backend.bucket}</TableCell>
                    <TableCell>
                      <Badge variant={backend.enabled ? 'success' : 'default'}>
                        {backend.enabled ? t('common.enabled') : t('common.disabled')}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='inline-flex gap-1'>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px]' onClick={() => testBackend(backend.id)}>
                          {t('console.fileStorage.backends.test')}
                        </Button>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px]' onClick={() => openEditBackend(backend)}>
                          {t('common.edit')}
                        </Button>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px] text-danger' onClick={() => setDeleteBackend(backend)}>
                          <Trash2 className='size-3' />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.fileStorage.routes.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.fileStorage.routes.description')}</p>
          </div>
          <Button size='sm' onClick={openCreateRoute} disabled={backendsRemote.data.items.length === 0}>
            <Plus className='size-3.5' />
            {t('console.fileStorage.routes.add')}
          </Button>
        </CardHeader>
        <CardContent className='p-0'>
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-5'>{t('console.fileStorage.routes.matchType')}</TableHead>
                <TableHead>{t('console.fileStorage.routes.matchValue')}</TableHead>
                <TableHead>{t('console.fileStorage.routes.backend')}</TableHead>
                <TableHead>{t('console.fileStorage.routes.priority')}</TableHead>
                <TableHead>{t('console.fileStorage.backends.enabled')}</TableHead>
                <TableHead className='text-right'>{t('console.fileStorage.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {routesRemote.data.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className='py-8 text-center text-[11px] text-subtle'>
                    {t('console.fileStorage.routes.empty')}
                  </TableCell>
                </TableRow>
              ) : (
                routesRemote.data.items.map((route) => (
                  <TableRow key={route.id}>
                    <TableCell className='pl-5 text-[11px]'>{t(`console.fileStorage.match.${route.match_type}`)}</TableCell>
                    <TableCell className='font-mono text-[11px]'>{route.match_value || '-'}</TableCell>
                    <TableCell className='text-[11px]'>{backendNames.get(route.backend_id) ?? `#${route.backend_id}`}</TableCell>
                    <TableCell className='font-mono text-[11px]'>{route.priority}</TableCell>
                    <TableCell>
                      <Badge variant={route.enabled ? 'success' : 'default'}>
                        {route.enabled ? t('common.enabled') : t('common.disabled')}
                      </Badge>
                    </TableCell>
                    <TableCell className='text-right'>
                      <div className='inline-flex gap-1'>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px]' onClick={() => openEditRoute(route)}>
                          {t('common.edit')}
                        </Button>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px] text-danger' onClick={() => setDeleteRoute(route)}>
                          <Trash2 className='size-3' />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className='mt-4 grid gap-4 xl:grid-cols-2'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.fileStorage.assets.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.fileStorage.assets.description')}</p>
            </div>
          </CardHeader>
          <CardContent className='p-0'>
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='pl-5'>{t('console.fileStorage.assets.file')}</TableHead>
                  <TableHead>{t('console.fileStorage.assets.direction')}</TableHead>
                  <TableHead>{t('console.fileStorage.assets.status')}</TableHead>
                  <TableHead className='text-right'>{t('console.fileStorage.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assetsRemote.data.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className='py-8 text-center text-[11px] text-subtle'>
                      {t('console.fileStorage.assets.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  assetsRemote.data.items.map((asset) => (
                    <TableRow key={asset.id}>
                      <TableCell className='pl-5'>
                        <div className='font-mono text-[10.5px]'>{asset.task_id || asset.request_id || `#${asset.id}`}</div>
                        <div className='text-[10px] text-subtle'>
                          {asset.artifact_key || '-'} · {formatBytes(asset.size)} · {asset.mime_type || '-'}
                        </div>
                      </TableCell>
                      <TableCell className='text-[11px]'>
                        {enumLabel('console.fileStorage.direction', asset.direction)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={asset.status === 'stored' ? 'success' : asset.status === 'failed' ? 'danger' : 'warning'}>
                          {enumLabel('console.fileStorage.assetStatus', asset.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-right'>
                        <div className='inline-flex gap-1'>
                          <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px]' onClick={() => openAsset(asset)}>
                            {t('console.fileStorage.assets.open')}
                          </Button>
                          <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px] text-danger' onClick={() => setDeleteAsset(asset)}>
                            <Trash2 className='size-3' />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.fileStorage.jobs.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.fileStorage.jobs.description')}</p>
            </div>
          </CardHeader>
          <CardContent className='p-0'>
            <Table>
              <TableHeader>
                <TableRow className='hover:bg-transparent'>
                  <TableHead className='pl-5'>{t('console.fileStorage.jobs.task')}</TableHead>
                  <TableHead>{t('console.fileStorage.jobs.status')}</TableHead>
                  <TableHead>{t('console.fileStorage.jobs.attempts')}</TableHead>
                  <TableHead className='text-right'>{t('console.fileStorage.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {jobsRemote.data.items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className='py-8 text-center text-[11px] text-subtle'>
                      {t('console.fileStorage.jobs.empty')}
                    </TableCell>
                  </TableRow>
                ) : (
                  jobsRemote.data.items.map((job) => (
                    <TableRow key={job.id}>
                      <TableCell className='pl-5'>
                        <div className='font-mono text-[10.5px]'>{job.task_id || `#${job.id}`}</div>
                        <div className='text-[10px] text-subtle'>
                          {job.created_at ? formatDate(job.created_at * 1000, locale) : '-'}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={job.status === 'succeeded' ? 'success' : job.status === 'failed' ? 'danger' : 'warning'}>
                          {enumLabel('console.fileStorage.jobStatus', job.status)}
                        </Badge>
                        {job.last_error ? (
                          <div className='mt-1 max-w-[180px] truncate text-[9.5px] text-danger' title={job.last_error}>
                            {job.last_error}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className='font-mono text-[11px]'>
                        {job.attempts}/{job.max_attempts}
                      </TableCell>
                      <TableCell className='text-right'>
                        <Button size='sm' variant='ghost' className='h-7 px-2 text-[10.5px]' onClick={() => retryJob(job.id)}>
                          {t('console.fileStorage.jobs.retry')}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Dialog open={backendDialog} onOpenChange={setBackendDialog}>
        <DialogContent className='max-w-2xl'>
          <DialogHeader>
            <DialogTitle>
              {backendDraft.id ? t('console.fileStorage.backends.edit') : t('console.fileStorage.backends.add')}
            </DialogTitle>
            <DialogDescription>{t('console.fileStorage.backends.dialogDescription')}</DialogDescription>
          </DialogHeader>
          <div className='grid gap-3 sm:grid-cols-2'>
            <div>
              <Label>{t('console.fileStorage.backends.name')}</Label>
              <Input
                value={backendDraft.name}
                onChange={(event) => setBackendDraft((current) => ({ ...current, name: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.fileStorage.backends.provider')}</Label>
              <Select
                value={backendDraft.provider}
                onValueChange={(value) => setBackendDraft((current) => ({ ...current, provider: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {providerOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {enumLabel('console.fileStorage.provider', option)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('console.fileStorage.backends.regionLabel')}</Label>
              <Select
                value={backendDraft.region_label}
                onValueChange={(value) => setBackendDraft((current) => ({ ...current, region_label: value }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {regionOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {t(`console.fileStorage.region.${option}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('console.fileStorage.backends.region')}</Label>
              <Input
                value={backendDraft.region}
                onChange={(event) => setBackendDraft((current) => ({ ...current, region: event.target.value }))}
              />
            </div>
            <div className='sm:col-span-2'>
              <Label>{t('console.fileStorage.backends.endpoint')}</Label>
              <Input
                value={backendDraft.endpoint}
                placeholder='https://s3.example.com'
                onChange={(event) => setBackendDraft((current) => ({ ...current, endpoint: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.fileStorage.backends.bucket')}</Label>
              <Input
                value={backendDraft.bucket}
                onChange={(event) => setBackendDraft((current) => ({ ...current, bucket: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.fileStorage.backends.prefix')}</Label>
              <Input
                value={backendDraft.prefix}
                onChange={(event) => setBackendDraft((current) => ({ ...current, prefix: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.fileStorage.backends.accessKey')}</Label>
              <Input
                type='password'
                value={backendDraft.access_key}
                placeholder={backendDraft.id ? t('console.fileStorage.backends.keepSecret') : ''}
                onChange={(event) => setBackendDraft((current) => ({ ...current, access_key: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.fileStorage.backends.secretKey')}</Label>
              <Input
                type='password'
                value={backendDraft.secret_key}
                placeholder={backendDraft.id ? t('console.fileStorage.backends.keepSecret') : ''}
                onChange={(event) => setBackendDraft((current) => ({ ...current, secret_key: event.target.value }))}
              />
            </div>
            <div className='sm:col-span-2'>
              <Label>{t('console.fileStorage.backends.publicBaseUrl')}</Label>
              <Input
                value={backendDraft.public_base_url}
                placeholder={t('console.fileStorage.backends.publicBaseUrlPlaceholder')}
                onChange={(event) => setBackendDraft((current) => ({ ...current, public_base_url: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.fileStorage.backends.presignTtl')}</Label>
              <Input
                type='number'
                value={backendDraft.presign_ttl_seconds}
                onChange={(event) =>
                  setBackendDraft((current) => ({
                    ...current,
                    presign_ttl_seconds: Number(event.target.value) || 900,
                  }))
                }
              />
            </div>
            <div className='flex items-end justify-between gap-4'>
              <div className='flex flex-1 items-center justify-between rounded-sm border border-line/70 px-3 py-2'>
                <span className='text-[11px]'>{t('console.fileStorage.backends.pathStyle')}</span>
                <Switch
                  checked={backendDraft.path_style}
                  onCheckedChange={(checked) => setBackendDraft((current) => ({ ...current, path_style: checked }))}
                />
              </div>
              <div className='flex flex-1 items-center justify-between rounded-sm border border-line/70 px-3 py-2'>
                <span className='text-[11px]'>{t('console.fileStorage.backends.enabled')}</span>
                <Switch
                  checked={backendDraft.enabled}
                  onCheckedChange={(checked) => setBackendDraft((current) => ({ ...current, enabled: checked }))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setBackendDialog(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={saveBackend} disabled={savingBackend}>
              {savingBackend ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={routeDialog} onOpenChange={setRouteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {routeDraft.id ? t('console.fileStorage.routes.edit') : t('console.fileStorage.routes.add')}
            </DialogTitle>
            <DialogDescription>{t('console.fileStorage.routes.dialogDescription')}</DialogDescription>
          </DialogHeader>
          <div className='grid gap-3 sm:grid-cols-2'>
            <div>
              <Label>{t('console.fileStorage.routes.name')}</Label>
              <Input
                value={routeDraft.name}
                onChange={(event) => setRouteDraft((current) => ({ ...current, name: event.target.value }))}
              />
            </div>
            <div>
              <Label>{t('console.fileStorage.routes.matchType')}</Label>
              <Select
                value={routeDraft.match_type}
                onValueChange={(value) =>
                  setRouteDraft((current) => ({
                    ...current,
                    match_type: value,
                    match_value: value === current.match_type ? current.match_value : '',
                  }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {matchTypeOptions.map((option) => (
                    <SelectItem key={option} value={option}>
                      {t(`console.fileStorage.match.${option}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('console.fileStorage.routes.matchValue')}</Label>
              {routeDraft.match_type === 'channel_type' ? (
                <ChannelTypeSelect
                  value={routeDraft.match_value}
                  onValueChange={(value) =>
                    setRouteDraft((current) => ({ ...current, match_value: value }))
                  }
                />
              ) : (
                <Textarea
                  className='min-h-10'
                  disabled={routeDraft.match_type === 'default'}
                  value={routeDraft.match_value}
                  onChange={(event) => setRouteDraft((current) => ({ ...current, match_value: event.target.value }))}
                />
              )}
            </div>
            <div>
              <Label>{t('console.fileStorage.routes.backend')}</Label>
              <Select
                value={String(routeDraft.backend_id)}
                onValueChange={(value) => setRouteDraft((current) => ({ ...current, backend_id: Number(value) }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {backendsRemote.data.items.map((backend) => (
                    <SelectItem key={backend.id} value={String(backend.id)}>
                      {backend.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t('console.fileStorage.routes.priority')}</Label>
              <Input
                type='number'
                value={routeDraft.priority}
                onChange={(event) =>
                  setRouteDraft((current) => ({ ...current, priority: Number(event.target.value) || 100 }))
                }
              />
            </div>
            <div className='flex items-end'>
              <div className='flex w-full items-center justify-between rounded-sm border border-line/70 px-3 py-2'>
                <span className='text-[11px]'>{t('console.fileStorage.backends.enabled')}</span>
                <Switch
                  checked={routeDraft.enabled}
                  onCheckedChange={(checked) => setRouteDraft((current) => ({ ...current, enabled: checked }))}
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setRouteDialog(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={saveRoute} disabled={savingRoute}>
              {savingRoute ? t('common.saving') : t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteBackend)}
        onOpenChange={(open) => {
          if (!open) setDeleteBackend(null)
        }}
        title={t('console.fileStorage.backends.deleteTitle')}
        description={t('console.fileStorage.backends.deleteDescription')}
        confirmLabel={t('console.fileStorage.backends.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onConfirm={removeBackend}
      />
      <ConfirmDialog
        open={Boolean(deleteRoute)}
        onOpenChange={(open) => {
          if (!open) setDeleteRoute(null)
        }}
        title={t('console.fileStorage.routes.deleteTitle')}
        description={t('console.fileStorage.routes.deleteDescription')}
        confirmLabel={t('console.fileStorage.routes.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onConfirm={removeRoute}
      />
      <ConfirmDialog
        open={Boolean(deleteAsset)}
        onOpenChange={(open) => {
          if (!open) setDeleteAsset(null)
        }}
        title={t('console.fileStorage.assets.deleteTitle')}
        description={t('console.fileStorage.assets.deleteDescription')}
        confirmLabel={t('console.fileStorage.assets.delete')}
        cancelLabel={t('common.cancel')}
        danger
        onConfirm={removeAsset}
      />
    </div>
  )
}
