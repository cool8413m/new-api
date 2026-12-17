export type ChatRole = 'user' | 'assistant'

export type ChatMessageStatus = 'streaming' | 'complete' | 'error' | 'stopped' | 'demo'

export type ChatMessage = {
  id: string
  role: ChatRole
  content: string
  status?: ChatMessageStatus
  createdAt: number
}

export type ChatConversation = {
  id: string
  title: string
  model: string
  systemPrompt: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

export type ChatState = {
  version: 1
  activeId: string | null
  conversations: ChatConversation[]
}
