'use client'

import { Loader2, Play } from 'lucide-react'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatNumber } from '@/lib/utils'

import { pluginLabel } from './plugin-helpers'
import type {
  RequestPluginDryRunResult,
  RequestPluginInstance,
  TaskPluginOption,
} from './types'

const FORMATS = [
  {
    value: 'openai',
    labelKey: 'console.requestProcessing.dryRunFormatOpenai',
    model: 'gpt-4.1-mini',
  },
  {
    value: 'openai_responses',
    labelKey: 'console.requestProcessing.dryRunFormatResponses',
    model: 'gpt-4.1-mini',
  },
  {
    value: 'claude',
    labelKey: 'console.requestProcessing.dryRunFormatClaude',
    model: 'claude-sonnet-4-5',
  },
  {
    value: 'gemini',
    labelKey: 'console.requestProcessing.dryRunFormatGemini',
    model: 'gemini-2.5-flash',
  },
] as const

const EXAMPLE_PROMPT =
  'My email is alice@example.com. Summarize the attached sales notes in three bullet points.'

function dryRunPath(format: string, model: string) {
  if (format === 'openai_responses') return '/v1/responses'
  if (format === 'claude') return '/v1/messages'
  if (format === 'gemini') return `/v1beta/models/${model}:generateContent`
  return '/v1/chat/completions'
}

function dryRunExample(format: string, model: string) {
  if (format === 'openai_responses') {
    return {
      model,
      instructions: 'You are a concise assistant.',
      input: [{ role: 'user', content: EXAMPLE_PROMPT }],
      reasoning: { effort: 'low' },
    }
  }
  if (format === 'claude') {
    return {
      model,
      max_tokens: 1024,
      system: 'You are a concise assistant.',
      messages: [{ role: 'user', content: EXAMPLE_PROMPT }],
    }
  }
  if (format === 'gemini') {
    return {
      systemInstruction: { parts: [{ text: 'You are a concise assistant.' }] },
      contents: [{ role: 'user', parts: [{ text: EXAMPLE_PROMPT }] }],
      generationConfig: { maxOutputTokens: 1024 },
    }
  }
  return {
    model,
    messages: [
      { role: 'system', content: 'You are a concise assistant.' },
      { role: 'user', content: EXAMPLE_PROMPT },
    ],
    stream: false,
  }
}

export function RequestProcessingDryRunDialog(props: {
  plugins: TaskPluginOption[]
  instances: RequestPluginInstance[]
  onClose: () => void
}) {
  const { t, locale } = useI18n()
  const [format, setFormat] = useState<string>(FORMATS[0].value)
  const [model, setModel] = useState<string>(FORMATS[0].model)
  const [group, setGroup] = useState('')
  const [channelId, setChannelId] = useState('')
  const [body, setBody] = useState(() =>
    JSON.stringify(dryRunExample(FORMATS[0].value, FORMATS[0].model), null, 2)
  )
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<RequestPluginDryRunResult | null>(null)

  function instanceName(id: string) {
    return props.instances.find((instance) => instance.id === id)?.name || id
  }

  function pluginName(key: string) {
    const plugin = props.plugins.find((item) => item.key === key)
    return plugin ? pluginLabel(plugin, locale) : key
  }

  function actionLabel(action: string) {
    if (action === 'continue') return t('console.requestProcessing.dryRunActionContinue')
    if (action === 'reject') return t('console.requestProcessing.dryRunActionReject')
    if (action === 'unchecked') return t('console.requestProcessing.dryRunActionUnchecked')
    return action
  }

  function changeFormat(value: string) {
    const next = FORMATS.find((item) => item.value === value)
    if (!next) return
    setFormat(next.value)
    setModel(next.model)
    setBody(JSON.stringify(dryRunExample(next.value, next.model), null, 2))
    setResult(null)
    setError('')
  }

  async function run() {
    if (running) return
    const trimmedModel = model.trim()
    if (!trimmedModel) {
      setError(t('console.requestProcessing.dryRunModelRequired'))
      return
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(body.trim() || '{}')
    } catch {
      setError(t('console.requestProcessing.dryRunInvalidBody'))
      return
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      setError(t('console.requestProcessing.dryRunInvalidBody'))
      return
    }
    let channel: number | undefined
    if (channelId.trim()) {
      const value = Number(channelId)
      if (!Number.isInteger(value) || value <= 0) {
        setError(t('console.requestProcessing.dryRunInvalidChannel'))
        return
      }
      channel = value
    }
    setRunning(true)
    setError('')
    setResult(null)
    try {
      const data = await api.post<RequestPluginDryRunResult>('/api/request_plugin/dry_run', {
        format,
        path: dryRunPath(format, trimmedModel),
        model: trimmedModel,
        group: group.trim() || undefined,
        channel_id: channel,
        body: parsed,
      })
      setResult(data)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setRunning(false)
    }
  }

  const headerSet = result?.headers?.set ? Object.entries(result.headers.set) : []
  const headerRemove = result?.headers?.remove ?? []
  let outcome = null
  if (result) {
    if (result.rejected) {
      outcome = (
        <p role='status' className='text-[12px] leading-5 text-danger'>
          {t('console.requestProcessing.dryRunRejected', {
            name: instanceName(result.rejected.instance),
            message: result.rejected.message,
            code: result.rejected.code,
          })}
        </p>
      )
    } else if (result.failed) {
      outcome = (
        <p role='status' className='text-[12px] leading-5 text-danger'>
          {t('console.requestProcessing.dryRunFailed', {
            name: instanceName(result.failed.instance),
            error: result.failed.error,
          })}
        </p>
      )
    } else {
      outcome = (
        <p role='status' className='text-[12px] leading-5 text-success'>
          {t('console.requestProcessing.dryRunPassed')}
        </p>
      )
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !running) props.onClose()
      }}
    >
      <DialogContent className='max-h-[90vh] max-w-4xl overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>{t('console.requestProcessing.dryRun')}</DialogTitle>
          <DialogDescription>{t('console.requestProcessing.dryRunHint')}</DialogDescription>
        </DialogHeader>

        <div className='space-y-4'>
          <div className='grid gap-3 sm:grid-cols-2'>
            <div>
              <Label htmlFor='request-dryrun-format'>
                {t('console.requestProcessing.dryRunFormat')}
              </Label>
              <Select value={format} onValueChange={changeFormat} disabled={running}>
                <SelectTrigger id='request-dryrun-format'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {FORMATS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {t(item.labelKey)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor='request-dryrun-model'>
                {t('console.requestProcessing.dryRunModel')}
              </Label>
              <Input
                id='request-dryrun-model'
                value={model}
                disabled={running}
                onChange={(event) => setModel(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor='request-dryrun-group'>
                {t('console.requestProcessing.dryRunGroup')}
              </Label>
              <Input
                id='request-dryrun-group'
                value={group}
                disabled={running}
                placeholder='default'
                onChange={(event) => setGroup(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor='request-dryrun-channel'>
                {t('console.requestProcessing.dryRunChannelId')}
              </Label>
              <Input
                id='request-dryrun-channel'
                inputMode='numeric'
                value={channelId}
                disabled={running}
                placeholder='12'
                onChange={(event) => setChannelId(event.target.value)}
              />
              <FieldHint>{t('console.requestProcessing.dryRunChannelHint')}</FieldHint>
            </div>
          </div>

          <div>
            <Label htmlFor='request-dryrun-body'>
              {t('console.requestProcessing.dryRunBody')}
            </Label>
            <Textarea
              id='request-dryrun-body'
              rows={10}
              value={body}
              disabled={running}
              className='font-mono text-[11px]'
              onChange={(event) => {
                setBody(event.target.value)
                setError('')
              }}
            />
          </div>

          {error ? (
            <div
              role='alert'
              className='whitespace-pre-wrap rounded-sm border border-danger/30 bg-danger-soft px-3 py-2 text-[11.5px] leading-5 text-danger'
            >
              {error}
            </div>
          ) : null}

          {result ? (
            <section className='space-y-3 border-t border-line pt-4'>
              <h3 className='text-[13px] font-medium'>
                {t('console.requestProcessing.dryRunResult')}
              </h3>
              {outcome}

              {result.steps && result.steps.length > 0 ? (
                <div className='overflow-x-auto rounded-sm border border-line'>
                  <Table>
                    <TableHeader>
                      <TableRow className='hover:bg-transparent'>
                        <TableHead>{t('console.requestProcessing.dryRunInstance')}</TableHead>
                        <TableHead>{t('console.requestProcessing.dryRunStage')}</TableHead>
                        <TableHead>{t('console.requestProcessing.dryRunAction')}</TableHead>
                        <TableHead className='text-right'>
                          {t('console.requestProcessing.dryRunChanges')}
                        </TableHead>
                        <TableHead className='text-right'>
                          {t('console.requestProcessing.dryRunDuration')}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {result.steps.map((step) => (
                        <TableRow key={`${step.instance}-${step.stage}`}>
                          <TableCell className='max-w-48 break-words whitespace-normal'>
                            <p className='text-[11.5px]'>
                              {step.name || instanceName(step.instance)}
                            </p>
                            <p className='font-mono text-[9.5px] text-subtle'>
                              {pluginName(step.plugin)}
                            </p>
                          </TableCell>
                          <TableCell className='font-mono text-[10.5px] text-muted'>
                            {step.stage}
                          </TableCell>
                          <TableCell className='max-w-56 break-words whitespace-normal text-[11.5px]'>
                            {actionLabel(step.action)}
                            {step.error ? (
                              <span className='mt-1 block text-[10.5px] text-danger'>
                                {step.error}
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className='text-right font-mono text-[10.5px]'>
                            {formatNumber(step.effects, locale)}
                          </TableCell>
                          <TableCell className='text-right text-[10.5px] text-muted'>
                            {t('console.requestProcessing.dryRunMs', {
                              value: formatNumber(step.duration_ms, locale),
                            })}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <p className='text-[11.5px] text-subtle'>
                  {t('console.requestProcessing.dryRunNoSteps')}
                </p>
              )}

              <div>
                <Label>{t('console.requestProcessing.dryRunResultBody')}</Label>
                <pre className='max-h-72 overflow-auto rounded-sm border border-line bg-canvas/60 p-3 font-mono text-[10.5px] leading-5 whitespace-pre-wrap'>
                  {JSON.stringify(result.body ?? null, null, 2)}
                </pre>
              </div>

              {headerSet.length > 0 || headerRemove.length > 0 ? (
                <div>
                  <Label>{t('console.requestProcessing.dryRunHeaderChanges')}</Label>
                  <pre className='max-h-48 overflow-auto rounded-sm border border-line bg-canvas/60 p-3 font-mono text-[10.5px] leading-5 whitespace-pre-wrap'>
                    {JSON.stringify(result.headers ?? {}, null, 2)}
                  </pre>
                </div>
              ) : null}

              {result.reply ? (
                <div className='space-y-1'>
                  <Label>{t('console.requestProcessing.dryRunReply')}</Label>
                  <p className='whitespace-pre-wrap break-words rounded-sm border border-line bg-canvas/60 px-3 py-2 text-[11.5px] leading-5'>
                    {result.reply.text}
                  </p>
                  {result.reply.stopped ? (
                    <FieldError>
                      {t('console.requestProcessing.dryRunStopped', {
                        name: instanceName(result.reply.stopped.instance),
                        message: result.reply.stopped.message,
                        code: result.reply.stopped.code,
                      })}
                    </FieldError>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        <DialogFooter>
          <Button type='button' variant='outline' size='sm' disabled={running} onClick={props.onClose}>
            {t('common.cancel')}
          </Button>
          <Button
            type='button'
            size='sm'
            disabled={running || !model.trim()}
            onClick={() => void run()}
          >
            {running ? <Loader2 className='size-3.5 animate-spin' /> : <Play className='size-3.5' />}
            {running
              ? t('console.requestProcessing.dryRunRunning')
              : t('console.requestProcessing.dryRunRun')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
