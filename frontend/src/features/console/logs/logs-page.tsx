'use client'

import { Download, FileText, Search } from 'lucide-react'
import { useMemo, useState } from 'react'

import { ConsolePageHeader, EmptyPanel } from '@/components/console/page-header'
import { Badge, StatusDot } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useI18n } from '@/i18n/provider'
import { useRemote } from '@/lib/use-remote'
import { cn, formatDate, formatNumber } from '@/lib/utils'
import { isAdmin, useAuthStore } from '@/stores/auth'

type LogRecord = {
  id: number
  created_at: number
  model_name: string
  token_name: string
  prompt_tokens: number
  completion_tokens: number
  quota: number
  use_time: number
  is_stream: boolean
  type: number
  content?: string
}

const sampleLogs: LogRecord[] = [
  { id: 90210, created_at: 1764820000, model_name: 'gpt-5.2', token_name: 'prod-assistant', prompt_tokens: 1240, completion_tokens: 386, quota: 2100, use_time: 1.31, is_stream: true, type: 2 },
  { id: 90209, created_at: 1764819400, model_name: 'claude-opus-4.6', token_name: 'research-bot', prompt_tokens: 6210, completion_tokens: 2030, quota: 30900, use_time: 2.84, is_stream: true, type: 2 },
  { id: 90208, created_at: 1764818700, model_name: 'deepseek-v4', token_name: 'batch-summary', prompt_tokens: 10800, completion_tokens: 2070, quota: 1800, use_time: 1.92, is_stream: false, type: 2 },
  { id: 90207, created_at: 1764818200, model_name: 'gemini-3.1-pro', token_name: 'vision-pipeline', prompt_tokens: 3400, completion_tokens: 720, quota: 4450, use_time: 0.98, is_stream: false, type: 2 },
  { id: 90206, created_at: 1764817900, model_name: 'grok-4.2', token_name: 'prod-assistant', prompt_tokens: 2100, completion_tokens: 440, quota: 5700, use_time: 2.21, is_stream: true, type: 2 },
  { id: 90205, created_at: 1764817300, model_name: 'qwen-3.5-max', token_name: 'localization', prompt_tokens: 8600, completion_tokens: 1880, quota: 3720, use_time: 1.44, is_stream: false, type: 2 },
  { id: 90204, created_at: 1764816800, model_name: 'llama-4.1-405b', token_name: 'eval-harness', prompt_tokens: 1500, completion_tokens: 300, quota: 1350, use_time: 0.77, is_stream: false, type: 2 },
]

export function LogsPage(props: { initialTab?: string } = {}) {
  const { t, locale } = useI18n()
  const user = useAuthStore((state) => state.user)
  const token = useAuthStore((state) => state.accessToken)
  const demo = !token || token === 'demo'
  const admin = isAdmin(user)
  const [tab, setTab] = useState(props.initialTab ?? 'common')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [selected, setSelected] = useState<LogRecord | null>(null)
  const paths: Record<string, string> = admin
    ? {
        common: '/api/log?p=1&size=100&type=0',
        drawing: '/api/mj?p=1&size=100',
        tasks: '/api/task?p=1&size=100',
        audit: '/api/log?p=1&size=100&type=3',
      }
    : {
        common: '/api/log/self?p=1&size=100&type=0',
        drawing: '/api/mj/self?p=1&size=100',
        tasks: '/api/task/self?p=1&size=100',
        audit: '/api/audit/self?p=1&size=100',
      }
  const remote = useRemote<{ items: LogRecord[]; total: number }>(
    paths[tab] ?? paths.common,
    { items: sampleLogs, total: sampleLogs.length }
  )

  const rows = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    const source = demo ? sampleLogs : remote.data.items ?? []
    return source.filter((row) => {
      if (status === 'success' && row.type !== 2) return false
      if (status === 'error' && row.type === 2) return false
      if (!normalized) return true
      return (
        row.model_name.toLowerCase().includes(normalized) ||
        row.token_name.toLowerCase().includes(normalized) ||
        String(row.id).includes(normalized)
      )
    })
  }, [remote.data.items, query, status, demo])

  function exportCsv() {
    const header = 'id,time,model,key,prompt_tokens,completion_tokens,quota,use_time'
    const body = rows
      .map((row) =>
        [
          row.id,
          new Date(row.created_at * 1000).toISOString(),
          row.model_name,
          row.token_name,
          row.prompt_tokens,
          row.completion_tokens,
          row.quota,
          row.use_time,
        ].join(',')
      )
      .join('\n')
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `usage-logs-${Date.now()}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.logs')}
        title={t('console.logs.title')}
        description={t('console.logs.subtitle')}
        actions={
          <Button variant='outline' size='sm' onClick={exportCsv}>
            <Download className='size-3.5' />
            {t('console.logs.export')}
          </Button>
        }
      />

      <div className='flex flex-col gap-3 md:flex-row md:items-center md:justify-between'>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value='common'>{t('console.logs.common')}</TabsTrigger>
            <TabsTrigger value='drawing'>{t('console.logs.drawing')}</TabsTrigger>
            <TabsTrigger value='tasks'>{t('console.logs.task')}</TabsTrigger>
            <TabsTrigger value='audit'>{t('console.logs.audit')}</TabsTrigger>
          </TabsList>
        </Tabs>
        <div className='flex flex-col gap-2 sm:flex-row'>
          <div className='relative'>
            <Search className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle' />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('common.search')}
              className='h-9 w-full pl-9 sm:w-[240px]'
            />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className='h-9 w-full sm:w-[140px]'>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value='all'>{t('common.status')}: {t('common.all')}</SelectItem>
              <SelectItem value='success'>{t('console.logs.statusSuccess')}</SelectItem>
              <SelectItem value='error'>{t('console.logs.statusError')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className='mt-4 overflow-hidden rounded-md border border-line bg-surface'>
        {rows.length === 0 ? (
          <div className='p-4'>
            <EmptyPanel icon={<FileText className='size-4' />} title={t('console.logs.empty')} />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className='hover:bg-transparent'>
                <TableHead className='pl-4'>{t('console.logs.time')}</TableHead>
                <TableHead>{t('console.logs.model')}</TableHead>
                <TableHead className='hidden md:table-cell'>{t('console.logs.key')}</TableHead>
                <TableHead className='hidden text-right lg:table-cell'>{t('console.logs.tokens')}</TableHead>
                <TableHead className='text-right'>{t('console.logs.cost')}</TableHead>
                <TableHead className='hidden text-right md:table-cell'>{t('console.logs.latency')}</TableHead>
                <TableHead className='text-right'>{t('console.logs.status')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const success = row.type === 2
                return (
                  <TableRow
                    key={row.id}
                    onClick={() => setSelected(row)}
                    className='cursor-pointer'
                  >
                    <TableCell className='pl-4 font-mono text-[10px] text-muted'>
                      {formatDate(row.created_at * 1000, locale)}
                    </TableCell>
                    <TableCell>
                      <div className='flex items-center gap-2'>
                        <span className='font-mono text-[11px]'>{row.model_name}</span>
                        {row.is_stream ? (
                          <Badge variant='outline' className='text-[8px]'>stream</Badge>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className='hidden md:table-cell'>
                      <span className='text-[10px] text-muted'>{row.token_name || '—'}</span>
                    </TableCell>
                    <TableCell className='hidden text-right font-mono text-[10px] tnum lg:table-cell'>
                      {formatNumber(row.prompt_tokens + row.completion_tokens, locale)}
                    </TableCell>
                    <TableCell className='text-right font-mono text-[10px] tnum'>
                      ${(row.quota / 500_000).toFixed(4)}
                    </TableCell>
                    <TableCell className='hidden text-right font-mono text-[10px] text-muted tnum md:table-cell'>
                      {Math.round(row.use_time * 1000)} ms
                    </TableCell>
                    <TableCell className='text-right'>
                      <span className={cn('inline-flex items-center gap-1.5 text-[10px]', success ? 'text-success' : 'text-danger')}>
                        <StatusDot tone={success ? 'success' : 'danger'} />
                        {success ? t('console.logs.statusSuccess') : t('console.logs.statusError')}
                      </span>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
        <div className='flex items-center justify-between border-t border-line bg-canvas/40 px-4 py-2 text-[10px] text-subtle'>
          <span>{rows.length} records</span>
          <span>{remote.loading ? 'syncing…' : 'live'}</span>
        </div>
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className='max-w-xl'>
          <DialogHeader>
            <DialogTitle>{t('console.logs.detail')}</DialogTitle>
            <DialogDescription>
              Request {selected?.id} · {selected?.model_name}
            </DialogDescription>
          </DialogHeader>
          {selected ? (
            <div className='space-y-4'>
              <div className='grid grid-cols-2 gap-3 rounded-sm border border-line bg-canvas/50 p-4 text-[11px] sm:grid-cols-3'>
                <Detail label={t('console.logs.time')} value={formatDate(selected.created_at * 1000, locale)} />
                <Detail label={t('console.logs.key')} value={selected.token_name || '—'} />
                <Detail label={t('console.logs.latency')} value={`${Math.round(selected.use_time * 1000)} ms`} />
                <Detail label='Prompt tokens' value={formatNumber(selected.prompt_tokens, locale)} />
                <Detail label='Completion tokens' value={formatNumber(selected.completion_tokens, locale)} />
                <Detail label={t('console.logs.cost')} value={`$${(selected.quota / 500_000).toFixed(5)}`} />
              </div>
              <div>
                <p className='text-[10px] uppercase tracking-[0.12em] text-subtle'>Request</p>
                <pre className='mt-2 max-h-48 overflow-auto rounded-sm border border-line bg-[#0d1210] p-3 font-mono text-[10px] leading-6 text-[#c9d5ce]'>{JSON.stringify(selected, null, 2)}</pre>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Detail(props: { label: string; value: string }) {
  return (
    <div>
      <p className='text-[9px] uppercase tracking-[0.1em] text-subtle'>{props.label}</p>
      <p className='mt-1 font-mono text-[11px] text-ink'>{props.value}</p>
    </div>
  )
}
