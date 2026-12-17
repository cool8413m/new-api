'use client'

import {
  ArrowUp,
  Bot,
  CircleStop,
  Copy,
  KeyRound,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Settings2,
  Share2,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, EmptyPanel } from '@/components/console/page-header'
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
import { localePath, toBcp47, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { useRemote } from '@/lib/use-remote'
import { cn, formatRelative } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import {
  fallbackModels,
  resolveChatApiKey,
  streamChatCompletion,
  type ChatRequestMessage,
  type KeyRecord,
} from './chat-api'
import { ChatMessageBubble } from './chat-message'
import { buildSharePayload, encodeSharePayload } from './chat-share'
import {
  createChatId,
  createConversation,
  emptyChatState,
  loadChatState,
  saveChatState,
  sortConversations,
  titleFromMessage,
} from './chat-storage'
import type {
  ChatConversation,
  ChatMessage,
  ChatMessageStatus,
  ChatState,
} from './chat-types'

export function ChatPage(props: { locale: Locale }) {
  const { t } = useI18n()
  const accessToken = useAuthStore((state) => state.accessToken)
  const isDemo = !accessToken || accessToken === 'demo'
  const models = useRemote<string[]>('/api/user/models', fallbackModels, {
    enabled: !isDemo,
  })
  const keys = useRemote<{ items: KeyRecord[] }>(
    '/api/token/?p=1&size=100',
    { items: [] },
    { enabled: !isDemo }
  )
  const [chatState, setChatState] = useState<ChatState>(emptyChatState)
  const [hydrated, setHydrated] = useState(false)
  const [query, setQuery] = useState('')
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [keyId, setKeyId] = useState('')
  const [renameTarget, setRenameTarget] = useState<ChatConversation | null>(
    null
  )
  const [renameValue, setRenameValue] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<ChatConversation | null>(
    null
  )
  const [shareLink, setShareLink] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const endRef = useRef<HTMLDivElement>(null)

  const modelOptions = useMemo(() => {
    const remote = models.data?.length ? models.data : fallbackModels
    return Array.from(new Set(remote))
  }, [models.data])
  const keyOptions = keys.data?.items ?? []
  const conversations = useMemo(
    () => sortConversations(chatState.conversations),
    [chatState.conversations]
  )
  const activeConversation = useMemo(
    () =>
      chatState.conversations.find(
        (conversation) => conversation.id === chatState.activeId
      ) ?? null,
    [chatState.activeId, chatState.conversations]
  )
  const activeModelOptions = useMemo(() => {
    const current = activeConversation?.model
    if (current && !modelOptions.includes(current)) {
      return [current, ...modelOptions]
    }
    return modelOptions
  }, [activeConversation?.model, modelOptions])
  const filteredConversations = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return conversations
    return conversations.filter((conversation) => {
      const title = (
        conversation.title.trim() || t('New conversation')
      ).toLowerCase()
      return (
        title.includes(normalized) ||
        conversation.model.toLowerCase().includes(normalized)
      )
    })
  }, [conversations, query, t])

  useEffect(() => {
    const loaded = loadChatState()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setChatState(loaded)
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    const timer = window.setTimeout(() => saveChatState(chatState), 250)
    return () => window.clearTimeout(timer)
  }, [chatState, hydrated])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [activeConversation?.messages, chatState.activeId])

  useEffect(
    () => () => {
      abortRef.current?.abort()
    },
    []
  )

  const canSend =
    input.trim().length > 0 && !sending && Boolean(activeConversation)
  const canShare = useMemo(() => {
    if (!activeConversation || sending) return false
    return buildSharePayload(activeConversation).messages.length > 0
  }, [activeConversation, sending])

  function updateConversation(
    id: string,
    updater: (conversation: ChatConversation) => ChatConversation
  ) {
    setChatState((current) => ({
      ...current,
      conversations: current.conversations.map((conversation) =>
        conversation.id === id ? updater(conversation) : conversation
      ),
    }))
  }

  function updateAssistant(
    conversationId: string,
    messageId: string,
    updater: (message: ChatMessage) => ChatMessage
  ) {
    updateConversation(conversationId, (conversation) => ({
      ...conversation,
      messages: conversation.messages.map((message) =>
        message.id === messageId ? updater(message) : message
      ),
    }))
  }

  function patchAssistant(
    conversationId: string,
    messageId: string,
    patch: Partial<ChatMessage> & { status?: ChatMessageStatus }
  ) {
    updateAssistant(conversationId, messageId, (message) => ({
      ...message,
      ...patch,
    }))
  }

  function stopGeneration() {
    abortRef.current?.abort()
  }

  function handleNewConversation() {
    if (sending) stopGeneration()
    const model = modelOptions[0] ?? fallbackModels[0]
    const conversation = createConversation(model)
    setChatState((current) => ({
      ...current,
      activeId: conversation.id,
      conversations: [conversation, ...current.conversations],
    }))
    setInput('')
  }

  function handleSelectConversation(id: string) {
    if (id === chatState.activeId) return
    if (sending) stopGeneration()
    setChatState((current) => ({ ...current, activeId: id }))
    setInput('')
  }

  function handleModelChange(value: string) {
    if (!activeConversation) return
    updateConversation(activeConversation.id, (conversation) => ({
      ...conversation,
      model: value,
    }))
  }

  function handleSystemPromptChange(value: string) {
    if (!activeConversation) return
    updateConversation(activeConversation.id, (conversation) => ({
      ...conversation,
      systemPrompt: value,
    }))
  }

  function openRename(conversation: ChatConversation) {
    setRenameTarget(conversation)
    setRenameValue(conversation.title)
  }

  function saveRename() {
    if (!renameTarget) return
    const title = renameValue.trim()
    if (!title) return
    updateConversation(renameTarget.id, (conversation) => ({
      ...conversation,
      title,
      updatedAt: Date.now(),
    }))
    setRenameTarget(null)
    toast.success(t('Conversation renamed'))
  }

  function confirmDelete() {
    if (!deleteTarget) return
    const targetId = deleteTarget.id
    if (sending && chatState.activeId === targetId) stopGeneration()
    setChatState((current) => {
      const remaining = current.conversations.filter(
        (conversation) => conversation.id !== targetId
      )
      const sorted = sortConversations(remaining)
      const activeId =
        current.activeId === targetId
          ? (sorted[0]?.id ?? null)
          : current.activeId
      return { ...current, conversations: remaining, activeId }
    })
    setDeleteTarget(null)
    toast.success(t('Conversation deleted'))
  }

  function openShare() {
    if (!activeConversation) return
    const payload = buildSharePayload(activeConversation)
    if (payload.messages.length === 0) {
      toast.error(t('Nothing to share yet'))
      return
    }
    const encoded = encodeSharePayload(payload)
    const link = `${window.location.origin}${localePath(props.locale, '/chat/share')}#${encoded}`
    setShareLink(link)
  }

  async function copyShareLink() {
    if (!shareLink) return
    try {
      await navigator.clipboard.writeText(shareLink)
      toast.success(t('Share link copied'))
    } catch {
      toast.error(t('Unable to copy link'))
    }
  }

  async function send() {
    const content = input.trim()
    if (!content || sending || !activeConversation) return
    const conversationId = activeConversation.id
    const conversationSnapshot = activeConversation
    const createdAt = Date.now()
    const userMessage: ChatMessage = {
      id: createChatId(),
      role: 'user',
      content,
      createdAt,
    }
    const assistantId = createChatId()
    const assistantMessage: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      status: 'streaming',
      createdAt,
    }
    const requestMessages: ChatRequestMessage[] = []
    if (conversationSnapshot.systemPrompt.trim()) {
      requestMessages.push({
        role: 'system',
        content: conversationSnapshot.systemPrompt.trim(),
      })
    }
    for (const message of conversationSnapshot.messages) {
      if (!message.content.trim()) continue
      if (message.role === 'assistant' && message.status === 'error') continue
      requestMessages.push({ role: message.role, content: message.content })
    }
    requestMessages.push({ role: 'user', content })

    setInput('')
    setSending(true)
    updateConversation(conversationId, (conversation) => ({
      ...conversation,
      title: conversation.title.trim()
        ? conversation.title
        : titleFromMessage(content),
      updatedAt: createdAt,
      messages: [...conversation.messages, userMessage, assistantMessage],
    }))

    const controller = new AbortController()
    abortRef.current = controller

    try {
      if (isDemo) {
        if (controller.signal.aborted) {
          throw new DOMException('Aborted', 'AbortError')
        }
        await new Promise<void>((resolve, reject) => {
          const timer = window.setTimeout(() => {
            controller.signal.removeEventListener('abort', onAbort)
            resolve()
          }, 650)
          function onAbort() {
            window.clearTimeout(timer)
            reject(new DOMException('Aborted', 'AbortError'))
          }
          controller.signal.addEventListener('abort', onAbort, { once: true })
        })
        patchAssistant(conversationId, assistantId, {
          content: t(
            'This is a preview response. Sign in with a real account and select an API key to run the model through the gateway.'
          ),
          status: 'demo',
        })
        updateConversation(conversationId, (conversation) => ({
          ...conversation,
          updatedAt: Date.now(),
        }))
        return
      }

      const apiKey = await resolveChatApiKey(
        keyId,
        keyOptions,
        controller.signal
      )
      if (!apiKey) {
        patchAssistant(conversationId, assistantId, {
          content: t('No API key is available. Create one in API keys first.'),
          status: 'error',
        })
        return
      }

      const finalText = await streamChatCompletion({
        apiKey,
        model: conversationSnapshot.model,
        messages: requestMessages,
        signal: controller.signal,
        fallbackError: t('Request failed'),
        onDelta: (chunk) => {
          updateAssistant(conversationId, assistantId, (message) => ({
            ...message,
            content: message.content + chunk,
          }))
        },
      })

      if (!finalText.trim()) {
        patchAssistant(conversationId, assistantId, {
          content: t('The provider returned an empty completion.'),
          status: 'error',
        })
        return
      }

      patchAssistant(conversationId, assistantId, {
        content: finalText,
        status: 'complete',
      })
      updateConversation(conversationId, (conversation) => ({
        ...conversation,
        updatedAt: Date.now(),
      }))
    } catch (caught) {
      if (controller.signal.aborted) {
        patchAssistant(conversationId, assistantId, { status: 'stopped' })
      } else {
        const message =
          caught instanceof Error ? caught.message : t('Request failed')
        patchAssistant(conversationId, assistantId, {
          content: message,
          status: 'error',
        })
        updateConversation(conversationId, (conversation) => ({
          ...conversation,
          updatedAt: Date.now(),
        }))
      }
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setSending(false)
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.chat')}
        title={t('console.nav.chatPresets')}
        description={t(
          'Stream conversations through the gateway with history saved in this browser.'
        )}
        actions={
          <div className='flex items-center gap-2'>
            <Badge variant={isDemo ? 'warning' : 'success'}>
              {isDemo ? t('Preview mode') : t('Live gateway')}
            </Badge>
            <Button size='sm' onClick={handleNewConversation}>
              <Plus className='size-3.5' />
              {t('New conversation')}
            </Button>
          </div>
        }
      />

      <div className='grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_280px]'>
        <Card className='flex max-h-[680px] min-h-[280px] flex-col overflow-hidden'>
          <div className='space-y-2 border-b border-line p-3'>
            <div className='flex items-center justify-between gap-2'>
              <span className='text-[10px] uppercase tracking-[0.14em] text-subtle'>
                {t('Conversations')}
              </span>
              <Badge variant='outline'>{filteredConversations.length}</Badge>
            </div>
            <div className='relative'>
              <Search className='absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-subtle' />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('Search conversations')}
                className='h-8 pl-8 text-[12px]'
              />
            </div>
          </div>
          <div className='min-h-0 flex-1 overflow-y-auto'>
            {filteredConversations.length === 0 ? (
              <div className='px-4 py-8 text-center text-[11px] leading-5 text-muted'>
                {conversations.length === 0
                  ? t('No conversations yet')
                  : t('No conversations found')}
              </div>
            ) : (
              filteredConversations.map((conversation) => {
                const active = conversation.id === chatState.activeId
                const title =
                  conversation.title.trim() || t('New conversation')
                return (
                  <div
                    key={conversation.id}
                    className={cn(
                      'group flex items-start gap-2 border-b border-line/70 px-3 py-2.5 last:border-0',
                      active && 'bg-accent-soft/60'
                    )}
                  >
                    <button
                      type='button'
                      onClick={() => handleSelectConversation(conversation.id)}
                      className='min-w-0 flex-1 text-left'
                    >
                      <p
                        className={cn(
                          'truncate text-[12px] font-medium',
                          active ? 'text-accent-strong' : 'text-ink'
                        )}
                      >
                        {title}
                      </p>
                      <div className='mt-1 flex flex-wrap items-center gap-1.5 text-[9.5px] text-subtle'>
                        <span className='font-mono'>{conversation.model}</span>
                        <span>·</span>
                        <span>
                          {t('{count} messages', {
                            count: conversation.messages.length,
                          })}
                        </span>
                        <span>·</span>
                        <span>
                          {formatRelative(
                            conversation.updatedAt,
                            toBcp47(props.locale)
                          )}
                        </span>
                      </div>
                    </button>
                    <div className='flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100'>
                      <Button
                        variant='ghost'
                        size='icon-sm'
                        aria-label={t('Rename conversation')}
                        onClick={() => openRename(conversation)}
                      >
                        <Pencil className='size-3.5' />
                      </Button>
                      <Button
                        variant='ghost'
                        size='icon-sm'
                        aria-label={t('Delete conversation')}
                        className='text-danger'
                        onClick={() => setDeleteTarget(conversation)}
                      >
                        <Trash2 className='size-3.5' />
                      </Button>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </Card>

        <Card className='flex h-[680px] flex-col overflow-hidden'>
          <CardHeader className='border-b border-line pb-3'>
            <div className='flex min-w-0 flex-wrap items-center justify-between gap-3'>
              <div className='min-w-0'>
                <div className='flex min-w-0 items-center gap-2'>
                  <MessageSquare className='size-4 shrink-0 text-accent' />
                  <CardTitle className='truncate'>
                    {activeConversation
                      ? activeConversation.title.trim() ||
                        t('New conversation')
                      : t('Chat')}
                  </CardTitle>
                  {activeConversation ? (
                    <Badge variant='outline' className='font-mono'>
                      {activeConversation.model}
                    </Badge>
                  ) : null}
                </div>
                <p className='mt-1 text-[10px] text-subtle'>
                  {activeConversation
                    ? t('{count} messages', {
                        count: activeConversation.messages.length,
                      })
                    : t('No conversation selected')}
                </p>
              </div>
              {activeConversation ? (
                <Button
                  variant='outline'
                  size='sm'
                  onClick={openShare}
                  disabled={!canShare}
                >
                  <Share2 className='size-3.5' />
                  {t('Share')}
                </Button>
              ) : null}
            </div>
          </CardHeader>

          <CardContent className='flex min-h-0 flex-1 flex-col p-0'>
            <div className='min-h-0 flex-1 overflow-y-auto px-5 py-5'>
              {!activeConversation ? (
                <div className='flex h-full items-center justify-center'>
                  <div className='w-full'>
                    <EmptyPanel
                      icon={<MessageSquare className='size-4' />}
                      title={t('No conversation selected')}
                      description={t(
                        'Create a new conversation to start chatting.'
                      )}
                      action={
                        <Button size='sm' onClick={handleNewConversation}>
                          <Plus className='size-3.5' />
                          {t('New conversation')}
                        </Button>
                      }
                    />
                  </div>
                </div>
              ) : activeConversation.messages.length === 0 ? (
                <div className='flex h-full min-h-[300px] flex-col items-center justify-center text-center'>
                  <span className='grid size-11 place-items-center rounded-lg border border-line bg-canvas text-accent'>
                    <Bot className='size-5' />
                  </span>
                  <p className='mt-4 text-[13px] font-medium'>
                    {t('Start a conversation')}
                  </p>
                  <p className='mt-1 max-w-sm text-[11px] leading-5 text-muted'>
                    {t('Choose a model and send your first message.')}
                  </p>
                </div>
              ) : (
                <div className='space-y-4'>
                  {activeConversation.messages.map((message) => (
                    <ChatMessageBubble
                      key={message.id}
                      role={message.role}
                      content={message.content}
                      status={message.status}
                    />
                  ))}
                  <div ref={endRef} />
                </div>
              )}
            </div>

            {activeConversation ? (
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
                    placeholder={t('Send a message…')}
                    className='min-h-10 resize-none border-0 bg-transparent p-1.5 shadow-none focus:ring-0'
                    rows={1}
                  />
                  {sending ? (
                    <Button
                      variant='outline'
                      size='icon'
                      onClick={stopGeneration}
                      aria-label={t('Stop generating')}
                    >
                      <CircleStop className='size-4' />
                    </Button>
                  ) : (
                    <Button
                      size='icon'
                      onClick={() => void send()}
                      disabled={!canSend}
                      aria-label={t('Send')}
                    >
                      <ArrowUp className='size-4' />
                    </Button>
                  )}
                </div>
                <p className='mt-2 text-center text-[9px] text-subtle'>
                  {t('Enter to send · Shift + Enter for a new line')}
                </p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className='space-y-4 lg:col-span-2 xl:col-span-1'>
          <Card>
            <CardHeader>
              <div className='flex items-center gap-2'>
                <Settings2 className='size-4 text-subtle' />
                <CardTitle>{t('Chat settings')}</CardTitle>
              </div>
            </CardHeader>
            <CardContent className='space-y-4'>
              <div>
                <Label>{t('Model')}</Label>
                <Select
                  value={
                    activeConversation?.model ??
                    activeModelOptions[0] ??
                    fallbackModels[0]
                  }
                  onValueChange={handleModelChange}
                  disabled={!activeConversation}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {activeModelOptions.map((item) => (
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
                    {t('API key')}
                  </span>
                </Label>
                <Select
                  value={keyId || 'auto'}
                  onValueChange={(value) =>
                    setKeyId(value === 'auto' ? '' : value)
                  }
                  disabled={isDemo}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='auto'>
                      {t('Auto · first available')}
                    </SelectItem>
                    {keyOptions.map((key) => (
                      <SelectItem key={key.id} value={String(key.id)}>
                        {key.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {isDemo ? (
                  <p className='mt-1.5 text-[10.5px] leading-5 text-muted'>
                    {t(
                      'Preview mode uses a simulated response and never calls the gateway.'
                    )}
                  </p>
                ) : keys.error ? (
                  <p className='mt-1.5 text-[10.5px] leading-5 text-danger'>
                    {keys.error}
                  </p>
                ) : !keys.loading && keyOptions.length === 0 ? (
                  <p className='mt-1.5 text-[10.5px] leading-5 text-warning'>
                    {t('No API keys found. Create one in API keys first.')}
                  </p>
                ) : null}
              </div>

              <div>
                <Label htmlFor='chat-system-prompt'>
                  {t('System prompt')}
                </Label>
                <Textarea
                  id='chat-system-prompt'
                  value={activeConversation?.systemPrompt ?? ''}
                  onChange={(event) =>
                    handleSystemPromptChange(event.target.value)
                  }
                  placeholder={t('Optional instructions for the assistant')}
                  rows={5}
                  disabled={!activeConversation}
                  className='text-[11px]'
                />
              </div>

              <p className='text-[10px] leading-5 text-subtle'>
                {t('Conversations are saved locally in this browser.')}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog
        open={Boolean(renameTarget)}
        onOpenChange={(open) => {
          if (!open) setRenameTarget(null)
        }}
      >
        <DialogContent className='max-w-md'>
          <DialogHeader>
            <DialogTitle>{t('Rename conversation')}</DialogTitle>
            <DialogDescription>
              {t('Update the title shown in the conversation list.')}
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label htmlFor='chat-rename'>{t('Title')}</Label>
            <Input
              id='chat-rename'
              value={renameValue}
              onChange={(event) => setRenameValue(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  saveRename()
                }
              }}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button
              variant='outline'
              size='sm'
              onClick={() => setRenameTarget(null)}
            >
              {t('Cancel')}
            </Button>
            <Button
              size='sm'
              onClick={saveRename}
              disabled={!renameValue.trim()}
            >
              {t('Save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={t('Delete conversation?')}
        description={t(
          'This permanently removes the conversation from this browser.'
        )}
        confirmLabel={t('Delete')}
        cancelLabel={t('Cancel')}
        danger
        onConfirm={confirmDelete}
      />

      <Dialog
        open={Boolean(shareLink)}
        onOpenChange={(open) => {
          if (!open) setShareLink(null)
        }}
      >
        <DialogContent className='max-w-xl'>
          <DialogHeader>
            <DialogTitle>{t('Share conversation')}</DialogTitle>
            <DialogDescription>
              {t(
                'Anyone with this link can view a read-only copy. The conversation is encoded in the link itself.'
              )}
            </DialogDescription>
          </DialogHeader>
          <Input
            readOnly
            value={shareLink ?? ''}
            onFocus={(event) => event.currentTarget.select()}
            aria-label={t('Share link')}
            className='font-mono text-[11px]'
          />
          {shareLink && shareLink.length > 8000 ? (
            <p className='mt-2 text-[10.5px] leading-5 text-warning'>
              {t(
                'This conversation is large; the share link may exceed some browser or chat limits.'
              )}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              variant='outline'
              size='sm'
              onClick={() => setShareLink(null)}
            >
              {t('Close')}
            </Button>
            <Button size='sm' onClick={() => void copyShareLink()}>
              <Copy className='size-3.5' />
              {t('Copy link')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
