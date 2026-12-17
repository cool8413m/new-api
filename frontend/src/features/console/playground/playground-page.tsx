'use client'

import {
  ArrowUp,
  Bot,
  CircleStop,
  Eraser,
  KeyRound,
  Loader2,
  Settings2,
  Sparkles,
  User,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { api } from '@/lib/api'
import { useI18n } from '@/i18n/provider'
import { useRemote } from '@/lib/use-remote'
import { useAuthStore } from '@/stores/auth'
import { cn } from '@/lib/utils'

type Message = { id: string; role: 'user' | 'assistant'; content: string; meta?: string }
type KeyRecord = { id: number; name: string; key: string }

const fallbackModels = ['gpt-5.2', 'claude-opus-4.6', 'gemini-3.1-pro', 'deepseek-v4', 'qwen-3.5-max']

export function PlaygroundPage() {
  const { t } = useI18n()
  const accessToken = useAuthStore((state) => state.accessToken)
  const models = useRemote<string[]>('/api/user/models', fallbackModels)
  const keys = useRemote<{ items: KeyRecord[] }>('/api/token/?p=1&size=100', { items: [] })
  const [model, setModel] = useState('gpt-5.2')
  const [keyId, setKeyId] = useState('')
  const [temperature, setTemperature] = useState('0.7')
  const [maxTokens, setMaxTokens] = useState('1024')
  const [system, setSystem] = useState('You are a precise, helpful assistant.')
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [latency, setLatency] = useState<number | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  const modelOptions = models.data?.length ? models.data : fallbackModels
  const keyOptions = keys.data?.items ?? []

  useEffect(() => {
    if (!modelOptions.includes(model) && modelOptions.length) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setModel(modelOptions[0])
    }
  }, [model, modelOptions])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const canSend = input.trim().length > 0 && !sending

  async function getApiKey(): Promise<string | null> {
    if (keyId) {
      try {
        const result = await api.post<{ key: string }>(`/api/token/${keyId}/key`)
        return result.key
      } catch {
        return null
      }
    }
    const first = keyOptions[0]
    if (!first) return null
    try {
      const result = await api.post<{ key: string }>(`/api/token/${first.id}/key`)
      return result.key
    } catch {
      return null
    }
  }

  async function send() {
    const content = input.trim()
    if (!content || sending) return
    const userMessage: Message = { id: crypto.randomUUID(), role: 'user', content }
    const assistantId = crypto.randomUUID()
    setMessages((current) => [...current, userMessage, { id: assistantId, role: 'assistant', content: '' }])
    setInput('')
    setSending(true)
    // eslint-disable-next-line react-hooks/purity
    const started = performance.now()

    try {
      if (!accessToken || accessToken === 'demo') {
        await new Promise((resolve) => window.setTimeout(resolve, 700))
        updateAssistant(
          assistantId,
          'This is a preview response. Sign in with a real account and select an API key to run the model through the gateway.',
          'demo'
        )
        // eslint-disable-next-line react-hooks/purity
        setLatency(Math.round(performance.now() - started))
        return
      }

      const key = await getApiKey()
      if (!key) {
        updateAssistant(assistantId, 'No API key is available. Create a key first, then select it here.', 'error')
        return
      }

      const response = await fetch('/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          model,
          stream: true,
          temperature: Number(temperature) || 0.7,
          max_tokens: Number(maxTokens) || 1024,
          messages: [
            ...(system.trim() ? [{ role: 'system', content: system.trim() }] : []),
            ...messages.filter((message) => message.content).map((message) => ({
              role: message.role,
              content: message.content,
            })),
            { role: 'user', content },
          ],
        }),
      })

      if (!response.ok || !response.body) {
        const payload = await response.text()
        throw new Error(payload || `Request failed with ${response.status}`)
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let combined = ''
      let firstToken = true

      while (true) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed.startsWith('data:')) continue
          const data = trimmed.slice(5).trim()
          if (!data || data === '[DONE]') continue
          try {
            const parsed = JSON.parse(data) as {
              choices?: Array<{ delta?: { content?: string } }>
            }
            const delta = parsed.choices?.[0]?.delta?.content
            if (delta) {
              // eslint-disable-next-line react-hooks/immutability
              combined += delta
              if (firstToken) {
                // eslint-disable-next-line react-hooks/purity
                setLatency(Math.round(performance.now() - started))
                firstToken = false
              }
              setMessages((current) =>
                current.map((message) =>
                  message.id === assistantId ? { ...message, content: combined } : message
                )
              )
            }
          } catch {
            // A partial SSE frame is expected while streaming.
          }
        }
      }
      if (!combined) {
        updateAssistant(assistantId, 'The provider returned an empty completion.', 'empty')
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Request failed'
      updateAssistant(assistantId, message, 'error')
    } finally {
      setSending(false)
    }
  }

  function updateAssistant(id: string, content: string, meta?: string) {
    setMessages((current) =>
      current.map((message) =>
        message.id === id ? { ...message, content, meta } : message
      )
    )
  }

  const estimatedCost = useMemo(() => {
    const tokens = Math.max(1, Math.round(input.length / 4))
    return (tokens / 1_000_000) * 3
  }, [input])

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.chat')}
        title={t('console.playground.title')}
        description={t('console.playground.subtitle')}
        actions={
          <div className='flex items-center gap-2'>

            <Badge variant={accessToken && accessToken !== 'demo' ? 'success' : 'warning'}>
              {accessToken && accessToken !== 'demo' ? 'live gateway' : 'preview mode'}
            </Badge>
            <Button variant='outline' size='sm' onClick={() => { setMessages([]); setLatency(null) }}>
              <Eraser className='size-3.5' />
              {t('console.playground.clear')}
            </Button>
          </div>
        }
      />

      <div className='grid gap-4 xl:grid-cols-[1fr_300px]'>
        <Card className='flex min-h-[620px] flex-col'>
          <CardHeader className='border-b border-line pb-3'>
            <div className='flex items-center gap-2'>
              <Sparkles className='size-4 text-accent' />
              <CardTitle>{model}</CardTitle>
              <Badge variant='outline'>stream</Badge>
            </div>
            <div className='flex items-center gap-3 text-[10px] text-subtle'>
              {latency ? <span>{latency} ms to first token</span> : <span>ready</span>}
              <span>·</span>
              <span>~${estimatedCost.toFixed(4)} next call</span>
            </div>
          </CardHeader>

          <CardContent className='flex flex-1 flex-col p-0'>
            <div className='flex-1 space-y-4 overflow-y-auto px-5 py-5'>
              {messages.length === 0 ? (
                <div className='flex h-full min-h-[320px] flex-col items-center justify-center text-center'>
                  <span className='grid size-11 place-items-center rounded-lg border border-line bg-canvas text-accent'>
                    <Bot className='size-5' />
                  </span>
                  <p className='mt-4 text-[13px] font-medium'>{t('console.playground.empty')}</p>
                  <p className='mt-1 max-w-sm text-[11px] leading-5 text-muted'>
                    Stream a completion, inspect latency and compare models without leaving the console.
                  </p>
                  <div className='mt-5 flex flex-wrap justify-center gap-2'>
                    {['Summarize this incident', 'Draft a migration plan', 'Explain a pricing table'].map((prompt) => (
                      <button
                        key={prompt}
                        type='button'
                        onClick={() => setInput(prompt)}
                        className='rounded-full border border-line bg-surface px-3 py-1.5 text-[10px] text-muted transition-colors hover:border-accent/40 hover:text-ink'
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((message) => (
                  <div key={message.id} className={cn('flex gap-3', message.role === 'user' && 'justify-end')}>
                    {message.role === 'assistant' ? (
                      <span className='mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong'>
                        <Bot className='size-3.5' />
                      </span>
                    ) : null}
                    <div className={cn('max-w-[78%]', message.role === 'user' && 'order-first')}>
                      <div
                        className={cn(
                          'whitespace-pre-wrap rounded-lg px-3.5 py-2.5 text-[12px] leading-6',
                          message.role === 'user'
                            ? 'bg-ink text-canvas'
                            : 'border border-line bg-canvas/50 text-ink'
                        )}
                      >
                        {message.content || <TypingDots />}
                      </div>
                      {message.meta ? (
                        <p className='mt-1 text-[9px] uppercase tracking-[0.1em] text-subtle'>
                          {message.meta}
                        </p>
                      ) : null}
                    </div>
                    {message.role === 'user' ? (
                      <span className='mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-canvas text-muted'>
                        <User className='size-3.5' />
                      </span>
                    ) : null}
                  </div>
                ))
              )}
              <div ref={endRef} />
            </div>

            <div className='border-t border-line p-3'>
              <div className='flex items-end gap-2 rounded-md border border-line bg-canvas/40 p-2 focus-within:border-accent/50'>
                <Textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      void send()
                    }
                  }}
                  placeholder={t('console.playground.placeholder')}
                  className='min-h-10 resize-none border-0 bg-transparent p-1.5 shadow-none focus:ring-0'
                  rows={1}
                />
                <Button size='icon' onClick={send} disabled={!canSend} aria-label={t('console.playground.send')}>
                  {sending ? <Loader2 className='size-4 animate-spin' /> : <ArrowUp className='size-4' />}
                </Button>
              </div>
              <p className='mt-2 text-center text-[9px] text-subtle'>
                Enter to send · Shift + Enter for a new line
              </p>
            </div>
          </CardContent>
        </Card>

        <div className='space-y-4'>
          <Card>
            <CardHeader>
              <div className='flex items-center gap-2'>
                <Settings2 className='size-4 text-subtle' />
                <CardTitle>Parameters</CardTitle>
              </div>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div>
                <Label>{t('console.playground.model')}</Label>
                <Select value={model} onValueChange={setModel}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {modelOptions.map((item) => (
                      <SelectItem key={item} value={item}>
                        {item}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>
                  <span className='inline-flex items-center gap-1.5'>
                    <KeyRound className='size-3' />
                    API key
                  </span>
                </Label>
                <Select value={keyId || 'auto'} onValueChange={(value) => setKeyId(value === 'auto' ? '' : value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='auto'>Auto · first available</SelectItem>
                    {keyOptions.map((key) => (
                      <SelectItem key={key.id} value={String(key.id)}>
                        {key.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className='grid grid-cols-2 gap-2'>
                <div>
                  <Label htmlFor='temperature'>{t('console.playground.temperature')}</Label>
                  <Input id='temperature' type='number' step='0.1' min='0' max='2' value={temperature} onChange={(event) => setTemperature(event.target.value)} />
                </div>
                <div>
                  <Label htmlFor='max-tokens'>{t('console.playground.maxTokens')}</Label>
                  <Input id='max-tokens' type='number' min='1' value={maxTokens} onChange={(event) => setMaxTokens(event.target.value)} />
                </div>
              </div>
              <div>
                <Label htmlFor='system'>{t('console.playground.system')}</Label>
                <Textarea id='system' value={system} onChange={(event) => setSystem(event.target.value)} rows={4} className='text-[11px]' />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Session</CardTitle>
            </CardHeader>
            <CardContent className='space-y-2 text-[10.5px]'>
              <Row label='Messages' value={String(messages.length)} />
              <Row label='Model' value={model} />
              <Row label='Streaming' value='enabled' />
              <Row label='First token' value={latency ? `${latency} ms` : '—'} />
              <Row label='Estimate' value={`$${estimatedCost.toFixed(5)}`} />
            </CardContent>
          </Card>

          <Button
            variant='outline'
            size='sm'
            className='w-full'
            onClick={() => toast.info('Stop is available while a stream is active.')}
            disabled={!sending}
          >
            <CircleStop className='size-3.5' />
            Stop generation
          </Button>
        </div>
      </div>
    </div>
  )
}

function TypingDots() {
  return (
    <span className='inline-flex items-center gap-1 py-1'>
      <span className='size-1.5 animate-pulse rounded-full bg-subtle' />
      <span className='size-1.5 animate-pulse rounded-full bg-subtle [animation-delay:120ms]' />
      <span className='size-1.5 animate-pulse rounded-full bg-subtle [animation-delay:240ms]' />
    </span>
  )
}

function Row(props: { label: string; value: string }) {
  return (
    <div className='flex items-center justify-between gap-3 border-b border-line pb-2 last:border-0 last:pb-0'>
      <span className='text-subtle'>{props.label}</span>
      <span className='font-mono text-[10px]'>{props.value}</span>
    </div>
  )
}
