import type { ChatConversation } from './chat-types'

export type SharedChatMessage = {
  role: 'user' | 'assistant'
  content: string
}

export type SharedChatPayload = {
  title: string
  model: string
  systemPrompt: string
  messages: SharedChatMessage[]
}

export function buildSharePayload(
  conversation: ChatConversation
): SharedChatPayload {
  return {
    title: conversation.title.trim(),
    model: conversation.model,
    systemPrompt: conversation.systemPrompt.trim(),
    messages: conversation.messages
      .filter(
        (message) =>
          message.status !== 'error' &&
          message.status !== 'streaming' &&
          message.content.trim().length > 0
      )
      .map((message) => ({
        role: message.role,
        content: message.content,
      })),
  }
}

export function encodeSharePayload(payload: SharedChatPayload): string {
  const envelope = JSON.stringify({ v: 1, ...payload })
  const bytes = new TextEncoder().encode(envelope)
  let binary = ''
  const chunkSize = 0x8000
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(index, index + chunkSize)
    )
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

export function decodeSharePayload(encoded: string): SharedChatPayload | null {
  if (!encoded || encoded.length > 1_500_000) return null
  try {
    const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized.padEnd(
      Math.ceil(normalized.length / 4) * 4,
      '='
    )
    const binary = atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as unknown
    if (!parsed || typeof parsed !== 'object') return null

    const record = parsed as Record<string, unknown>
    if (record.v !== 1 || !Array.isArray(record.messages)) return null

    const messages: SharedChatMessage[] = []
    for (const item of record.messages) {
      if (!item || typeof item !== 'object') return null
      const entry = item as Record<string, unknown>
      if (entry.role !== 'user' && entry.role !== 'assistant') return null
      if (typeof entry.content !== 'string' || !entry.content.trim()) {
        return null
      }
      messages.push({ role: entry.role, content: entry.content })
    }
    if (messages.length === 0) return null

    return {
      title: typeof record.title === 'string' ? record.title : '',
      model: typeof record.model === 'string' ? record.model : '',
      systemPrompt:
        typeof record.systemPrompt === 'string' ? record.systemPrompt : '',
      messages,
    }
  } catch {
    return null
  }
}
