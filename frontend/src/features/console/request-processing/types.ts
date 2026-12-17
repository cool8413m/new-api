export type LocalizedText = string | Record<string, string>

export type PluginConfigField = {
  default?: unknown
  [key: string]: unknown
}

export type RequestPluginConfigSchema = {
  properties?: Record<string, PluginConfigField>
  required?: string[]
} | null

export type TaskPluginOption = {
  key: string
  name: string
  name_i18n?: LocalizedText | null
  description?: LocalizedText | null
  transform?: boolean
  transform_hooks?: string[] | null
  configSchema?: RequestPluginConfigSchema
  scope?: { models?: string[] | null; channelTypes?: number[] | null } | null
}

export type RequestPluginScope = {
  models: string[]
  channel_types: number[]
}

export type RequestPluginInstance = {
  id: string
  name: string
  plugin: string
  enabled: boolean
  global: boolean
  groups: string[] | null
  models: string[] | null
  config?: Record<string, unknown> | null
  plugin_scope?: RequestPluginScope | null
}

export type RequestPluginInstanceList = {
  instances: RequestPluginInstance[]
}

export type RequestPluginDryRunStep = {
  instance: string
  name: string
  plugin: string
  stage: string
  action: string
  effects: number
  findings?: Array<{ rule: string; category?: string; count: number }> | null
  duration_ms: number
  error?: string
}

export type RequestPluginDryRunResult = {
  rejected: { code: string; message: string; instance: string } | null
  failed: { instance: string; error: string } | null
  steps: RequestPluginDryRunStep[] | null
  body: unknown
  headers?: {
    set?: Record<string, string> | null
    remove?: string[] | null
  }
  reasoning_effort?: string
  reasoning_effort_before?: string
  reply?: {
    text: string
    stopped: { instance: string; code: string; message: string } | null
  } | null
  record?: unknown
}
