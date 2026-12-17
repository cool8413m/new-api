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
import { FieldHint, Input, Label, Textarea } from '@/components/ui/input'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'

type PluginDryRunResult = {
  value: unknown
}

export function PluginDryRunDialog(props: {
  plugin: { key: string; name: string }
  onClose: () => void
}) {
  const { t } = useI18n()
  const [hook, setHook] = useState('')
  const [member, setMember] = useState('')
  const [argsText, setArgsText] = useState('[]')
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<PluginDryRunResult | null>(null)

  async function run() {
    if (running) return
    if (!hook.trim()) {
      setError(t('console.plugins.hookRequired'))
      return
    }
    let args: unknown
    try {
      args = JSON.parse(argsText.trim() || '[]')
    } catch {
      setError(t('console.plugins.argsInvalid'))
      return
    }
    if (!Array.isArray(args)) {
      setError(t('console.plugins.argsInvalid'))
      return
    }
    setRunning(true)
    setError('')
    setResult(null)
    try {
      const data = await api.post<unknown>(
        `/api/plugin/task/${encodeURIComponent(props.plugin.key)}/dryrun`,
        {
          hook: hook.trim(),
          member: member.trim() || undefined,
          args,
        }
      )
      setResult({ value: data ?? null })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setRunning(false)
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !running) props.onClose()
      }}
    >
      <DialogContent className='max-h-[90vh] max-w-xl overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>
            {t('console.plugins.dryRun')} · {props.plugin.name}
          </DialogTitle>
          <DialogDescription>{t('console.plugins.dryRunHint')}</DialogDescription>
        </DialogHeader>

        <div className='space-y-3'>
          <div>
            <Label htmlFor='plugin-dryrun-hook'>{t('console.plugins.hook')}</Label>
            <Input
              id='plugin-dryrun-hook'
              value={hook}
              disabled={running}
              placeholder={t('console.plugins.hookPlaceholder')}
              onChange={(event) => {
                setHook(event.target.value)
                setError('')
              }}
            />
          </div>
          <div>
            <Label htmlFor='plugin-dryrun-member'>{t('console.plugins.member')}</Label>
            <Input
              id='plugin-dryrun-member'
              value={member}
              disabled={running}
              placeholder={t('console.plugins.memberPlaceholder')}
              onChange={(event) => setMember(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor='plugin-dryrun-args'>{t('console.plugins.args')}</Label>
            <Textarea
              id='plugin-dryrun-args'
              rows={7}
              value={argsText}
              disabled={running}
              className='font-mono text-[11px]'
              onChange={(event) => {
                setArgsText(event.target.value)
                setError('')
              }}
            />
            <FieldHint>{props.plugin.key}</FieldHint>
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
            <div>
              <Label>{t('console.plugins.result')}</Label>
              <pre className='max-h-72 overflow-auto rounded-sm border border-line bg-canvas/60 p-3 font-mono text-[10.5px] leading-5 whitespace-pre-wrap'>
                {JSON.stringify(result.value, null, 2) ?? 'null'}
              </pre>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button type='button' variant='outline' size='sm' disabled={running} onClick={props.onClose}>
            {t('common.cancel')}
          </Button>
          <Button type='button' size='sm' disabled={running || !hook.trim()} onClick={() => void run()}>
            {running ? <Loader2 className='size-3.5 animate-spin' /> : <Play className='size-3.5' />}
            {running ? t('console.plugins.running') : t('console.plugins.run')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
