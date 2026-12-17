import { truncate } from '@/lib/utils'

import type {
  ChatConversation,
  ChatMessage,
  ChatMessageStatus,
  ChatState,
} from './chat-types'

const STORAGE_KEY = 'new-api-console-chat-v1'
const messageStatuses: ChatMessageStatus[] = [
  'streaming',
  'complete',
  'error',
  'stopped',
  'demo',
]

export function emptyChatState(): ChatState {
  return { version: 1, activeId: null, conversations: [] }
}

export function createChatId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function createConversation(model: string): ChatConversation {
  const now = Date.now()
  return {
    id: createChatId(),
    title: '',
    model: model || 'gpt-5.2',
    systemPrompt: '',
    messages: [],
    createdAt: now,
    updatedAt: now,
  }
}

export function titleFromMessage(content: string): string {
  return truncate(content.replace(/\s+/g, ' ').trim(), 48)
}

export function sortConversations(
  conversations: ChatConversation[]
): ChatConversation[] {
  return [...conversations].sort((a, b) => b.updatedAt - a.updatedAt)
}

function normalizeStatus(value: unknown): ChatMessageStatus | undefined {
  if (
    typeof value === 'string' &&
    (messageStatuses as string[]).includes(value)
  ) {
    return value as ChatMessageStatus
  }
  return undefined
}

function normalizeMessage(value: unknown): ChatMessage | null {
  if (!value || typeof value !== 'object') return null
  const entry = value as Record<string, unknown>
  if (entry.role !== 'user' && entry.role !== 'assistant') return null
  if (typeof entry.content !== 'string') return null

  if (entry.role === 'assistant' && !entry.content.trim()) return null

  let status: ChatMessageStatus | undefined
  if (entry.role === 'assistant') {
    status = normalizeStatus(entry.status) ?? 'complete'
    if (status === 'streaming') status = 'stopped'
  }

  return {
    id:
      typeof entry.id === 'string' && entry.id ? entry.id : createChatId(),
    role: entry.role,
    content: entry.content,
    status,
    createdAt:
      typeof entry.createdAt === 'number' ? entry.createdAt : Date.now(),
  }
}

function normalizeConversation(value: unknown): ChatConversation | null {
  if (!value || typeof value !== 'object') return null
  const entry = value as Record<string, unknown>
  if (typeof entry.id !== 'string' || !entry.id) return null

  const messages = Array.isArray(entry.messages)
    ? entry.messages
        .map(normalizeMessage)
        .filter((message): message is ChatMessage => message !== null)
    : []

  return {
    id: entry.id,
    title: typeof entry.title === 'string' ? entry.title : '',
    model:
      typeof entry.model === 'string' && entry.model ? entry.model : 'gpt-5.2',
    systemPrompt:
      typeof entry.systemPrompt === 'string' ? entry.systemPrompt : '',
    messages,
    createdAt:
      typeof entry.createdAt === 'number' ? entry.createdAt : Date.now(),
    updatedAt:
      typeof entry.updatedAt === 'number' ? entry.updatedAt : Date.now(),
  }
}

export function loadChatState(): ChatState {
  if (typeof window === 'undefined') return emptyChatState()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyChatState()
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const conversations = Array.isArray(parsed.conversations)
      ? parsed.conversations
          .map(normalizeConversation)
          .filter(
            (conversation): conversation is ChatConversation =>
              conversation !== null
          )
      : []
    const sorted = sortConversations(conversations)
    const storedActiveId =
      typeof parsed.activeId === 'string' ? parsed.activeId : null
    const activeId =
      storedActiveId &&
      sorted.some((conversation) => conversation.id === storedActiveId)
        ? storedActiveId
        : (sorted[0]?.id ?? null)

    return { version: 1, activeId, conversations: sorted }
  } catch {
    return emptyChatState()
  }
}

export function saveChatState(state: ChatState) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Private browsing or a full quota should not break the chat view.
  }
}
