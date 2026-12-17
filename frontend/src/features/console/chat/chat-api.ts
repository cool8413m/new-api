import { api } from '@/lib/api'

export type KeyRecord = {
  id: number
  name: string
  status?: number
}

export type ChatRequestMessage = {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export const fallbackModels = [
  'gpt-5.2',
  'claude-opus-4.6',
  'gemini-3.1-pro',
  'deepseek-v4',
  'qwen-3.5-max',
]

export async function resolveChatApiKey(
  keyId: string,
  keys: KeyRecord[],
  signal?: AbortSignal
): Promise<string | null> {
  const selected = keyId
    ? keys.find((item) => String(item.id) === keyId)
    : (keys.find((item) => item.status === 1) ?? keys[0])

  let targetId: number | undefined
  if (selected) {
    targetId = selected.id
  } else if (keyId) {
    const numericId = Number(keyId)
    if (Number.isFinite(numericId) && numericId > 0) targetId = numericId
  }
  if (!targetId) return null

  const result = await api.post<{ key: string }>(
    `/api/token/${targetId}/key`,
    undefined,
    { signal }
  )
  const key = result?.key?.trim()
  if (!key) return null
  return key.startsWith('sk-') ? key : `sk-${key}`
}

function extractErrorText(
  raw: string,
  status: number,
  fallbackError: string
): string {
  try {
    const parsed = JSON.parse(raw) as {
      error?: { message?: unknown } | string
      message?: unknown
    }
    if (typeof parsed.error === 'string' && parsed.error.trim()) {
      return parsed.error
    }
    if (
      parsed.error &&
      typeof parsed.error === 'object' &&
      typeof parsed.error.message === 'string' &&
      parsed.error.message.trim()
    ) {
      return parsed.error.message
    }
    if (typeof parsed.message === 'string' && parsed.message.trim()) {
      return parsed.message
    }
  } catch {
    // Non-JSON error bodies fall through to raw text.
  }
  const trimmed = raw.trim()
  return trimmed || `${fallbackError} (${status})`
}

function extractCompletionContent(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as {
      choices?: Array<{ message?: { content?: unknown }; text?: unknown }>
    }
    const choice = parsed.choices?.[0]
    if (typeof choice?.message?.content === 'string') {
      return choice.message.content
    }
    if (typeof choice?.text === 'string') return choice.text
  } catch {
    // Invalid non-stream payloads are treated as empty completions.
  }
  return ''
}

type StreamParams = {
  apiKey: string
  model: string
  messages: ChatRequestMessage[]
  signal: AbortSignal
  fallbackError: string
  onDelta: (chunk: string) => void
}

export async function streamChatCompletion(
  params: StreamParams
): Promise<string> {
  const response = await fetch('/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      stream: true,
      temperature: 0.7,
      messages: params.messages,
    }),
    signal: params.signal,
  })

  if (!response.ok || !response.body) {
    const payload = await response.text()
    throw new Error(
      extractErrorText(payload, response.status, params.fallbackError)
    )
  }

  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('text/event-stream')) {
    const raw = await response.text()
    const content = extractCompletionContent(raw)
    if (!content) {
      throw new Error(
        extractErrorText(raw, response.status, params.fallbackError)
      )
    }
    params.onDelta(content)
    return content
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let combined = ''
  let done = false

  const handleLine = (line: string) => {
    const trimmed = line.trim()
    if (!trimmed.startsWith('data:')) return
    const data = trimmed.slice(5).trim()
    if (!data) return
    if (data === '[DONE]') {
      done = true
      return
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(data)
    } catch {
      return
    }
    if (!parsed || typeof parsed !== 'object') return

    const record = parsed as {
      error?: { message?: unknown } | string
      choices?: Array<{
        delta?: { content?: unknown }
        message?: { content?: unknown }
      }>
    }
    if (record.error) {
      if (typeof record.error === 'string') {
        throw new Error(record.error || params.fallbackError)
      }
      const message = record.error.message
      throw new Error(
        typeof message === 'string' && message ? message : params.fallbackError
      )
    }

    const choice = record.choices?.[0]
    const delta = choice?.delta?.content
    const messageContent = choice?.message?.content
    let chunk = ''
    if (typeof delta === 'string') chunk = delta
    else if (typeof messageContent === 'string') chunk = messageContent
    if (!chunk) return

    combined += chunk
    params.onDelta(chunk)
  }

  while (!done) {
    const { value, done: streamDone } = await reader.read()
    if (streamDone) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      handleLine(line)
      if (done) break
    }
  }
  if (!done && buffer.trim()) handleLine(buffer)

  return combined
}
