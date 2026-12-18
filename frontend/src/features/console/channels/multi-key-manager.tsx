'use client'

import { Loader2, Power, PowerOff, RefreshCw, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatDate } from '@/lib/utils'

export type MultiKeyChannel = {
  id: number
  name: string
}

type KeyStatus = {
  index: number
  status: number
  disabled_time?: number
  reason?: string
  key_preview: string
}

type KeyStatusResponse = {
  keys: KeyStatus[]
  total: number
  enabled_count: number
  manual_disabled_count: number
  auto_disabled_count: number
}

function statusMeta(status: number) {
  if (status === 3) {
    return { label: 'console.channels.multiKeys.statusAuto', variant: 'danger' as const }
  }
  if (status === 2) {
    return { label: 'console.channels.multiKeys.statusManual', variant: 'warning' as const }
  }
  return { label: 'console.channels.multiKeys.statusEnabled', variant: 'success' as const }
}

export function MultiKeyManager(props: {
  channel: MultiKeyChannel | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onChanged?: () => void
}) {
  const { t } = useI18n()
  const [data, setData] = useState<KeyStatusResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState('')
  const [deleteKeyTarget, setDeleteKeyTarget] = useState<KeyStatus | null>(null)
  const [deleteDisabledOpen, setDeleteDisabledOpen] = useState(false)

  const channelId = props.channel?.id ?? 0

  const load = useCallback(async () => {
    if (!channelId) return
    setLoading(true)
    try {
      const result = await api.post<KeyStatusResponse>('/api/channel/multi_key/manage', {
        channel_id: channelId,
        action: 'get_key_status',
        page: 1,
        page_size: 200,
      })
      setData(result)
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setLoading(false)
    }
  }, [channelId, t])

  useEffect(() => {
    if (!props.open || !channelId) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load()
  }, [props.open, channelId, load])

  async function runAction(action: string, keyIndex?: number) {
    if (!channelId) return
    setBusy(keyIndex === undefined ? action : `${action}-${keyIndex}`)
    try {
      await api.post('/api/channel/multi_key/manage', {
        channel_id: channelId,
        action,
        key_index: keyIndex,
      })
      toast.success(t('common.success'))
      await load()
      props.onChanged?.()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setBusy('')
    }
  }

  const keys = data?.keys ?? []

  return (
    <>
      <Dialog open={props.open} onOpenChange={props.onOpenChange}>
        <DialogContent className='max-w-3xl'>
          <DialogHeader>
            <DialogTitle>
              {t('console.channels.multiKeys.title')}
              {props.channel ? ` · ${props.channel.name}` : ''}
            </DialogTitle>
            <DialogDescription>{t('console.channels.multiKeys.description')}</DialogDescription>
          </DialogHeader>
          <div className='space-y-4'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div className='flex flex-wrap gap-2'>
                <Badge variant='success'>
                  {t('console.channels.multiKeys.enabled')}: {data?.enabled_count ?? 0}
                </Badge>
                <Badge variant='warning'>
                  {t('console.channels.multiKeys.manualDisabled')}: {data?.manual_disabled_count ?? 0}
                </Badge>
                <Badge variant='danger'>
                  {t('console.channels.multiKeys.autoDisabled')}: {data?.auto_disabled_count ?? 0}
                </Badge>
              </div>
              <div className='flex flex-wrap gap-2'>
                <Button variant='ghost' size='sm' onClick={() => void load()} disabled={loading}>
                  <RefreshCw className={loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
                  {t('common.refresh')}
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={Boolean(busy) || !data?.enabled_count}
                  onClick={() => void runAction('enable_all_keys')}
                >
                  <Power className='size-3.5' />
                  {t('console.channels.multiKeys.enableAll')}
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={Boolean(busy) || !data?.enabled_count}
                  onClick={() => void runAction('disable_all_keys')}
                >
                  <PowerOff className='size-3.5' />
                  {t('console.channels.multiKeys.disableAll')}
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  className='text-danger'
                  disabled={Boolean(busy) || !data?.auto_disabled_count}
                  onClick={() => setDeleteDisabledOpen(true)}
                >
                  <Trash2 className='size-3.5' />
                  {t('console.channels.multiKeys.deleteAutoDisabled')}
                </Button>
              </div>
            </div>

            <div className='max-h-[52vh] overflow-auto rounded-sm border border-line'>
              <Table>
                <TableHeader>
                  <TableRow className='hover:bg-transparent'>
                    <TableHead className='w-12'>#</TableHead>
                    <TableHead>{t('console.channels.multiKeys.key')}</TableHead>
                    <TableHead>{t('console.channels.multiKeys.status')}</TableHead>
                    <TableHead>{t('console.channels.multiKeys.reason')}</TableHead>
                    <TableHead>{t('console.channels.multiKeys.disabledAt')}</TableHead>
                    <TableHead className='text-right'>
                      {t('console.channels.multiKeys.actions')}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading && !data ? (
                    <TableRow>
                      <TableCell colSpan={6} className='py-8 text-center'>
                        <Loader2 className='mx-auto size-4 animate-spin text-subtle' />
                      </TableCell>
                    </TableRow>
                  ) : keys.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className='py-8 text-center text-[11px] text-subtle'>
                        {t('console.channels.multiKeys.empty')}
                      </TableCell>
                    </TableRow>
                  ) : (
                    keys.map((key) => {
                      const meta = statusMeta(key.status)
                      return (
                        <TableRow key={key.index}>
                          <TableCell className='font-mono text-[11px]'>{key.index + 1}</TableCell>
                          <TableCell className='font-mono text-[10.5px]'>{key.key_preview}</TableCell>
                          <TableCell>
                            <Badge variant={meta.variant}>{t(meta.label)}</Badge>
                          </TableCell>
                          <TableCell className='max-w-[220px] truncate text-[10.5px] text-muted' title={key.reason || ''}>
                            {key.reason || '-'}
                          </TableCell>
                          <TableCell className='text-[10px] text-subtle'>
                            {key.disabled_time ? formatDate(key.disabled_time * 1000) : '-'}
                          </TableCell>
                          <TableCell className='text-right'>
                            <div className='inline-flex gap-1'>
                              {key.status === 1 ? (
                                <Button
                                  size='sm'
                                  variant='ghost'
                                  className='h-7 px-2 text-[10px]'
                                  disabled={Boolean(busy)}
                                  onClick={() => void runAction('disable_key', key.index)}
                                >
                                  {t('console.channels.multiKeys.disable')}
                                </Button>
                              ) : (
                                <Button
                                  size='sm'
                                  variant='ghost'
                                  className='h-7 px-2 text-[10px]'
                                  disabled={Boolean(busy)}
                                  onClick={() => void runAction('enable_key', key.index)}
                                >
                                  {t('console.channels.multiKeys.enable')}
                                </Button>
                              )}
                              <Button
                                size='sm'
                                variant='ghost'
                                className='h-7 px-2 text-[10px] text-danger'
                                disabled={Boolean(busy)}
                                onClick={() => setDeleteKeyTarget(key)}
                              >
                                {t('console.channels.multiKeys.delete')}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteKeyTarget)}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleteKeyTarget(null)
        }}
        title={t('console.channels.multiKeys.deleteTitle')}
        description={t('console.channels.multiKeys.deleteDescription')}
        danger
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          if (!deleteKeyTarget) return
          const index = deleteKeyTarget.index
          setDeleteKeyTarget(null)
          void runAction('delete_key', index)
        }}
      />
      <ConfirmDialog
        open={deleteDisabledOpen}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleteDisabledOpen(false)
        }}
        title={t('console.channels.multiKeys.deleteAutoTitle')}
        description={t('console.channels.multiKeys.deleteAutoDescription')}
        danger
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          setDeleteDisabledOpen(false)
          void runAction('delete_disabled_keys')
        }}
      />
    </>
  )
}
