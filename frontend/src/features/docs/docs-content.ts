import type { Locale } from '@/i18n/config'

import { errorDocPages } from './docs-errors'

export type DocsLocale = 'en' | 'zh-CN' | 'zh-TW'

export type DocBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'subheading'; text: string }
  | { type: 'list'; ordered?: boolean; items: string[] }
  | { type: 'steps'; items: Array<{ title: string; text: string }> }
  | { type: 'code'; label?: string; code: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'error_catalog' }
  | {
      type: 'callout'
      tone?: 'info' | 'warning' | 'success'
      title?: string
      text: string
    }
  | {
      type: 'cards'
      items: Array<{
        title: string
        text: string
        href?: string
        external?: boolean
      }>
    }

export type DocSection = {
  id: string
  title: string
  blocks: DocBlock[]
}

export type DocPage = {
  slug: string
  group: 'guide' | 'api'
  title: string
  description: string
  sections: DocSection[]
}

export type DocVariables = {
  origin: string
  model: string
  brand: string
  modelCount: string
}

export type DocErrorCatalogItem = {
  code: string
  category: string
  retryable: boolean
  http_status: number
  message: string
}

export type DocsNavPage = Pick<DocPage, 'slug' | 'group' | 'title' | 'description'>

export type DocsSearchEntry = DocsNavPage & {
  text: string
}

export const DEFAULT_DOC_SLUG = 'userguide/introduction'

export function docPath(slug: string): string {
  return slug === DEFAULT_DOC_SLUG ? '/docs' : `/docs/${slug}`
}

const HEADERS = `Authorization: Bearer $API_KEY
Content-Type: application/json`

const CODE_CHAT = `curl {{origin}}/v1/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "{{model}}",
    "messages": [
      { "role": "user", "content": "Hello from the gateway" }
    ],
    "stream": false
  }'`

const CODE_CHAT_STREAM = `curl {{origin}}/v1/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "{{model}}",
    "messages": [
      { "role": "user", "content": "Stream a short answer" }
    ],
    "stream": true
  }'`

const CODE_SSE = `data: {"id":"chatcmpl_xxx","object":"chat.completion.chunk","choices":[{"delta":{"content":"Hello"}}]}

data: {"id":"chatcmpl_xxx","object":"chat.completion.chunk","choices":[{"delta":{},"finish_reason":"stop"}]}

data: [DONE]`

const CODE_NODE = `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.API_KEY,
  baseURL: "{{origin}}/v1",
});

const completion = await client.chat.completions.create({
  model: "{{model}}",
  messages: [{ role: "user", content: "Hello" }],
});

console.log(completion.choices[0]?.message);`

const CODE_MODELS = `curl {{origin}}/v1/models \\
  -H "Authorization: Bearer $API_KEY"`

const CODE_RESPONSES = `curl {{origin}}/v1/responses \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "{{model}}",
    "input": "Summarize the gateway in one sentence."
  }'`

const CODE_RESPONSES_VIDEO = `curl {{origin}}/v1/responses \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "{{model}}",
    "input": "A golden retriever running on a beach at sunset",
    "seconds": 5,
    "size": "1280x720"
  }'`

const CODE_RESPONSES_GET = `curl {{origin}}/v1/responses/resp_xxx \\
  -H "Authorization: Bearer $API_KEY"`

const CODE_ANTHROPIC = `curl {{origin}}/v1/messages \\
  -H "x-api-key: $API_KEY" \\
  -H "anthropic-version: 2023-06-01" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "{{model}}",
    "max_tokens": 1024,
    "messages": [
      { "role": "user", "content": "Hello" }
    ]
  }'`

const CODE_GEMINI = `curl "{{origin}}/v1beta/models/{{model}}:generateContent?key=$API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "contents": [
      { "role": "user", "parts": [{ "text": "Hello" }] }
    ]
  }'`

const CODE_EMBEDDINGS = `curl {{origin}}/v1/embeddings \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "{{model}}",
    "input": "gateway routing and billing"
  }'`

const CODE_RERANK = `curl {{origin}}/v1/rerank \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "{{model}}",
    "query": "gateway",
    "documents": ["model routing", "billing", "channel health"]
  }'`

const CODE_IMAGES = `curl {{origin}}/v1/images/generations \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "{{model}}",
    "prompt": "A minimal AI gateway control plane",
    "size": "1024x1024"
  }'`

const CODE_VIDEO = `curl {{origin}}/v1/videos \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "{{model}}",
    "prompt": "A golden retriever running on a beach at sunset",
    "seconds": 5,
    "metadata": { "resolution": "720p", "ratio": "16:9" }
  }'`

const CODE_VIDEO_QUERY = `curl {{origin}}/v1/videos/task_xxx \\
  -H "Authorization: Bearer $API_KEY"

curl "{{origin}}/v1/videos/task_xxx/content" \\
  -H "Authorization: Bearer $API_KEY"`

const CODE_VIDEO_STATUS_RESPONSE = `{
  "id": "task_xxx",
  "object": "video",
  "model": "{{model}}",
  "status": "in_progress",
  "progress": 42,
  "created_at": 1760000000,
  "completed_at": 1760000120,
  "error": {
    "code": "video_generation_failed",
    "message": "The video generation task failed."
  }
}`

const CODE_RESPONSES_RETRIEVE_RESPONSE = `{
  "id": "resp_xxx",
  "object": "response",
  "created_at": 1760000000,
  "status": "in_progress",
  "background": true,
  "completed_at": null,
  "error": null,
  "incomplete_details": null,
  "model": "{{model}}",
  "output": [],
  "usage": null,
  "metadata": {
    "task_id": "task_xxx",
    "task_status": "in_progress",
    "retrieval_path": "/v1/responses/resp_xxx"
  }
}`

const CODE_SEEDANCE_NATIVE = `curl {{origin}}/api/v3/contents/generations/tasks \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "doubao-seedance-2-5-260628",
    "content": [
      { "type": "text", "text": "A golden retriever running on a beach at sunset" }
    ],
    "resolution": "720p",
    "ratio": "16:9",
    "duration": 5
  }'`

const CODE_ERROR = `{
  "error": {
    "message": "Model {{model}} has not been priced by the administrator yet. Please contact the site administrator to enable this model. (request id: 202612191200001234567890abcdef12)",
    "type": "api_error",
    "param": "",
    "code": "model_price_error"
  }
}`

const CODE_GROUP_CONFIG = `{
  "GroupRatio": { "default": 1, "vip": 1.2 },
  "UserUsableGroups": { "default": "Default", "vip": "VIP" },
  "GroupGroupRatio": {
    "vip": { "vip": 0.8 }
  },
  "AutoGroups": ["vip", "default"]
}`

const CODE_PROTOCOLS_TABLE = [
  ['OpenAI Chat', 'POST /v1/chat/completions'],
  ['OpenAI Responses', 'POST /v1/responses'],
  ['Anthropic Messages', 'POST /v1/messages'],
  ['Gemini generateContent', 'POST /v1beta/models/{model}:generateContent'],
  ['OpenAI Embeddings', 'POST /v1/embeddings'],
  ['Rerank', 'POST /v1/rerank'],
  ['OpenAI Images', 'POST /v1/images/generations'],
  ['OpenAI Video / Tasks', 'POST /v1/videos · /v1/tasks/:pluginKey'],
]

const en: DocPage[] = [
  {
    slug: 'userguide/introduction',
    group: 'guide',
    title: 'Platform introduction',
    description:
      'How this deployment turns multiple upstream AI providers into one governed, OpenAI-compatible API surface.',
    sections: [
      {
        id: 'overview',
        title: 'Overview',
        blocks: [
          {
            type: 'paragraph',
            text: '{{brand}} is a self-hosted AI gateway that exposes one unified API for chat, reasoning, embeddings, images, audio, video and asynchronous task models. Clients keep their OpenAI-compatible SDKs while the gateway handles authentication, protocol conversion, channel selection, retries, usage metering and logging.',
          },
          {
            type: 'cards',
            items: [
              {
                title: 'One API surface',
                text: 'Call OpenAI, Anthropic, Gemini and task-style models through one base URL and one API key.',
              },
              {
                title: 'Routing & failover',
                text: 'Channels are organized by group, priority and weight; failed requests can retry a healthy channel.',
              },
              {
                title: 'Billing & groups',
                text: 'Per-token, per-request and expression-based pricing with group ratios and customer discounts.',
              },
              {
                title: 'Control & observability',
                text: 'Manage keys, groups, channels, model pricing, logs, alerts and health from the console.',
              },
            ],
          },
        ],
      },
      {
        id: 'capabilities',
        title: 'Core capabilities',
        blocks: [
          {
            type: 'list',
            items: [
              '**Conversational APIs**: OpenAI Chat Completions, OpenAI Responses, Anthropic Messages and Gemini generateContent.',
              '**Multimodal APIs**: embeddings, rerank, image generation, speech / transcription, video generation and task polling.',
              '**Task plugins**: provider-specific video, image and music workflows with native routes, task status and artifact links.',
              '**Model catalog**: searchable model pages with live pricing, protocol tabs and localized documentation.',
              '**Operations**: groups, quotas, rate limits, security sessions, audit logs, channel health and failover policies.',
            ],
          },
        ],
      },
      {
        id: 'request-flow',
        title: 'Request lifecycle',
        blocks: [
          {
            type: 'steps',
            items: [
              {
                title: 'Authenticate',
                text: 'The gateway validates the API key and resolves the token group, quota, expiry and model permissions.',
              },
              {
                title: 'Select a channel',
                text: 'The request group and model are matched against enabled channels by priority and weighted selection.',
              },
              {
                title: 'Relay or translate',
                text: 'The adaptor converts the request and stream events when the upstream protocol differs from the client protocol.',
              },
              {
                title: 'Meter and settle',
                text: 'Usage is priced with the active model configuration, group ratio and discount, then written to the log ledger.',
              },
            ],
          },
          {
            type: 'callout',
            tone: 'info',
            text: 'Live prices, supported protocols and feature notes are always shown on the pricing and model detail pages. This guide explains how to use the deployment and how administrators configure it.',
          },
        ],
      },
      {
        id: 'next-steps',
        title: 'Where to go next',
        blocks: [
          {
            type: 'cards',
            items: [
              {
                title: 'Quickstart',
                text: 'Create an API key and send your first request.',
                href: '/docs/userguide/quickstart',
              },
              {
                title: 'Models & pricing',
                text: 'Check available models, protocols and live rates.',
                href: '/docs/userguide/models-pricing',
              },
              {
                title: 'Open the console',
                text: 'Create keys, inspect logs and manage channels.',
                href: '/console',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/quickstart',
    group: 'guide',
    title: 'Quickstart',
    description: 'Create an API key, copy the gateway base URL and make your first model call.',
    sections: [
      {
        id: 'overview',
        title: 'Before you start',
        blocks: [
          {
            type: 'paragraph',
            text: 'You need an account on this deployment and access to the console. The gateway exposes an OpenAI-compatible base URL at `{{origin}}/v1`; all examples use `$API_KEY` as the environment variable holding your API key.',
          },
        ],
      },
      {
        id: 'steps',
        title: 'Five steps to the first call',
        blocks: [
          {
            type: 'steps',
            items: [
              {
                title: 'Open API keys',
                text: 'In the console, go to API keys. Create a key and choose an available group if your account has more than one.',
              },
              {
                title: 'Copy the key once',
                text: 'The full key is shown once after creation. Store it in a secret manager or an environment variable such as API_KEY.',
              },
              {
                title: 'Use the base URL',
                text: 'Set the SDK base URL to {{origin}}/v1. The hostname is defined by the deployment SEO configuration, not hardcoded in examples.',
              },
              {
                title: 'Send a chat request',
                text: 'Call /v1/chat/completions with the model name from the catalog; the first available model on this deployment is {{model}}.',
              },
              {
                title: 'Inspect usage',
                text: 'Open usage logs and pricing in the console to verify tokens, latency and the effective charge.',
              },
            ],
          },
        ],
      },
      {
        id: 'first-request',
        title: 'First request',
        blocks: [
          { type: 'code', label: 'curl', code: CODE_CHAT },
          { type: 'code', label: 'node', code: CODE_NODE },
          {
            type: 'callout',
            tone: 'info',
            text: 'Replace `{{model}}` with a model available to your key and group. Model IDs, providers, protocols and live prices are listed on the Models and Pricing pages.',
          },
        ],
      },
      {
        id: 'verify',
        title: 'Verify available models',
        blocks: [
          { type: 'code', label: 'curl', code: CODE_MODELS },
          {
            type: 'paragraph',
            text: 'If the key has model limits, only permitted models are returned. A 401 usually means a missing or invalid key; a 403 usually means the token group or model permissions do not allow the request.',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/authentication',
    group: 'guide',
    title: 'Authentication & API keys',
    description: 'Create, scope and protect API credentials, and learn how groups affect requests.',
    sections: [
      {
        id: 'api-key',
        title: 'API key authentication',
        blocks: [
          {
            type: 'paragraph',
            text: 'API keys are created in the console and sent with each model request. Most OpenAI-compatible endpoints use `Authorization: Bearer $API_KEY`. Anthropic Messages uses `x-api-key`; Gemini accepts `key` in the query string or `x-goog-api-key`.',
          },
          { type: 'code', label: 'headers', code: HEADERS },
        ],
      },
      {
        id: 'token-settings',
        title: 'Token settings',
        blocks: [
          {
            type: 'list',
            items: [
              '**Group**: leave empty to inherit the account group, choose one of your usable groups, or use `auto` when automatic group selection is available.',
              '**Quota**: a finite quota ceiling or unlimited. Remaining quota is consumed as requests are metered.',
              '**Expiry**: never expire or a specific date; expired keys stop working immediately.',
              '**Model limits**: optionally restrict a key to a selected model list.',
              '**IP limits**: optionally restrict a key to one or more IP addresses or CIDR ranges.',
              '**Auto groups**: for `auto` keys, choose an ordered list of groups within the configured per-token limit.',
            ],
          },
        ],
      },
      {
        id: 'protocol-auth',
        title: 'Protocol-specific headers',
        blocks: [
          {
            type: 'table',
            headers: ['Protocol', 'Authentication'],
            rows: [
              ['OpenAI Chat / Responses / Embeddings / Images / Video', 'Authorization: Bearer $API_KEY'],
              ['Anthropic Messages', 'x-api-key: $API_KEY and anthropic-version: 2023-06-01'],
              ['Gemini generateContent', '?key=$API_KEY or x-goog-api-key: $API_KEY'],
            ],
          },
        ],
      },
      {
        id: 'security',
        title: 'Security practices',
        blocks: [
          {
            type: 'callout',
            tone: 'warning',
            text: 'Treat an API key like a password. Never commit it to source control or expose it in client-side code. Revoke any leaked key immediately from the console.',
          },
          {
            type: 'paragraph',
            text: 'Console login uses short-lived access tokens plus an HttpOnly refresh cookie. You can review active sessions and enable two-factor authentication or Passkeys under Console → Security.',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/chat-protocols',
    group: 'guide',
    title: 'Chat & protocol compatibility',
    description: 'Call chat models with OpenAI-compatible, Responses, Anthropic or Gemini formats.',
    sections: [
      {
        id: 'chat',
        title: 'Chat completions',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/chat/completions` is the primary OpenAI-compatible chat endpoint. Send a `model` and `messages`; set `stream: true` for server-sent events.',
          },
          { type: 'code', label: 'curl', code: CODE_CHAT_STREAM },
        ],
      },
      {
        id: 'protocols',
        title: 'Supported protocol surfaces',
        blocks: [
          {
            type: 'paragraph',
            text: 'The gateway can expose several protocol surfaces. The exact protocols available for a model depend on the adaptors and upstream channels connected to it; open the model detail page to see its protocol tabs and generated examples.',
          },
          {
            type: 'table',
            headers: ['Protocol', 'Endpoint'],
            rows: CODE_PROTOCOLS_TABLE,
          },
        ],
      },
      {
        id: 'sdk',
        title: 'Using SDKs',
        blocks: [
          {
            type: 'paragraph',
            text: 'Any OpenAI-compatible SDK works by changing only the base URL and API key. This Node.js example uses `{{origin}}/v1` and `process.env.API_KEY`.',
          },
          { type: 'code', label: 'node', code: CODE_NODE },
        ],
      },
      {
        id: 'streaming',
        title: 'Streaming and SSE',
        blocks: [
          {
            type: 'paragraph',
            text: 'Streaming responses follow the OpenAI SSE convention: each event carries a `data:` line ending with `data: [DONE]`. The gateway streams protocol translation when the upstream format differs from the client format.',
          },
          { type: 'code', label: 'sse', code: CODE_SSE },
          {
            type: 'callout',
            tone: 'info',
            text: 'For long-running model output, set the client read timeout above the model’s expected response time and avoid buffering proxies in front of the gateway.',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/models-pricing',
    group: 'guide',
    title: 'Models & pricing',
    description: 'Discover models, inspect protocols and understand how effective prices are calculated.',
    sections: [
      {
        id: 'list',
        title: 'List models',
        blocks: [
          {
            type: 'paragraph',
            text: '`GET {{origin}}/v1/models` returns the models the current API key can use. The public catalog and model detail pages show all enabled models exposed by active channels and groups.',
          },
          { type: 'code', label: 'curl', code: CODE_MODELS },
        ],
      },
      {
        id: 'catalog',
        title: 'Model catalog',
        blocks: [
          {
            type: 'paragraph',
            text: 'Open `/models` to search by model name, provider, group, series or capability. Each model detail page shows live pricing, documentation, protocol tabs and automatically generated examples.',
          },
          {
            type: 'cards',
            items: [
              {
                title: 'Models catalog',
                text: 'Browse and filter every model available through the gateway.',
                href: '/models',
              },
              {
                title: 'Pricing',
                text: 'Compare live input, output and cache rates.',
                href: '/pricing',
              },
            ],
          },
        ],
      },
      {
        id: 'pricing',
        title: 'How billing works',
        blocks: [
          {
            type: 'paragraph',
            text: 'The effective charge is the model base price multiplied by the group ratio and any customer discount. Model pricing is configured per model in Console → Model pricing and can use one of three modes:',
          },
          {
            type: 'table',
            headers: ['Mode', 'Use case', 'Formula'],
            rows: [
              ['Per token', 'Chat, reasoning, embedding, generation', 'tokens × model ratio × group ratio'],
              ['Per request', 'Fixed-price APIs and tasks', 'fixed USD × group ratio'],
              ['Tiered expression', 'Tiered context, cache, multimodal, task usage', 'expression result × group ratio'],
            ],
          },
          {
            type: 'callout',
            tone: 'info',
            text: 'With the default QuotaPerUnit of 500,000, a model ratio of 1 equals about $2 per 1M input tokens. The model pricing editor displays an estimated USD price from the configured quota unit.',
          },
        ],
      },
      {
        id: 'availability',
        title: 'Availability',
        blocks: [
          {
            type: 'list',
            items: [
              'A model is usable when at least one enabled channel serves it in the request group.',
              'A group must exist in GroupRatio and be available to the user or token.',
              'Disabled metadata or a channel without the matching model causes the model to disappear from `/api/pricing` and `/v1/models`.',
              'If a model has no price configured, the gateway rejects the call unless self-use fallback allows an unset ratio.',
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/multimodal-tasks',
    group: 'guide',
    title: 'Multimodal & async tasks',
    description: 'Use embeddings, rerank, image, audio, video and task plugin endpoints.',
    sections: [
      {
        id: 'embeddings',
        title: 'Embeddings and rerank',
        blocks: [
          { type: 'paragraph', text: 'Embedding and rerank models share the same bearer authentication and billing pipeline as chat models.' },
          { type: 'code', label: 'embeddings', code: CODE_EMBEDDINGS },
          { type: 'code', label: 'rerank', code: CODE_RERANK },
        ],
      },
      {
        id: 'images',
        title: 'Image generation',
        blocks: [
          {
            type: 'paragraph',
            text: 'Image models served through the OpenAI Images protocol accept `POST {{origin}}/v1/images/generations`. Supported models may also expose `/v1/images/edits` or task-plugin image routes.',
          },
          { type: 'code', label: 'curl', code: CODE_IMAGES },
        ],
      },
      {
        id: 'video',
        title: 'Video generation',
        blocks: [
          {
            type: 'paragraph',
            text: 'Video models can be submitted through the unified OpenAI Video route. Poll the task status and then fetch the generated artifact through the gateway.',
          },
          { type: 'code', label: 'submit', code: CODE_VIDEO },
          { type: 'code', label: 'status & content', code: CODE_VIDEO_QUERY },
        ],
      },
      {
        id: 'native-tasks',
        title: 'Native task routes',
        blocks: [
          {
            type: 'paragraph',
            text: 'Task plugins also expose their provider-native routes, for example the Seedance / Ark video task API. Open the model detail page to see which protocol tabs are actually supported for that model.',
          },
          { type: 'code', label: 'seedance native', code: CODE_SEEDANCE_NATIVE },
          {
            type: 'callout',
            tone: 'info',
            text: 'Generic task plugins can also be called through `/v1/tasks/:pluginKey`, queried by task ID and read with artifact endpoints. Task results are processed asynchronously and settle when the provider finishes.',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/channels-routing',
    group: 'guide',
    title: 'Channels & routing',
    description: 'Connect upstream providers and control how requests select a channel.',
    sections: [
      {
        id: 'channels',
        title: 'Channels',
        blocks: [
          {
            type: 'paragraph',
            text: 'Administrators connect providers under Console → Channels. A channel stores the provider type, base URL, API key or multi-key list, model list, group, priority, weight and optional model mapping.',
          },
          {
            type: 'list',
            items: [
              '**Type**: selects the provider adaptor and supported endpoint types.',
              '**Base URL and key**: upstream credentials. Multi-key channels support polling or random key selection and automatic key disabling on failure.',
              '**Models**: exact model names or names fetched from the provider; mappings translate a public model name to the upstream name.',
              '**Group**: one or more groups separated by commas; the channel only serves matching request groups.',
              '**Priority / weight**: higher priority tiers are tried first; within a tier, weighted selection balances traffic.',
            ],
          },
        ],
      },
      {
        id: 'routing',
        title: 'Routing and failover',
        blocks: [
          {
            type: 'steps',
            items: [
              {
                title: 'Match group and model',
                text: 'The gateway resolves the request group, finds enabled channels serving the model, and evaluates the priority tier.',
              },
              {
                title: 'Select a healthy channel',
                text: 'Health cooldown and exclusion filters skip channels that recently failed or are already tried.',
              },
              {
                title: 'Retry when allowed',
                text: 'The request policy controls retry counts, retry status codes and automatic channel disabling.',
              },
              {
                title: 'Record health and usage',
                text: 'Success, latency, errors and quota are recorded for monitoring and subsequent routing decisions.',
              },
            ],
          },
        ],
      },
      {
        id: 'model-routes',
        title: 'Model-level routes',
        blocks: [
          {
            type: 'paragraph',
            text: 'The Models page exposes a Model routes dialog for each model. It allows binding a public model name to selected channels and upstream names in one place. Supported models can also be prepared on the channel itself with model mapping.',
          },
          {
            type: 'callout',
            tone: 'warning',
            text: 'Before creating a channel, define its group in Settings → Billing → Group ratios and make sure the group is listed in UserUsableGroups for the intended users.',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/groups-billing',
    group: 'guide',
    title: 'Groups & billing',
    description: 'Configure group ratios, pricing modes and understand the final charge.',
    sections: [
      {
        id: 'groups',
        title: 'Groups',
        blocks: [
          {
            type: 'paragraph',
            text: 'A group links channels, users and API tokens. Channels serve selected groups, users belong to a default group, and tokens can inherit or choose an available group. The group controls both routing and billing multipliers.',
          },
          {
            type: 'table',
            headers: ['Setting', 'Purpose'],
            rows: [
              ['GroupRatio', 'Base multiplier for every group'],
              ['UserUsableGroups', 'Groups visible and selectable for users'],
              ['GroupGroupRatio', 'Special override ratio for a user group using a request group'],
              ['TopupGroupRatio', 'Payment multiplier for top-ups, not API calls'],
              ['AutoGroups', 'Ordered fallback groups for auto tokens'],
              ['Special usable groups', 'Per-user-group additions or removals of usable groups'],
            ],
          },
        ],
      },
      {
        id: 'group-config',
        title: 'Configuration example',
        blocks: [
          {
            type: 'paragraph',
            text: 'Group settings live in Console → Settings → Billing → Group ratios. All fields are JSON and are validated on save.',
          },
          { type: 'code', label: 'group settings', code: CODE_GROUP_CONFIG },
        ],
      },
      {
        id: 'pricing-panel',
        title: 'Model pricing',
        blocks: [
          {
            type: 'paragraph',
            text: 'Open Console → Model pricing to configure a model by its public model name. Choose per-token ratios, a fixed per-request USD price, or a tiered expression. Plugin overrides are optional for task plugins that need their own usage formula.',
          },
          {
            type: 'list',
            items: [
              'Empty numeric fields inherit the effective built-in or system default; entering 0 makes that component free.',
              'Tiered expressions use variables such as `p`, `c`, `len`, `cr`, `img`, `ai`, `ao` and `u("key")` for task facts.',
              'Task expressions return the request cost in USD and then multiply by QuotaPerUnit and group ratio.',
              'The editor shows a live USD estimate before saving; the server validates every expression.',
            ],
          },
        ],
      },
      {
        id: 'calculation',
        title: 'Final charge',
        blocks: [
          {
            type: 'paragraph',
            text: 'The final charge is base model cost × effective group ratio × customer discount. Token costs are converted with QuotaPerUnit; group ratio 0 makes the group free. The usage log stores the applied model ratio, group ratio, cache tokens, model price and any special user-group ratio.',
          },
          {
            type: 'callout',
            tone: 'info',
            text: 'Example: modelRatio 1.5, completionRatio 2, cacheRatio 0.1, QuotaPerUnit 500000 and group ratio 0.8. 1000 input tokens (200 cached) and 500 output tokens cost (0.0024 + 0.00006 + 0.003) × 0.8 = $0.004368.',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/rate-limits-errors',
    group: 'guide',
    title: 'Limits, timeouts & errors',
    description: 'Understand request limits, upstream timeouts, concurrency and error handling.',
    sections: [
      {
        id: 'rate-limits',
        title: 'Rate limits',
        blocks: [
          {
            type: 'paragraph',
            text: 'Model request rate limiting is configured under Console → Settings → Security → Rate limiting. It limits requests per user (and per group when group limits are configured) within a time window.',
          },
          {
            type: 'list',
            items: [
              'Enable rate limiting, set the period in minutes, maximum requests per period and maximum successful requests.',
              'Group rate limits JSON maps groups to `[maxRequests, maxSuccess]`.',
              'Global `/api` rate limits are environment-configured (`GLOBAL_API_RATE_LIMIT`, default 360 requests per 180 seconds per IP).',
              'There is no built-in global concurrency cap; use reverse-proxy `limit_conn` if a hard concurrency limit is required.',
            ],
          },
        ],
      },
      {
        id: 'timeouts',
        title: 'Timeouts',
        blocks: [
          {
            type: 'table',
            headers: ['Variable', 'Default', 'Meaning'],
            rows: [
              ['RELAY_TIMEOUT', '0', 'Total upstream client timeout in seconds; 0 means unlimited'],
              ['RELAY_RESPONSE_HEADER_TIMEOUT', '1800', 'Maximum wait for upstream response headers (30 minutes)'],
              ['STREAMING_TIMEOUT', '300', 'Idle timeout for SSE/WebSocket streams with no new data (5 minutes)'],
              ['TASK_TIMEOUT_MINUTES', '4320', 'Async task lifetime before failure and refund (72 hours)'],
              ['TASK_PLUGIN_PROTOCOL_TIMEOUT_SECONDS', '600', 'Protocol bridge observation timeout (10 minutes)'],
              ['MAX_REQUEST_BODY_MB', '128', 'Maximum request body size in MiB'],
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            text: 'Timeouts are environment variables, not console options. Restart the backend after changing them. Keep RELAY_TIMEOUT=0 unless you intentionally want a total limit for both streaming and non-streaming requests.',
          },
        ],
      },
      {
        id: 'errors',
        title: 'Error responses',
        blocks: [
          {
            type: 'paragraph',
            text: 'Gateway-generated errors use the `{"error": {"message", "type", "param", "code"}}` envelope with `type: "api_error"` and a stable `code`. Anthropic Messages uses `{"type": "error", "error": {"type", "message"}}`, and task endpoints use `{"code", "message", "data"}`. Upstream errors are normalized or passed through with their original code when possible and recorded in the usage log.',
          },
          { type: 'code', label: 'gateway error json', code: CODE_ERROR },
          {
            type: 'table',
            headers: ['Status', 'Typical code', 'Meaning', 'Action'],
            rows: [
              ['400', 'invalid_request / model_price_error', 'Invalid parameters, conversion failure or invalid pricing', 'Check model, JSON body, required fields and pricing configuration'],
              ['401', 'token invalid / authentication_error', 'Missing or invalid API key or task authentication', 'Check the Authorization, x-api-key or x-goog-api-key header and token status'],
              ['403', 'access_denied / insufficient_user_quota', 'Key, IP, group, model or quota denied', 'Check token group, usable groups, model limits, IP allowlist and balance'],
              ['402', 'task.failed.insufficient_quota', 'Normalized upstream task quota or credits exhausted', 'Retry later or inspect the upstream channel balance'],
              ['404 / 503', 'model_not_found / task_not_found', 'Model not configured or no enabled channel serves it', 'Check model name, group, channel status and model list'],
              ['408', 'channel:response_time_exceeded', 'Upstream response time exceeded', 'Retry with backoff and inspect upstream latency'],
              ['413', 'read_request_body_failed', 'Request body exceeds MAX_REQUEST_BODY_MB', 'Reduce the request body size or raise the limit'],
              ['429', 'rate limit / task.failed.rate_limited', 'Rate limit reached or upstream busy', 'Retry after the indicated window or use exponential backoff'],
              ['500 / 502 / 503 / 504', 'upstream, channel or timeout errors', 'Upstream error, no healthy channel, timeout or internal failure', 'Inspect channel health, upstream status and logs; retry with backoff'],
            ],
          },
          {
            type: 'cards',
            items: [
              {
                title: 'Complete error reference',
                text: 'Protocol envelopes, all built-in gateway codes, normalized task error catalog and retry rules.',
                href: '/docs/api/errors',
              },
            ],
          },
        ],
      },
      {
        id: 'concurrency',
        title: 'Concurrency & capacity',
        blocks: [
          {
            type: 'paragraph',
            text: 'Concurrency is not a fixed setting: the Go gateway accepts concurrent requests subject to CPU, memory, database connections, request body size and upstream limits. A practical estimate is concurrency ≈ requests per second × average request duration.',
          },
          {
            type: 'callout',
            tone: 'info',
            text: 'On a 4-core / 16 GB server running only the Go gateway with small streaming text requests, start with a target of 300–800 concurrent streams and load-test higher; non-streaming text 100–300; large media uploads depend on body size and should be capped tighter. If Next.js, PostgreSQL and Redis share the same host, lower these targets.',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/faq',
    group: 'guide',
    title: 'FAQ',
    description: 'Common questions about keys, groups, protocols, billing and deployment.',
    sections: [
      {
        id: 'keys',
        title: 'API keys and groups',
        blocks: [
          {
            type: 'subheading',
            text: 'Why can I not select a group when creating a key?',
          },
          {
            type: 'paragraph',
            text: 'In earlier frontend builds the group selector was omitted from the key dialog. The key dialog now lists the groups available to your account; configure groups in Settings → Billing before assigning them.',
          },
          {
            type: 'subheading',
            text: 'What happens when the token group is empty?',
          },
          {
            type: 'paragraph',
            text: 'An empty group inherits the account group. Choosing a group overrides it; choosing auto tries the ordered AutoGroups list.',
          },
        ],
      },
      {
        id: 'billing',
        title: 'Billing',
        blocks: [
          {
            type: 'subheading',
            text: 'How do I make a model free?',
          },
          {
            type: 'paragraph',
            text: 'Set its model ratio or fixed price to 0 in Model pricing, or set the group ratio to 0 for a free group. Leave fields empty when you want to inherit defaults.',
          },
          {
            type: 'subheading',
            text: 'Why is there no price for my model?',
          },
          {
            type: 'paragraph',
            text: 'Add model pricing using the public model name. If self-use fallback is disabled and no price exists, the gateway rejects the request with a model price error.',
          },
        ],
      },
      {
        id: 'protocols',
        title: 'Protocols and models',
        blocks: [
          {
            type: 'subheading',
            text: 'Why does a model detail page show different protocol tabs?',
          },
          {
            type: 'paragraph',
            text: 'Task-plugin models expose the protocols declared by their plugin (for example Seedance native, OpenAI Video and OpenAI Responses); ordinary chat models show the standard multi-protocol tabs.',
          },
          {
            type: 'subheading',
            text: 'Where do generated examples get the gateway URL?',
          },
          {
            type: 'paragraph',
            text: 'From the SEO configuration canonical origin, then NEXT_PUBLIC_SITE_URL, with a local fallback. Set the production domain in Console → SEO & GEO → Global metadata → Canonical origin.',
          },
        ],
      },
      {
        id: 'deployment',
        title: 'Console and deployment',
        blocks: [
          {
            type: 'subheading',
            text: 'How does “Keep me signed in” work?',
          },
          {
            type: 'paragraph',
            text: 'Checked issues a 30-day persistent refresh cookie; unchecked uses a browser-session cookie. Authentication secrets are persisted so backend restarts do not sign users out.',
          },
          {
            type: 'subheading',
            text: 'Can the frontend be deployed as static files?',
          },
          {
            type: 'paragraph',
            text: 'A full static export is not recommended because the gateway uses server-side API proxying, live pricing/docs, dynamic SEO files and admin configuration. Deploy with npm run build and npm run start, or use the provided CI deployment workflow.',
          },
        ],
      },
    ],
  },
  {
    slug: 'api/chat-completions',
    group: 'api',
    title: 'Create a Chat Completion',
    description: 'POST /v1/chat/completions — OpenAI-compatible chat completions and streaming.',
    sections: [
      {
        id: 'endpoint',
        title: 'Endpoint',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/chat/completions`. Authenticate with `Authorization: Bearer $API_KEY` and `Content-Type: application/json`.',
          },
          { type: 'code', label: 'curl', code: CODE_CHAT },
        ],
      },
      {
        id: 'request',
        title: 'Request body',
        blocks: [
          {
            type: 'table',
            headers: ['Field', 'Type', 'Description'],
            rows: [
              ['model', 'string', 'Public model name from `/v1/models` or the model catalog'],
              ['messages', 'array', 'Conversation messages with roles and content'],
              ['stream', 'boolean', 'Return server-sent events when true'],
              ['temperature', 'number', 'Sampling temperature; provider dependent'],
              ['max_tokens / max_completion_tokens', 'integer', 'Maximum output tokens; accepted field depends on provider'],
              ['tools / tool_choice', 'array / object', 'Function calling definitions, passed through when supported'],
              ['response_format', 'object', 'JSON mode or structured output when supported by the model'],
            ],
          },
        ],
      },
      {
        id: 'response',
        title: 'Response & streaming',
        blocks: [
          {
            type: 'paragraph',
            text: 'Non-streaming responses contain `choices` and `usage`, which are used for billing and visible in the console log. Streaming responses return chunks ending with `data: [DONE]`.',
          },
          { type: 'code', label: 'sse', code: CODE_SSE },
        ],
      },
    ],
  },
  {
    slug: 'api/responses',
    group: 'api',
    title: 'Create a Response',
    description: 'POST /v1/responses — OpenAI Responses API for text and task-plugin models.',
    sections: [
      {
        id: 'endpoint',
        title: 'Endpoint',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/responses`. Use it for Responses-compatible chat models and for task-plugin models such as video, image and music plugins that declare the OpenAI Responses protocol.',
          },
          { type: 'code', label: 'text', code: CODE_RESPONSES },
          { type: 'code', label: 'video task', code: CODE_RESPONSES_VIDEO },
        ],
      },
      {
        id: 'request',
        title: 'Request fields',
        blocks: [
          {
            type: 'table',
            headers: ['Field', 'Type', 'Description'],
            rows: [
              ['model', 'string', 'Model name'],
              ['input', 'string / array', 'Prompt or structured input items'],
              ['stream', 'boolean', 'Observe task progress and output as server-sent events'],
              ['background', 'boolean', 'Run a task-plugin request in the background'],
              ['max_output_tokens', 'integer', 'Output token limit for chat models'],
              ['seconds / size / metadata', 'task fields', 'Optional task-plugin request parameters when supported'],
              ['tools', 'array', 'Tool definitions; plugin protocols may filter or reject unsupported tools'],
            ],
          },
        ],
      },
      {
        id: 'retrieve',
        title: 'Retrieve a response',
        blocks: [
          {
            type: 'paragraph',
            text: 'Background task-plugin responses can be retrieved using the response ID returned by creation. Send `"background": true` when creating a task-plugin response to receive a response ID for polling; then poll `GET /v1/responses/:response_id` until `status` is `completed` or `failed`. Retrieval only returns tasks owned by the current user.',
          },
          { type: 'code', label: 'curl', code: CODE_RESPONSES_GET },
          {
            type: 'table',
            headers: ['Field', 'Type', 'Description'],
            rows: [
              ['id', 'string', 'Response ID returned by creation'],
              ['object', 'string', 'Always `response`'],
              ['status', 'string', '`queued`, `in_progress`, `completed`, `failed` (or `incomplete`)'],
              ['background', 'boolean', 'Whether the response was created in background mode'],
              ['created_at', 'integer', 'Unix timestamp when the response was created'],
              ['completed_at', 'integer / null', 'Unix timestamp when the response reached a terminal state'],
              ['model', 'string', 'Model name used for the task'],
              ['output', 'array', 'Empty while pending; contains the final output items when completed'],
              ['error', 'object / null', 'Failure details when `status` is `failed`'],
              ['metadata', 'object', 'Gateway task fields: `task_id`, `task_status`, and `retrieval_path`'],
            ],
          },
          { type: 'code', label: 'status response', code: CODE_RESPONSES_RETRIEVE_RESPONSE },
          {
            type: 'callout',
            tone: 'info',
            text: 'For video and image task models, the final response contains the generated artifact link; task polling continues on the server even if a client disconnects when background mode is used.',
          },
        ],
      },
    ],
  },
  {
    slug: 'api/messages-gemini',
    group: 'api',
    title: 'Anthropic & Gemini APIs',
    description: 'Use /v1/messages and Gemini generateContent through the gateway.',
    sections: [
      {
        id: 'anthropic',
        title: 'Anthropic Messages',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/messages` accepts the Anthropic Messages format. Send `x-api-key` and `anthropic-version: 2023-06-01`; optional `stream: true` returns Anthropic SSE events.',
          },
          { type: 'code', label: 'curl', code: CODE_ANTHROPIC },
        ],
      },
      {
        id: 'gemini',
        title: 'Gemini generateContent',
        blocks: [
          {
            type: 'paragraph',
            text: 'Gemini-compatible requests use the model name in the URL path. The gateway accepts the API key via `key` query parameter or `x-goog-api-key`.',
          },
          { type: 'code', label: 'curl', code: CODE_GEMINI },
        ],
      },
      {
        id: 'notes',
        title: 'Protocol conversion',
        blocks: [
          {
            type: 'paragraph',
            text: 'When a model is served by a channel that supports protocol conversion, the gateway translates request, response and stream formats between OpenAI, Responses, Anthropic and Gemini. The model detail page shows the protocols declared for that model.',
          },
          {
            type: 'list',
            items: [
              'Use the non-stream or stream path supported by the selected protocol.',
              'Token usage is recorded in the gateway usage log even when the upstream protocol differs.',
              'If a model or channel does not declare a protocol, use a supported protocol or configure model routing accordingly.',
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'api/models-embeddings',
    group: 'api',
    title: 'Models, Embeddings & Rerank',
    description: 'List models and call embedding and rerank endpoints.',
    sections: [
      {
        id: 'models',
        title: 'List models',
        blocks: [
          {
            type: 'paragraph',
            text: '`GET {{origin}}/v1/models` returns models available to the key. Anthropic-style model list requests can also use `x-api-key` and `anthropic-version`; Gemini uses `key` or `x-goog-api-key`.',
          },
          { type: 'code', label: 'curl', code: CODE_MODELS },
        ],
      },
      {
        id: 'embeddings',
        title: 'Embeddings',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/embeddings` accepts the OpenAI embeddings body and returns embedding vectors with usage.',
          },
          { type: 'code', label: 'curl', code: CODE_EMBEDDINGS },
        ],
      },
      {
        id: 'rerank',
        title: 'Rerank',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/rerank` is supported by rerank-capable models and providers.',
          },
          { type: 'code', label: 'curl', code: CODE_RERANK },
        ],
      },
    ],
  },
  {
    slug: 'api/images-video',
    group: 'api',
    title: 'Images, Video & Tasks',
    description: 'Generate images, submit video tasks and poll asynchronous task results.',
    sections: [
      {
        id: 'images',
        title: 'Image generation',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/images/generations` accepts the OpenAI Images API body for models served by an image-capable channel or plugin. Synchronous image models return the generated image data or URLs; task-plugin image models return through the same endpoint when they declare the OpenAI Image protocol.',
          },
          { type: 'code', label: 'curl', code: CODE_IMAGES },
        ],
      },
      {
        id: 'video',
        title: 'Video generation',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/videos` submits a video generation task. Poll `GET /v1/videos/:task_id` for status and fetch the file with `GET /v1/videos/:task_id/content` after `status` becomes `completed`.',
          },
          { type: 'code', label: 'submit', code: CODE_VIDEO },
          { type: 'code', label: 'status & content', code: CODE_VIDEO_QUERY },
          {
            type: 'table',
            headers: ['Field', 'Type', 'Description'],
            rows: [
              ['id', 'string', 'Video task ID returned by submission'],
              ['object', 'string', 'Always `video`'],
              ['model', 'string', 'Model name used for the task'],
              ['status', 'string', '`queued`, `in_progress`, `completed` or `failed`'],
              ['progress', 'integer', 'Progress percentage from 0 to 100'],
              ['created_at', 'integer', 'Unix timestamp when the task was created'],
              ['completed_at', 'integer', 'Unix timestamp when the task reached a terminal state (when available)'],
              ['error', 'object', 'Failure details `{ "code", "message" }`, present when `status` is `failed`'],
            ],
          },
          { type: 'code', label: 'status response', code: CODE_VIDEO_STATUS_RESPONSE },
          {
            type: 'paragraph',
            text: '`GET /v1/videos/:task_id/content` returns the generated video once the task is completed. Provider-specific status responses may contain additional fields.',
          },
        ],
      },
      {
        id: 'tasks',
        title: 'Task plugin API',
        blocks: [
          {
            type: 'table',
            headers: ['Method', 'Path', 'Purpose'],
            rows: [
              ['POST', '/v1/tasks/:pluginKey', 'Submit a task to the named task plugin'],
              ['GET', '/v1/tasks/:taskId', 'Read task status and result'],
              ['GET', '/v1/tasks/:taskId/artifacts', 'List task artifacts'],
              ['GET / HEAD', '/v1/tasks/:taskId/artifacts/:artifactKey/content', 'Read an artifact through the gateway'],
            ],
          },
          {
            type: 'paragraph',
            text: 'Plugins may also declare native routes. For Seedance, the Ark native route submits to `/api/v3/contents/generations/tasks` and queries `/api/v3/contents/generations/tasks/:task_id`. The model detail tabs show which routes are available for a specific model.',
          },
          { type: 'code', label: 'seedance native', code: CODE_SEEDANCE_NATIVE },
          {
            type: 'callout',
            tone: 'info',
            text: 'Video and task generation is asynchronous. A submission returns a task ID; billing reserves quota at submit time and settles from the provider’s usage when the task finishes. If the task fails or times out, unused reservation is refunded.',
          },
        ],
      },
    ],
  },
]

const zh: DocPage[] = [
  {
    slug: 'userguide/introduction',
    group: 'guide',
    title: '平台介绍',
    description: '了解当前部署如何把多个上游 AI 提供商统一为一个可治理的兼容 OpenAI API 入口。',
    sections: [
      {
        id: 'overview',
        title: '概览',
        blocks: [
          {
            type: 'paragraph',
            text: '{{brand}} 是一个自托管 AI 网关，为对话、推理、向量、图片、音频、视频和异步任务模型提供统一的 API 入口。客户端继续使用兼容 OpenAI 的 SDK，网关负责鉴权、协议转换、渠道选择、重试、用量计量和日志记录。',
          },
          {
            type: 'cards',
            items: [
              {
                title: '一个 API 入口',
                text: '通过一个地址和一个 API Key 调用 OpenAI、Anthropic、Gemini 以及任务类模型。',
              },
              {
                title: '路由与故障转移',
                text: '渠道按分组、优先级和权重组织；请求失败时可重试到健康渠道。',
              },
              {
                title: '计费与分组',
                text: '支持按 Token、按次固定价格和表达式计价，并叠加分组倍率与客户折扣。',
              },
              {
                title: '控制与可观测性',
                text: '在控制台管理密钥、分组、渠道、模型定价、日志、告警和健康状态。',
              },
            ],
          },
        ],
      },
      {
        id: 'capabilities',
        title: '核心能力',
        blocks: [
          {
            type: 'list',
            items: [
              '**对话接口**：OpenAI Chat Completions、OpenAI Responses、Anthropic Messages 与 Gemini generateContent。',
              '**多模态接口**：向量、重排、图片生成、语音/转写、视频生成和任务查询。',
              '**任务插件**：支持视频、图片、音乐等供应商工作流，提供原生路由、任务状态和产物链接。',
              '**模型目录**：可搜索的模型页面，带实时价格、协议选项卡和本地化说明文档。',
              '**运营能力**：分组、额度、限流、安全会话、审计日志、渠道健康与故障转移策略。',
            ],
          },
        ],
      },
      {
        id: 'request-flow',
        title: '请求处理流程',
        blocks: [
          {
            type: 'steps',
            items: [
              {
                title: '鉴权',
                text: '网关校验 API Key，并解析令牌分组、额度、有效期和模型权限。',
              },
              {
                title: '选择渠道',
                text: '根据请求分组和模型匹配已启用渠道，按优先级和权重进行选择。',
              },
              {
                title: '转发或转换',
                text: '当上游协议与客户端协议不同时，由适配器转换请求和流式事件格式。',
              },
              {
                title: '计量与结算',
                text: '按当前生效的模型配置、分组倍率和折扣计算费用，并写入使用日志账本。',
              },
            ],
          },
          {
            type: 'callout',
            tone: 'info',
            text: '实时价格、支持协议和功能说明始终以价格页和模型详情页为准。本文档说明当前部署的使用方式和管理员配置方式。',
          },
        ],
      },
      {
        id: 'next-steps',
        title: '下一步',
        blocks: [
          {
            type: 'cards',
            items: [
              {
                title: '快速开始',
                text: '创建 API Key 并发送第一个请求。',
                href: '/docs/userguide/quickstart',
              },
              {
                title: '模型与定价',
                text: '查看可用模型、协议和实时价格。',
                href: '/docs/userguide/models-pricing',
              },
              {
                title: '打开控制台',
                text: '创建密钥、查看日志并管理渠道。',
                href: '/console',
              },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/quickstart',
    group: 'guide',
    title: '快速开始',
    description: '创建 API Key，复制网关地址并完成第一次模型调用。',
    sections: [
      {
        id: 'overview',
        title: '开始之前',
        blocks: [
          {
            type: 'paragraph',
            text: '你需要当前部署的账号并能够访问控制台。网关提供兼容 OpenAI 的基础地址 `{{origin}}/v1`；所有示例都使用 `$API_KEY` 表示保存 API Key 的环境变量。',
          },
        ],
      },
      {
        id: 'steps',
        title: '五步完成首次调用',
        blocks: [
          {
            type: 'steps',
            items: [
              {
                title: '打开 API 密钥',
                text: '在控制台进入 API 密钥页面，创建一把密钥；如果账号有多个可用分组，可选择需要的分组。',
              },
              {
                title: '当场复制密钥',
                text: '完整密钥只在创建后显示一次，请保存到密钥管理器或环境变量，例如 API_KEY。',
              },
              {
                title: '使用网关地址',
                text: '把 SDK 的 base URL 设置为 {{origin}}/v1。域名来自部署的 SEO 配置，不在示例中写死。',
              },
              {
                title: '发送对话请求',
                text: '使用模型目录中的模型名调用 /v1/chat/completions；当前部署可用的示例模型是 {{model}}。',
              },
              {
                title: '查看用量',
                text: '打开控制台的使用日志和价格页，确认 Token、延迟和实际扣费。',
              },
            ],
          },
        ],
      },
      {
        id: 'first-request',
        title: '第一个请求',
        blocks: [
          { type: 'code', label: 'curl', code: CODE_CHAT },
          { type: 'code', label: 'node', code: CODE_NODE },
          {
            type: 'callout',
            tone: 'info',
            text: '请把 `{{model}}` 替换为当前密钥和分组可用的模型。模型 ID、供应商、协议和实时价格可在模型页和价格页查看。',
          },
        ],
      },
      {
        id: 'verify',
        title: '验证可用模型',
        blocks: [
          { type: 'code', label: 'curl', code: CODE_MODELS },
          {
            type: 'paragraph',
            text: '如果密钥配置了模型限制，只会返回允许的模型。401 通常表示密钥缺失或无效；403 通常表示令牌分组或模型权限不允许请求。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/authentication',
    group: 'guide',
    title: '认证与 API 密钥',
    description: '创建、限定和保护 API 凭据，并了解分组如何影响请求。',
    sections: [
      {
        id: 'api-key',
        title: 'API Key 认证',
        blocks: [
          {
            type: 'paragraph',
            text: '在控制台创建 API Key 后，在每次模型请求中携带。大多数兼容 OpenAI 的接口使用 `Authorization: Bearer $API_KEY`；Anthropic Messages 使用 `x-api-key`；Gemini 支持查询参数 `key` 或请求头 `x-goog-api-key`。',
          },
          { type: 'code', label: 'headers', code: HEADERS },
        ],
      },
      {
        id: 'token-settings',
        title: '令牌设置',
        blocks: [
          {
            type: 'list',
            items: [
              '**分组**：留空继承账号分组；也可以选择账号可用的分组，或使用 `auto` 按顺序自动选择分组。',
              '**额度**：可设置有限额度或不限额；请求调用时会按计费规则扣减额度。',
              '**过期时间**：永不过期或指定日期；过期后密钥立即失效。',
              '**模型限制**：可选，限制该密钥只能调用指定模型列表。',
              '**IP 限制**：可选，限制该密钥只能从指定 IP 或 CIDR 访问。',
              '**自动分组**：分组为 `auto` 的密钥可按顺序选择多个分组，数量受每个令牌最大自动分组数限制。',
            ],
          },
        ],
      },
      {
        id: 'protocol-auth',
        title: '不同协议的认证请求头',
        blocks: [
          {
            type: 'table',
            headers: ['协议', '认证方式'],
            rows: [
              ['OpenAI Chat / Responses / Embeddings / Images / Video', 'Authorization: Bearer $API_KEY'],
              ['Anthropic Messages', 'x-api-key: $API_KEY 以及 anthropic-version: 2023-06-01'],
              ['Gemini generateContent', '查询参数 ?key=$API_KEY 或请求头 x-goog-api-key: $API_KEY'],
            ],
          },
        ],
      },
      {
        id: 'security',
        title: '安全建议',
        blocks: [
          {
            type: 'callout',
            tone: 'warning',
            text: 'API Key 等同于密码，不要提交到代码仓库或暴露在前端代码中。如果密钥泄露，请立即在控制台吊销。',
          },
          {
            type: 'paragraph',
            text: '控制台登录使用短期 Access Token 与 HttpOnly Refresh Cookie。你可以在「控制台 → 安全」查看活跃会话，并开启双因素认证或 Passkey。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/chat-protocols',
    group: 'guide',
    title: '对话与协议兼容',
    description: '使用 OpenAI 兼容格式、Responses、Anthropic 或 Gemini 格式调用对话模型。',
    sections: [
      {
        id: 'chat',
        title: '对话补全',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/chat/completions` 是主要的兼容 OpenAI 对话接口。请求体包含 `model` 和 `messages`；设置 `stream: true` 可返回服务器推送事件。',
          },
          { type: 'code', label: 'curl', code: CODE_CHAT_STREAM },
        ],
      },
      {
        id: 'protocols',
        title: '支持的协议入口',
        blocks: [
          {
            type: 'paragraph',
            text: '网关可以暴露多种协议入口。某个模型实际可用的协议取决于其连接的适配器和上游渠道；打开模型详情页可以查看该模型的协议选项卡和自动生成的调用示例。',
          },
          {
            type: 'table',
            headers: ['协议', '接口地址'],
            rows: CODE_PROTOCOLS_TABLE,
          },
        ],
      },
      {
        id: 'sdk',
        title: '使用 SDK',
        blocks: [
          {
            type: 'paragraph',
            text: '任何兼容 OpenAI 的 SDK 只需修改 base URL 和 API Key 即可使用。以下 Node.js 示例使用 `{{origin}}/v1` 和 `process.env.API_KEY`。',
          },
          { type: 'code', label: 'node', code: CODE_NODE },
        ],
      },
      {
        id: 'streaming',
        title: '流式输出与 SSE',
        blocks: [
          {
            type: 'paragraph',
            text: '流式响应遵循 OpenAI 的 SSE 约定：每条事件包含 `data:` 行，并以 `data: [DONE]` 结束。当上游格式与客户端格式不同时，网关会在流式过程中完成协议转换。',
          },
          { type: 'code', label: 'sse', code: CODE_SSE },
          {
            type: 'callout',
            tone: 'info',
            text: '对于耗时较长的模型输出，请把客户端读取超时设置得高于模型预期响应时间，并避免在网关前使用会缓冲响应的代理。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/models-pricing',
    group: 'guide',
    title: '模型与定价',
    description: '发现模型、查看协议并了解实际价格如何计算。',
    sections: [
      {
        id: 'list',
        title: '获取模型列表',
        blocks: [
          {
            type: 'paragraph',
            text: '`GET {{origin}}/v1/models` 返回当前 API Key 可以使用的模型。公开模型目录和模型详情页展示当前启用渠道和分组暴露的全部模型。',
          },
          { type: 'code', label: 'curl', code: CODE_MODELS },
        ],
      },
      {
        id: 'catalog',
        title: '模型目录',
        blocks: [
          {
            type: 'paragraph',
            text: '打开 `/models` 可按模型名、供应商、分组、系列或能力搜索筛选。每个模型详情页展示实时价格、说明文档、协议选项卡和自动生成的调用示例。',
          },
          {
            type: 'cards',
            items: [
              {
                title: '模型目录',
                text: '浏览并筛选网关当前可用的模型。',
                href: '/models',
              },
              {
                title: '价格页',
                text: '对比实时输入、输出和缓存价格。',
                href: '/pricing',
              },
            ],
          },
        ],
      },
      {
        id: 'pricing',
        title: '计费规则',
        blocks: [
          {
            type: 'paragraph',
            text: '实际费用 = 模型基础价格 × 分组倍率 × 客户折扣。模型定价在「控制台 → 模型定价」中按模型配置，支持三种模式：',
          },
          {
            type: 'table',
            headers: ['模式', '适用场景', '计算方式'],
            rows: [
              ['按 Token', '对话、推理、向量、生成', 'Token 数 × 模型倍率 × 分组倍率'],
              ['按次固定价格', '固定价格接口和任务', '固定 USD 价格 × 分组倍率'],
              ['阶梯 / 用量表达式', '上下文分档、缓存、多模态、任务用量', '表达式结果 × 分组倍率'],
            ],
          },
          {
            type: 'callout',
            tone: 'info',
            text: '默认额度单位为 QuotaPerUnit = 500,000 时，输入倍率 1 约等于 $2 / 1M tokens。模型定价编辑器会根据当前额度单位显示估算美元价格。',
          },
        ],
      },
      {
        id: 'availability',
        title: '可用性',
        blocks: [
          {
            type: 'list',
            items: [
              '只有当至少一个已启用渠道在请求分组中服务该模型时，模型才可用。',
              '分组必须在 GroupRatio 中存在，并且对用户或令牌可用。',
              '模型元数据被禁用或渠道不再包含该模型时，该模型会从 `/api/pricing` 和 `/v1/models` 消失。',
              '模型未配置价格时，除非自用模式允许未配置倍率，否则网关会拒绝调用。',
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/multimodal-tasks',
    group: 'guide',
    title: '多模态与异步任务',
    description: '使用向量、重排、图片、音频、视频和任务插件接口。',
    sections: [
      {
        id: 'embeddings',
        title: '向量与重排',
        blocks: [
          { type: 'paragraph', text: '向量和重排模型与对话模型共享 Bearer 认证和计费流程。' },
          { type: 'code', label: 'embeddings', code: CODE_EMBEDDINGS },
          { type: 'code', label: 'rerank', code: CODE_RERANK },
        ],
      },
      {
        id: 'images',
        title: '图片生成',
        blocks: [
          {
            type: 'paragraph',
            text: '通过 OpenAI Images 协议服务的图片模型可调用 `POST {{origin}}/v1/images/generations`。支持的模型还可能提供 `/v1/images/edits` 或任务插件图片路由。',
          },
          { type: 'code', label: 'curl', code: CODE_IMAGES },
        ],
      },
      {
        id: 'video',
        title: '视频生成',
        blocks: [
          {
            type: 'paragraph',
            text: '视频模型可通过统一的 OpenAI Video 路由提交任务，然后轮询状态并通过网关获取生成的视频文件。',
          },
          { type: 'code', label: '提交任务', code: CODE_VIDEO },
          { type: 'code', label: '查询状态与内容', code: CODE_VIDEO_QUERY },
        ],
      },
      {
        id: 'native-tasks',
        title: '原生任务路由',
        blocks: [
          {
            type: 'paragraph',
            text: '任务插件还会暴露供应商原生路由，例如 Seedance / 火山方舟的视频任务接口。打开模型详情页可以查看该模型实际支持的协议选项卡。',
          },
          { type: 'code', label: 'seedance 原生协议', code: CODE_SEEDANCE_NATIVE },
          {
            type: 'callout',
            tone: 'info',
            text: '通用任务插件也可以通过 `/v1/tasks/:pluginKey` 提交，通过任务 ID 查询状态，并使用产物接口读取结果。任务异步执行，在供应商完成后结算。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/channels-routing',
    group: 'guide',
    title: '渠道与路由',
    description: '接入上游提供商并控制请求如何选择渠道。',
    sections: [
      {
        id: 'channels',
        title: '渠道',
        blocks: [
          {
            type: 'paragraph',
            text: '管理员在「控制台 → 渠道」中接入上游服务。渠道保存供应商类型、Base URL、API Key 或多 Key 列表、模型列表、分组、优先级、权重和可选的模型映射。',
          },
          {
            type: 'list',
            items: [
              '**类型**：决定使用的上游适配器及其支持的接口类型。',
              '**Base URL 与 Key**：上游凭据。多 Key 渠道支持轮询或随机选择，并在 Key 失败时自动禁用单个 Key。',
              '**模型**：精确模型名或从上游获取的模型名；模型映射把对外名称转换为上游真实名称。',
              '**分组**：可填写一个或多个分组，用逗号分隔；渠道只服务匹配的请求分组。',
              '**优先级 / 权重**：高优先级档位优先尝试；同档位内按权重分配流量。',
            ],
          },
        ],
      },
      {
        id: 'routing',
        title: '路由与故障转移',
        blocks: [
          {
            type: 'steps',
            items: [
              {
                title: '匹配分组与模型',
                text: '网关解析请求分组，查找服务该模型的已启用渠道，并计算优先级档位。',
              },
              {
                title: '选择健康渠道',
                text: '健康冷却和排除过滤会跳过近期失败过或本次请求已经尝试过的渠道。',
              },
              {
                title: '允许时重试',
                text: '请求策略控制重试次数、重试状态码和自动禁用渠道的行为。',
              },
              {
                title: '记录健康与用量',
                text: '成功、延迟、错误和额度都会记录下来，用于监控和后续路由决策。',
              },
            ],
          },
        ],
      },
      {
        id: 'model-routes',
        title: '模型级路由',
        blocks: [
          {
            type: 'paragraph',
            text: '模型管理页面为每个模型提供「模型路由」对话框，可以集中绑定对外模型名到选定渠道和上游模型名。也可以通过渠道自身的模型映射完成绑定。',
          },
          {
            type: 'callout',
            tone: 'warning',
            text: '创建渠道前，请先在「设置 → 计费 → 分组倍率」中定义分组，并确认目标用户可用分组中包含该分组。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/groups-billing',
    group: 'guide',
    title: '分组与计费',
    description: '配置分组倍率、定价模式并理解最终扣费。',
    sections: [
      {
        id: 'groups',
        title: '分组',
        blocks: [
          {
            type: 'paragraph',
            text: '分组把渠道、用户和 API 令牌关联起来：渠道按分组提供服务，用户属于默认分组，令牌可以继承或选择可用分组。分组同时影响路由和计费倍率。',
          },
          {
            type: 'table',
            headers: ['配置项', '作用'],
            rows: [
              ['GroupRatio', '每个分组的基础消费倍率'],
              ['UserUsableGroups', '用户可见、可选择的可用分组'],
              ['GroupGroupRatio', '指定用户分组使用某请求分组时的特殊倍率'],
              ['TopupGroupRatio', '充值时的支付倍率，不影响模型调用'],
              ['AutoGroups', 'auto 令牌的自动分组顺序'],
              ['Special usable groups', '针对用户分组增加或移除可用分组'],
            ],
          },
        ],
      },
      {
        id: 'group-config',
        title: '配置示例',
        blocks: [
          {
            type: 'paragraph',
            text: '分组配置位于「控制台 → 设置 → 计费 → 分组倍率」，字段均为 JSON，保存时由服务端校验。',
          },
          { type: 'code', label: '分组配置', code: CODE_GROUP_CONFIG },
        ],
      },
      {
        id: 'pricing-panel',
        title: '模型定价',
        blocks: [
          {
            type: 'paragraph',
            text: '在「控制台 → 模型定价」中按对外模型名配置价格，可选择按 Token 倍率、按次固定美元价格或阶梯/用量表达式。任务插件可通过插件独立计费覆盖模型表达式。',
          },
          {
            type: 'list',
            items: [
              '数值字段留空表示继承内置或系统默认值；填写 0 表示该项免费。',
              '阶梯表达式使用 `p`、`c`、`len`、`cr`、`img`、`ai`、`ao` 等变量，任务插件使用 `u("key")`。',
              '任务表达式返回该次请求的美元费用，最终再乘 QuotaPerUnit 和分组倍率。',
              '编辑器会在保存前显示美元估算价格；服务端会校验每条表达式。',
            ],
          },
        ],
      },
      {
        id: 'calculation',
        title: '最终费用',
        blocks: [
          {
            type: 'paragraph',
            text: '最终费用 = 模型基础价格 × 实际分组倍率 × 客户折扣。Token 费用通过 QuotaPerUnit 换算；分组倍率为 0 时该分组免费。使用日志会记录实际生效的模型倍率、分组倍率、缓存 Token、模型价格和特殊用户分组倍率。',
          },
          {
            type: 'callout',
            tone: 'info',
            text: '示例：模型倍率 1.5、输出倍率 2、缓存倍率 0.1、QuotaPerUnit=500000、分组倍率 0.8。输入 1000 Token（其中 200 缓存命中），输出 500 Token，费用为 (0.0024 + 0.00006 + 0.003) × 0.8 = $0.004368。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/rate-limits-errors',
    group: 'guide',
    title: '限流、超时与错误',
    description: '了解请求限制、上游超时、并发能力和错误处理。',
    sections: [
      {
        id: 'rate-limits',
        title: '速率限制',
        blocks: [
          {
            type: 'paragraph',
            text: '模型请求速率限制在「控制台 → 设置 → 安全 → 速率限制」中配置，用于限制单个用户（配置分组限流时按用户和分组）在时间窗口内的请求数量。',
          },
          {
            type: 'list',
            items: [
              '可开启速率限制，设置周期（分钟）、周期内最大请求数和最大成功请求数。',
              '分组速率限制 JSON 将分组映射为 `[总请求上限, 成功请求上限]`。',
              '全局 `/api` 限流通过环境变量配置（GLOBAL_API_RATE_LIMIT，默认每个 IP 每 180 秒 360 次）。',
              '系统没有内置的全局并发上限；如需要严格并发限制，请在反向代理使用 `limit_conn`。',
            ],
          },
        ],
      },
      {
        id: 'timeouts',
        title: '超时时间',
        blocks: [
          {
            type: 'table',
            headers: ['环境变量', '默认值', '含义'],
            rows: [
              ['RELAY_TIMEOUT', '0', '上游请求总超时（秒）；0 表示不限制'],
              ['RELAY_RESPONSE_HEADER_TIMEOUT', '1800', '等待上游响应头的最大时间（30 分钟）'],
              ['STREAMING_TIMEOUT', '300', 'SSE/WebSocket 流式无新数据的空闲超时（5 分钟）'],
              ['TASK_TIMEOUT_MINUTES', '4320', '异步任务超时失败并退款的时间（72 小时）'],
              ['TASK_PLUGIN_PROTOCOL_TIMEOUT_SECONDS', '600', '协议桥接单次观察超时（10 分钟）'],
              ['MAX_REQUEST_BODY_MB', '128', '单个请求体最大大小（MiB）'],
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            text: '超时参数是环境变量而不是控制台选项，修改后需要重启后端。除非明确需要同时限制流式和非流式请求的总时长，否则建议保持 RELAY_TIMEOUT=0。',
          },
        ],
      },
      {
        id: 'errors',
        title: '错误响应',
        blocks: [
          {
            type: 'paragraph',
            text: '网关自身生成的错误使用 `{"error": {"message", "type", "param", "code"}}` 结构，其中 `type` 为 `api_error`，并包含稳定错误码 `code`；Anthropic Messages 使用 `{"type": "error", "error": {"type", "message"}}`，任务接口使用 `{"code", "message", "data"}`。上游错误在可能时会标准化或保留原始错误码透传，并记录到使用日志。',
          },
          { type: 'code', label: '网关错误 JSON', code: CODE_ERROR },
          {
            type: 'table',
            headers: ['状态码', '典型错误码', '含义', '处理建议'],
            rows: [
              ['400', 'invalid_request / model_price_error', '请求参数无效、协议转换失败或模型价格配置无效', '检查模型名、JSON 请求体、必填字段和定价配置'],
              ['401', 'token invalid / authentication_error', 'API Key 缺失、无效或任务鉴权失败', '检查 Authorization、x-api-key 或 x-goog-api-key 请求头以及令牌状态'],
              ['403', 'access_denied / insufficient_user_quota', '密钥、IP、分组、模型或额度不允许', '检查令牌分组、可用分组、模型限制、IP 白名单和余额'],
              ['402', 'task.failed.insufficient_quota', '归一化后的上游任务额度或积分不足', '稍后重试或检查上游渠道余额'],
              ['404 / 503', 'model_not_found / task_not_found', '模型未配置或没有已启用渠道服务该模型', '检查模型名、分组、渠道状态和模型列表'],
              ['408', 'channel:response_time_exceeded', '上游响应时间超过阈值', '退避后重试并检查上游延迟'],
              ['413', 'read_request_body_failed', '请求体超过 MAX_REQUEST_BODY_MB', '减小请求体或提高上限'],
              ['429', 'rate limit / task.failed.rate_limited', '触发限流或上游繁忙', '按提示窗口退避重试或使用指数退避'],
              ['500 / 502 / 503 / 504', '上游、渠道或超时错误', '上游错误、无可用渠道、超时或内部失败', '检查渠道健康、上游状态和日志，并退避重试'],
            ],
          },
          {
            type: 'cards',
            items: [
              {
                title: '完整错误参考',
                text: '查看各协议错误结构、全部网关内置错误码、任务错误归一化目录与重试规则。',
                href: '/docs/api/errors',
              },
            ],
          },
        ],
      },
      {
        id: 'concurrency',
        title: '并发与容量',
        blocks: [
          {
            type: 'paragraph',
            text: '并发不是固定配置项：Go 网关会按服务器 CPU、内存、数据库连接、请求体大小和上游限制承受并发请求。可用公式估算：并发数 ≈ 每秒请求数 × 平均请求耗时。',
          },
          {
            type: 'callout',
            tone: 'info',
            text: '在 4C16G 服务器上，如果只运行 Go 网关且为小请求流式文本调用，可先从 300–800 并发流开始并继续压测；非流式文本建议 100–300；大文件媒体上传需按请求体大小严格限制。如果 Next.js、PostgreSQL 和 Redis 同机部署，应进一步降低目标值。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/faq',
    group: 'guide',
    title: '常见问题',
    description: '关于密钥、分组、协议、计费和部署的常见问题。',
    sections: [
      {
        id: 'keys',
        title: 'API Key 与分组',
        blocks: [
          { type: 'subheading', text: '创建密钥时为什么看不到分组选择？' },
          {
            type: 'paragraph',
            text: '早期前端版本在密钥弹窗中遗漏了分组选择。现在创建和编辑密钥时都会显示当前账号可用分组；需要先在「设置 → 计费」配置分组，之后才能选择。',
          },
          { type: 'subheading', text: '令牌分组留空会怎样？' },
          {
            type: 'paragraph',
            text: '分组留空表示继承账号默认分组；选择具体分组则覆盖账号分组；选择 auto 会按 AutoGroups 的顺序自动尝试。',
          },
        ],
      },
      {
        id: 'billing',
        title: '计费',
        blocks: [
          { type: 'subheading', text: '如何把模型设为免费？' },
          {
            type: 'paragraph',
            text: '在模型定价中把模型倍率或按次价格设为 0，或者把某个分组的 GroupRatio 设为 0。想继承默认值则保持字段留空。',
          },
          { type: 'subheading', text: '为什么模型没有价格？' },
          {
            type: 'paragraph',
            text: '请在模型定价中按对外模型名添加配置。如果关闭自用模式且模型没有价格，网关会返回模型价格未配置错误。',
          },
        ],
      },
      {
        id: 'protocols',
        title: '协议与模型',
        blocks: [
          { type: 'subheading', text: '为什么模型详情页的协议选项卡不同？' },
          {
            type: 'paragraph',
            text: '任务插件模型会显示插件声明的协议（例如 Seedance 原生协议、OpenAI Video 和 OpenAI Responses）；普通对话模型则显示标准的多协议选项卡。',
          },
          { type: 'subheading', text: '生成示例中的网关地址来自哪里？' },
          {
            type: 'paragraph',
            text: '来自 SEO 配置的 canonicalOrigin，其次是 NEXT_PUBLIC_SITE_URL，最后是本地默认值。生产域名请在「控制台 → SEO & GEO → 全局元数据 → Canonical origin」配置。',
          },
        ],
      },
      {
        id: 'deployment',
        title: '控制台与部署',
        blocks: [
          { type: 'subheading', text: '“保持登录”如何生效？' },
          {
            type: 'paragraph',
            text: '勾选时会签发 30 天持久化刷新 Cookie；不勾选时使用浏览器会话 Cookie。鉴权密钥已持久化，后端重启不会导致用户退出登录。',
          },
          { type: 'subheading', text: '前端可以部署为静态页面吗？' },
          {
            type: 'paragraph',
            text: '不建议全站静态导出，因为系统依赖服务端 API 代理、实时计价和文档、动态 SEO 文件以及后台配置。请使用 npm run build 与 npm run start 部署，或使用仓库提供的 CI 部署工作流。',
          },
        ],
      },
    ],
  },
  {
    slug: 'api/chat-completions',
    group: 'api',
    title: '创建对话补全',
    description: 'POST /v1/chat/completions —— 兼容 OpenAI 的对话补全与流式输出。',
    sections: [
      {
        id: 'endpoint',
        title: '接口地址',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/chat/completions`。使用 `Authorization: Bearer $API_KEY` 和 `Content-Type: application/json` 认证。',
          },
          { type: 'code', label: 'curl', code: CODE_CHAT },
        ],
      },
      {
        id: 'request',
        title: '请求参数',
        blocks: [
          {
            type: 'table',
            headers: ['字段', '类型', '说明'],
            rows: [
              ['model', 'string', '来自 `/v1/models` 或模型目录的对外模型名'],
              ['messages', 'array', '包含 role 和 content 的对话消息'],
              ['stream', 'boolean', '为 true 时返回服务器推送事件'],
              ['temperature', 'number', '采样温度，取决于上游支持情况'],
              ['max_tokens / max_completion_tokens', 'integer', '最大输出 Token，具体字段取决于模型提供商'],
              ['tools / tool_choice', 'array / object', '函数调用定义，支持的模型会透传'],
              ['response_format', 'object', '模型支持时使用 JSON 模式或结构化输出'],
            ],
          },
        ],
      },
      {
        id: 'response',
        title: '响应与流式输出',
        blocks: [
          {
            type: 'paragraph',
            text: '非流式响应包含 `choices` 和 `usage`，其中 usage 用于计费并显示在控制台日志中。流式响应返回多个 chunk，并以 `data: [DONE]` 结束。',
          },
          { type: 'code', label: 'sse', code: CODE_SSE },
        ],
      },
    ],
  },
  {
    slug: 'api/responses',
    group: 'api',
    title: '创建 Response',
    description: 'POST /v1/responses —— 适用于文本和任务插件模型的 OpenAI Responses API。',
    sections: [
      {
        id: 'endpoint',
        title: '接口地址',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/responses`。用于兼容 Responses 的对话模型，以及声明 OpenAI Responses 协议的视频、图片、音乐等任务插件模型。',
          },
          { type: 'code', label: '文本示例', code: CODE_RESPONSES },
          { type: 'code', label: '视频任务示例', code: CODE_RESPONSES_VIDEO },
        ],
      },
      {
        id: 'request',
        title: '请求字段',
        blocks: [
          {
            type: 'table',
            headers: ['字段', '类型', '说明'],
            rows: [
              ['model', 'string', '模型名称'],
              ['input', 'string / array', '文本提示或结构化输入项'],
              ['stream', 'boolean', '以 SSE 形式观察任务进度与输出'],
              ['background', 'boolean', '在后台执行任务插件请求'],
              ['max_output_tokens', 'integer', '对话模型输出 Token 上限'],
              ['seconds / size / metadata', '任务字段', '模型支持时的任务插件请求参数'],
              ['tools', 'array', '工具定义；插件协议可能过滤或拒绝不支持的工具'],
            ],
          },
        ],
      },
      {
        id: 'retrieve',
        title: '查询 Response',
        blocks: [
          {
            type: 'paragraph',
            text: '后台任务插件响应可通过创建时返回的 response ID 查询。创建时传入 `"background": true` 才会返回用于轮询的 response ID；随后请求 `GET /v1/responses/:response_id`，直到 `status` 变为 `completed` 或 `failed`。查询接口只返回当前用户拥有的任务。',
          },
          { type: 'code', label: 'curl', code: CODE_RESPONSES_GET },
          {
            type: 'table',
            headers: ['字段', '类型', '说明'],
            rows: [
              ['id', 'string', '创建时返回的 Response ID'],
              ['object', 'string', '固定为 `response`'],
              ['status', 'string', '`queued`、`in_progress`、`completed`、`failed`（或 `incomplete`）'],
              ['background', 'boolean', '是否以后台模式创建'],
              ['created_at', 'integer', '创建时间的 Unix 时间戳'],
              ['completed_at', 'integer / null', '进入终态时的 Unix 时间戳'],
              ['model', 'string', '任务使用的模型名称'],
              ['output', 'array', '处理中为空数组；完成后包含最终输出项'],
              ['error', 'object / null', '`status` 为 `failed` 时的失败详情'],
              ['metadata', 'object', '网关任务字段：`task_id`、`task_status`、`retrieval_path`'],
            ],
          },
          { type: 'code', label: '状态响应', code: CODE_RESPONSES_RETRIEVE_RESPONSE },
          {
            type: 'callout',
            tone: 'info',
            text: '视频和图片任务模型的最终响应会包含生成产物链接；后台模式下即使客户端断开，服务端任务轮询仍会继续。',
          },
        ],
      },
    ],
  },
  {
    slug: 'api/messages-gemini',
    group: 'api',
    title: 'Anthropic 与 Gemini API',
    description: '通过网关使用 /v1/messages 和 Gemini generateContent。',
    sections: [
      {
        id: 'anthropic',
        title: 'Anthropic Messages',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/messages` 接受 Anthropic Messages 格式。请求头携带 `x-api-key` 和 `anthropic-version: 2023-06-01`；可选 `stream: true` 返回 Anthropic SSE 事件。',
          },
          { type: 'code', label: 'curl', code: CODE_ANTHROPIC },
        ],
      },
      {
        id: 'gemini',
        title: 'Gemini generateContent',
        blocks: [
          {
            type: 'paragraph',
            text: 'Gemini 兼容请求把模型名放在 URL 路径中。API Key 可通过查询参数 `key` 或请求头 `x-goog-api-key` 传递。',
          },
          { type: 'code', label: 'curl', code: CODE_GEMINI },
        ],
      },
      {
        id: 'notes',
        title: '协议转换',
        blocks: [
          {
            type: 'paragraph',
            text: '当模型所在的渠道支持协议转换时，网关会在 OpenAI、Responses、Anthropic 和 Gemini 之间转换请求、响应和流式事件。模型详情页会展示该模型声明的协议。',
          },
          {
            type: 'list',
            items: [
              '使用所选协议支持的非流式或流式路径。',
              '即使上游协议不同，网关使用日志仍会记录 Token 用量。',
              '如果模型或渠道未声明某协议，请使用已支持的协议或调整模型路由。',
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'api/models-embeddings',
    group: 'api',
    title: '模型、向量与重排',
    description: '获取模型列表并调用向量与重排接口。',
    sections: [
      {
        id: 'models',
        title: '获取模型列表',
        blocks: [
          {
            type: 'paragraph',
            text: '`GET {{origin}}/v1/models` 返回当前密钥可用的模型。Anthropic 风格模型列表可使用 `x-api-key` 和 `anthropic-version`；Gemini 使用 `key` 或 `x-goog-api-key`。',
          },
          { type: 'code', label: 'curl', code: CODE_MODELS },
        ],
      },
      {
        id: 'embeddings',
        title: '向量',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/embeddings` 接受 OpenAI 向量请求体，返回向量结果和用量。',
          },
          { type: 'code', label: 'curl', code: CODE_EMBEDDINGS },
        ],
      },
      {
        id: 'rerank',
        title: '重排',
        blocks: [
          {
            type: 'paragraph',
            text: '支持重排的模型和供应商可调用 `POST {{origin}}/v1/rerank`。',
          },
          { type: 'code', label: 'curl', code: CODE_RERANK },
        ],
      },
    ],
  },
  {
    slug: 'api/images-video',
    group: 'api',
    title: '图片、视频与任务',
    description: '生成图片、提交视频任务并查询异步任务结果。',
    sections: [
      {
        id: 'images',
        title: '图片生成',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/images/generations` 接受 OpenAI Images API 请求体，适用于由图片渠道或插件服务的模型。同步图片模型返回图片数据或 URL；声明 OpenAI Image 协议的任务插件图片模型也通过该接口提交。',
          },
          { type: 'code', label: 'curl', code: CODE_IMAGES },
        ],
      },
      {
        id: 'video',
        title: '视频生成',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/videos` 提交视频生成任务。使用 `GET /v1/videos/:task_id` 查询状态，并在 `status` 变为 `completed` 后通过 `GET /v1/videos/:task_id/content` 获取文件。',
          },
          { type: 'code', label: '提交任务', code: CODE_VIDEO },
          { type: 'code', label: '查询状态与内容', code: CODE_VIDEO_QUERY },
          {
            type: 'table',
            headers: ['字段', '类型', '说明'],
            rows: [
              ['id', 'string', '提交任务时返回的视频任务 ID'],
              ['object', 'string', '固定为 `video`'],
              ['model', 'string', '任务使用的模型名称'],
              ['status', 'string', '`queued`、`in_progress`、`completed` 或 `failed`'],
              ['progress', 'integer', '进度百分比，范围 0 到 100'],
              ['created_at', 'integer', '任务创建时间的 Unix 时间戳'],
              ['completed_at', 'integer', '任务进入终态时的 Unix 时间戳（可用时返回）'],
              ['error', 'object', '`status` 为 `failed` 时的失败详情 `{ "code", "message" }`'],
            ],
          },
          { type: 'code', label: '状态响应', code: CODE_VIDEO_STATUS_RESPONSE },
          {
            type: 'paragraph',
            text: '任务完成后，`GET /v1/videos/:task_id/content` 返回生成的视频文件。部分供应商的状态响应可能包含额外字段。',
          },
        ],
      },
      {
        id: 'tasks',
        title: '任务插件 API',
        blocks: [
          {
            type: 'table',
            headers: ['方法', '路径', '用途'],
            rows: [
              ['POST', '/v1/tasks/:pluginKey', '向指定任务插件提交任务'],
              ['GET', '/v1/tasks/:taskId', '查询任务状态和结果'],
              ['GET', '/v1/tasks/:taskId/artifacts', '列出任务产物'],
              ['GET / HEAD', '/v1/tasks/:taskId/artifacts/:artifactKey/content', '通过网关读取产物内容'],
            ],
          },
          {
            type: 'paragraph',
            text: '插件还可以声明原生路由。例如 Seedance 的火山方舟原生提交路径为 `/api/v3/contents/generations/tasks`，查询路径为 `/api/v3/contents/generations/tasks/:task_id`。模型详情页的协议选项卡会展示该模型实际可用的路由。',
          },
          { type: 'code', label: 'seedance 原生协议', code: CODE_SEEDANCE_NATIVE },
          {
            type: 'callout',
            tone: 'info',
            text: '视频和任务生成是异步的。提交会返回任务 ID；提交时预留额度，任务完成后按供应商实际用量结算。任务失败或超时时会退还未使用预留。',
          },
        ],
      },
    ],
  },
]

const zhTW: DocPage[] = [
  {
    slug: 'userguide/introduction',
    group: 'guide',
    title: '平台介紹',
    description: '了解目前部署如何將多個上游 AI 供應商統一為可治理的相容 OpenAI API 入口。',
    sections: [
      {
        id: 'overview',
        title: '概覽',
        blocks: [
          {
            type: 'paragraph',
            text: '{{brand}} 是自託管 AI 閘道，為對話、推理、向量、圖片、音訊、影片和非同步任務模型提供統一 API 入口。用戶端沿用相容 OpenAI 的 SDK，閘道負責驗證、協定轉換、渠道選擇、重試、用量計量和日誌記錄。',
          },
          {
            type: 'cards',
            items: [
              { title: '單一 API 入口', text: '以一個位址和一把 API Key 呼叫 OpenAI、Anthropic、Gemini 與任務類模型。' },
              { title: '路由與故障轉移', text: '渠道依分組、優先級和權重組織；請求失敗時可重試到健康渠道。' },
              { title: '計費與分組', text: '支援按 Token、按次固定價格與表達式計價，並疊加分組倍率和客戶折扣。' },
              { title: '控制與可觀測性', text: '在控制台管理金鑰、分組、渠道、模型定價、日誌、告警和健康狀態。' },
            ],
          },
        ],
      },
      {
        id: 'capabilities',
        title: '核心能力',
        blocks: [
          {
            type: 'list',
            items: [
              '**對話介面**：OpenAI Chat Completions、OpenAI Responses、Anthropic Messages 與 Gemini generateContent。',
              '**多模態介面**：向量、重排、圖片生成、語音/轉寫、影片生成和任務查詢。',
              '**任務外掛**：支援影片、圖片、音樂等供應商工作流程，提供原生路由、任務狀態和產物連結。',
              '**模型目錄**：可搜尋的模型頁面，帶即時價格、協定分頁和本地化文件。',
              '**營運能力**：分組、額度、限流、安全工作階段、稽核日誌、渠道健康與故障轉移策略。',
            ],
          },
        ],
      },
      {
        id: 'request-flow',
        title: '請求處理流程',
        blocks: [
          {
            type: 'steps',
            items: [
              { title: '驗證', text: '閘道驗證 API Key，解析權杖分組、額度、有效期和模型權限。' },
              { title: '選擇渠道', text: '依請求分組和模型比對已啟用渠道，按優先級和權重選擇。' },
              { title: '轉發或轉換', text: '上游協定與用戶端不同時，由轉接器轉換請求和串流事件格式。' },
              { title: '計量與結算', text: '依目前生效的模型設定、分組倍率和折扣計算費用，寫入使用日誌。' },
            ],
          },
          {
            type: 'callout',
            tone: 'info',
            text: '即時價格、支援協定和功能說明以價格頁和模型詳情頁為準。本文件說明目前部署的使用與管理設定方式。',
          },
        ],
      },
      {
        id: 'next-steps',
        title: '下一步',
        blocks: [
          {
            type: 'cards',
            items: [
              { title: '快速開始', text: '建立 API Key 並傳送第一個請求。', href: '/docs/userguide/quickstart' },
              { title: '模型與定價', text: '查看可用模型、協定和即時價格。', href: '/docs/userguide/models-pricing' },
              { title: '開啟控制台', text: '建立金鑰、查看日誌並管理渠道。', href: '/console' },
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/quickstart',
    group: 'guide',
    title: '快速開始',
    description: '建立 API Key、複製閘道位址並完成第一次模型呼叫。',
    sections: [
      {
        id: 'overview',
        title: '開始之前',
        blocks: [
          {
            type: 'paragraph',
            text: '你需要目前部署的帳號並能存取控制台。閘道提供相容 OpenAI 的基礎位址 `{{origin}}/v1`；所有範例使用 `$API_KEY` 表示儲存 API Key 的環境變數。',
          },
        ],
      },
      {
        id: 'steps',
        title: '五步完成首次呼叫',
        blocks: [
          {
            type: 'steps',
            items: [
              { title: '開啟 API 金鑰', text: '在控制台進入 API 金鑰頁面建立金鑰；若帳號有多個可用分組，可選擇需要的分組。' },
              { title: '當場複製金鑰', text: '完整金鑰只在建立後顯示一次，請存到金鑰管理器或環境變數，例如 API_KEY。' },
              { title: '使用閘道位址', text: '把 SDK 的 base URL 設為 {{origin}}/v1；網域來自部署的 SEO 設定，不在範例中寫死。' },
              { title: '傳送對話請求', text: '使用模型目錄中的模型名稱呼叫 /v1/chat/completions；目前部署可用的範例模型為 {{model}}。' },
              { title: '查看用量', text: '開啟控制台使用日誌和價格頁，確認 Token、延遲和實際扣費。' },
            ],
          },
        ],
      },
      {
        id: 'first-request',
        title: '第一個請求',
        blocks: [
          { type: 'code', label: 'curl', code: CODE_CHAT },
          { type: 'code', label: 'node', code: CODE_NODE },
          {
            type: 'callout',
            tone: 'info',
            text: '請將 `{{model}}` 換成目前金鑰和分組可用的模型。模型 ID、供應商、協定和即時價格可在模型頁與價格頁查看。',
          },
        ],
      },
      {
        id: 'verify',
        title: '驗證可用模型',
        blocks: [
          { type: 'code', label: 'curl', code: CODE_MODELS },
          {
            type: 'paragraph',
            text: '若金鑰設有模型限制，只會回傳允許的模型。401 通常表示金鑰缺少或無效；403 通常表示權杖分組或模型權限不允許請求。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/authentication',
    group: 'guide',
    title: '驗證與 API 金鑰',
    description: '建立、限定和保護 API 憑證，並了解分組如何影響請求。',
    sections: [
      {
        id: 'api-key',
        title: 'API Key 驗證',
        blocks: [
          {
            type: 'paragraph',
            text: '在控制台建立 API Key 後，每次模型請求攜帶。大多數相容 OpenAI 的介面使用 `Authorization: Bearer $API_KEY`；Anthropic Messages 使用 `x-api-key`；Gemini 支援查詢參數 `key` 或標頭 `x-goog-api-key`。',
          },
          { type: 'code', label: 'headers', code: HEADERS },
        ],
      },
      {
        id: 'token-settings',
        title: '權杖設定',
        blocks: [
          {
            type: 'list',
            items: [
              '**分組**：留空繼承帳號分組；也可選擇帳號可用分組，或使用 `auto` 自動選擇分組。',
              '**額度**：可設定有限額度或不限量；呼叫時依計費規則扣減。',
              '**到期時間**：永不過期或指定日期；到期後金鑰立即失效。',
              '**模型限制**：可限制此金鑰只能呼叫指定模型清單。',
              '**IP 限制**：可限制此金鑰只能從指定 IP 或 CIDR 存取。',
              '**自動分組**：分組為 `auto` 的金鑰可依序選擇多個分組，數量受每個權杖最大自動分組數限制。',
            ],
          },
        ],
      },
      {
        id: 'protocol-auth',
        title: '不同協定的驗證標頭',
        blocks: [
          {
            type: 'table',
            headers: ['協定', '驗證方式'],
            rows: [
              ['OpenAI Chat / Responses / Embeddings / Images / Video', 'Authorization: Bearer $API_KEY'],
              ['Anthropic Messages', 'x-api-key: $API_KEY 以及 anthropic-version: 2023-06-01'],
              ['Gemini generateContent', '查詢參數 ?key=$API_KEY 或標頭 x-goog-api-key: $API_KEY'],
            ],
          },
        ],
      },
      {
        id: 'security',
        title: '安全建議',
        blocks: [
          {
            type: 'callout',
            tone: 'warning',
            text: 'API Key 等同密碼，不要提交到程式碼倉庫或暴露在前端程式碼中。若金鑰外洩，請立即在控制台撤銷。',
          },
          {
            type: 'paragraph',
            text: '控制台登入使用短期 Access Token 與 HttpOnly Refresh Cookie。可在「控制台 → 安全」查看作用中工作階段，並開啟雙因素驗證或 Passkey。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/chat-protocols',
    group: 'guide',
    title: '對話與協定相容',
    description: '使用 OpenAI 相容格式、Responses、Anthropic 或 Gemini 格式呼叫對話模型。',
    sections: [
      {
        id: 'chat',
        title: '對話補全',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/chat/completions` 是主要的相容 OpenAI 對話介面。請求體包含 `model` 和 `messages`；設定 `stream: true` 可回傳伺服器推送事件。',
          },
          { type: 'code', label: 'curl', code: CODE_CHAT_STREAM },
        ],
      },
      {
        id: 'protocols',
        title: '支援的協定入口',
        blocks: [
          {
            type: 'paragraph',
            text: '閘道可暴露多種協定入口。模型實際可用的協定取決於其連接的轉接器和上游渠道；開啟模型詳情頁可查看協定分頁與自動產生的呼叫範例。',
          },
          {
            type: 'table',
            headers: ['協定', '介面位址'],
            rows: CODE_PROTOCOLS_TABLE,
          },
        ],
      },
      {
        id: 'sdk',
        title: '使用 SDK',
        blocks: [
          {
            type: 'paragraph',
            text: '任何相容 OpenAI 的 SDK 只需修改 base URL 和 API Key。以下 Node.js 範例使用 `{{origin}}/v1` 和 `process.env.API_KEY`。',
          },
          { type: 'code', label: 'node', code: CODE_NODE },
        ],
      },
      {
        id: 'streaming',
        title: '串流輸出與 SSE',
        blocks: [
          {
            type: 'paragraph',
            text: '串流回應遵循 OpenAI 的 SSE 慣例：每個事件包含 `data:` 行，並以 `data: [DONE]` 結束。上游格式與用戶端不同時，閘道會在串流過程中完成協定轉換。',
          },
          { type: 'code', label: 'sse', code: CODE_SSE },
          {
            type: 'callout',
            tone: 'info',
            text: '對於耗時較長的模型輸出，請把用戶端讀取逾時設定高於模型預期回應時間，並避免在閘道前使用會緩衝回應的代理。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/models-pricing',
    group: 'guide',
    title: '模型與定價',
    description: '探索模型、查看協定並了解實際價格如何計算。',
    sections: [
      {
        id: 'list',
        title: '取得模型清單',
        blocks: [
          {
            type: 'paragraph',
            text: '`GET {{origin}}/v1/models` 回傳目前 API Key 可使用的模型。公開模型目錄和模型詳情頁展示目前啟用渠道與分組暴露的全部模型。',
          },
          { type: 'code', label: 'curl', code: CODE_MODELS },
        ],
      },
      {
        id: 'catalog',
        title: '模型目錄',
        blocks: [
          {
            type: 'paragraph',
            text: '開啟 `/models` 可依模型名稱、供應商、分組、系列或能力搜尋篩選。每個模型詳情頁展示即時價格、文件、協定分頁和自動產生的呼叫範例。',
          },
          {
            type: 'cards',
            items: [
              { title: '模型目錄', text: '瀏覽並篩選閘道目前可用的模型。', href: '/models' },
              { title: '價格頁', text: '比較即時輸入、輸出和快取價格。', href: '/pricing' },
            ],
          },
        ],
      },
      {
        id: 'pricing',
        title: '計費規則',
        blocks: [
          {
            type: 'paragraph',
            text: '實際費用 = 模型基礎價格 × 分組倍率 × 客戶折扣。模型定價在「控制台 → 模型定價」中依模型設定，支援三種模式：',
          },
          {
            type: 'table',
            headers: ['模式', '適用場景', '計算方式'],
            rows: [
              ['按 Token', '對話、推理、向量、生成', 'Token 數 × 模型倍率 × 分組倍率'],
              ['按次固定價格', '固定價格介面與任務', '固定 USD 價格 × 分組倍率'],
              ['階梯 / 用量表達式', '上下文分檔、快取、多模態、任務用量', '表達式結果 × 分組倍率'],
            ],
          },
          {
            type: 'callout',
            tone: 'info',
            text: '預設額度單位 QuotaPerUnit = 500,000 時，輸入倍率 1 約等於 $2 / 1M tokens。模型定價編輯器會依目前額度單位顯示估算美元價格。',
          },
        ],
      },
      {
        id: 'availability',
        title: '可用性',
        blocks: [
          {
            type: 'list',
            items: [
              '只有當至少一個已啟用渠道在請求分組中服務該模型時，模型才可用。',
              '分組必須存在於 GroupRatio，且對使用者或權杖可用。',
              '模型中介資料被停用或渠道不再包含該模型時，該模型會從 `/api/pricing` 和 `/v1/models` 消失。',
              '模型未設定價格時，除非自用模式允許未設定倍率，否則閘道會拒絕呼叫。',
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/multimodal-tasks',
    group: 'guide',
    title: '多模態與非同步任務',
    description: '使用向量、重排、圖片、音訊、影片和任務外掛介面。',
    sections: [
      {
        id: 'embeddings',
        title: '向量與重排',
        blocks: [
          { type: 'paragraph', text: '向量和重排模型與對話模型共享 Bearer 驗證和計費流程。' },
          { type: 'code', label: 'embeddings', code: CODE_EMBEDDINGS },
          { type: 'code', label: 'rerank', code: CODE_RERANK },
        ],
      },
      {
        id: 'images',
        title: '圖片生成',
        blocks: [
          {
            type: 'paragraph',
            text: '透過 OpenAI Images 協定服務的圖片模型可呼叫 `POST {{origin}}/v1/images/generations`。支援的模型還可能提供 `/v1/images/edits` 或任務外掛圖片路由。',
          },
          { type: 'code', label: 'curl', code: CODE_IMAGES },
        ],
      },
      {
        id: 'video',
        title: '影片生成',
        blocks: [
          {
            type: 'paragraph',
            text: '影片模型可透過統一的 OpenAI Video 路由提交任務，再輪詢狀態並經由閘道取得生成的影片檔案。',
          },
          { type: 'code', label: '提交任務', code: CODE_VIDEO },
          { type: 'code', label: '查詢狀態與內容', code: CODE_VIDEO_QUERY },
        ],
      },
      {
        id: 'native-tasks',
        title: '原生任務路由',
        blocks: [
          {
            type: 'paragraph',
            text: '任務外掛也會暴露供應商原生路由，例如 Seedance / 火山方舟的影片任務介面。開啟模型詳情頁可查看該模型實際支援的協定分頁。',
          },
          { type: 'code', label: 'seedance 原生協定', code: CODE_SEEDANCE_NATIVE },
          {
            type: 'callout',
            tone: 'info',
            text: '通用任務外掛也可透過 `/v1/tasks/:pluginKey` 提交、以任務 ID 查詢狀態，並使用產物介面讀取結果。任務非同步執行，在供應商完成後結算。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/channels-routing',
    group: 'guide',
    title: '渠道與路由',
    description: '接入上游供應商並控制請求如何選擇渠道。',
    sections: [
      {
        id: 'channels',
        title: '渠道',
        blocks: [
          {
            type: 'paragraph',
            text: '管理員在「控制台 → 渠道」接入上游服務。渠道儲存供應商類型、Base URL、API Key 或多 Key 清單、模型清單、分組、優先級、權重與可選的模型映射。',
          },
          {
            type: 'list',
            items: [
              '**類型**：決定使用的上游轉接器及支援的介面類型。',
              '**Base URL 與 Key**：上游憑證。多 Key 渠道支援輪詢或隨機選擇，並在金鑰失敗時自動停用單一金鑰。',
              '**模型**：精確模型名稱或從上游取得的模型名稱；模型映射將對外名稱轉為上游真實名稱。',
              '**分組**：可填寫一個或多個分組，以逗號分隔；渠道只服務符合的請求分組。',
              '**優先級 / 權重**：高優先級層級優先嘗試；同層級內依權重分配流量。',
            ],
          },
        ],
      },
      {
        id: 'routing',
        title: '路由與故障轉移',
        blocks: [
          {
            type: 'steps',
            items: [
              { title: '比對分組與模型', text: '閘道解析請求分組，尋找服務該模型的已啟用渠道，並計算優先級層級。' },
              { title: '選擇健康渠道', text: '健康冷卻和排除過濾會略過近期失敗過或本次請求已嘗試過的渠道。' },
              { title: '允許時重試', text: '請求策略控制重試次數、重試狀態碼和自動停用渠道的行為。' },
              { title: '記錄健康與用量', text: '成功、延遲、錯誤和額度都會記錄下來，用於監控與後續路由決策。' },
            ],
          },
        ],
      },
      {
        id: 'model-routes',
        title: '模型層級路由',
        blocks: [
          {
            type: 'paragraph',
            text: '模型管理頁面為每個模型提供「模型路由」對話框，可集中綁定對外模型名稱到選定渠道和上游模型名稱，也可透過渠道自身的模型映射完成。',
          },
          {
            type: 'callout',
            tone: 'warning',
            text: '建立渠道前，請先在「設定 → 計費 → 分組倍率」定義分組，並確認目標使用者的可用分組包含該分組。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/groups-billing',
    group: 'guide',
    title: '分組與計費',
    description: '設定分組倍率、定價模式並了解最終扣費。',
    sections: [
      {
        id: 'groups',
        title: '分組',
        blocks: [
          {
            type: 'paragraph',
            text: '分組把渠道、使用者和 API 權杖關聯起來：渠道依分組提供服務，使用者屬於預設分組，權杖可繼承或選擇可用分組。分組同時影響路由和計費倍率。',
          },
          {
            type: 'table',
            headers: ['設定項', '作用'],
            rows: [
              ['GroupRatio', '每個分組的基礎消費倍率'],
              ['UserUsableGroups', '使用者可見、可選擇的可用分組'],
              ['GroupGroupRatio', '指定使用者分組使用某請求分組時的特殊倍率'],
              ['TopupGroupRatio', '儲值時的支付倍率，不影響模型呼叫'],
              ['AutoGroups', 'auto 權杖的自動分組順序'],
              ['Special usable groups', '針對使用者分組新增或移除可用分組'],
            ],
          },
        ],
      },
      {
        id: 'group-config',
        title: '設定範例',
        blocks: [
          {
            type: 'paragraph',
            text: '分組設定位於「控制台 → 設定 → 計費 → 分組倍率」，欄位均為 JSON，儲存時由伺服器驗證。',
          },
          { type: 'code', label: '分組設定', code: CODE_GROUP_CONFIG },
        ],
      },
      {
        id: 'pricing-panel',
        title: '模型定價',
        blocks: [
          {
            type: 'paragraph',
            text: '在「控制台 → 模型定價」中依對外模型名稱設定價格，可選擇按 Token 倍率、按次固定美元價格或階梯/用量表達式。任務外掛可透過外掛獨立計費覆蓋模型表達式。',
          },
          {
            type: 'list',
            items: [
              '數值欄位留空表示繼承內建或系統預設值；填寫 0 表示該項免費。',
              '階梯表達式使用 `p`、`c`、`len`、`cr`、`img`、`ai`、`ao` 等變數，任務外掛使用 `u("key")`。',
              '任務表達式回傳該次請求的美元費用，最終再乘 QuotaPerUnit 和分組倍率。',
              '編輯器會在儲存前顯示美元估算價格；伺服器會驗證每條表達式。',
            ],
          },
        ],
      },
      {
        id: 'calculation',
        title: '最終費用',
        blocks: [
          {
            type: 'paragraph',
            text: '最終費用 = 模型基礎價格 × 實際分組倍率 × 客戶折扣。Token 費用透過 QuotaPerUnit 換算；分組倍率為 0 時該分組免費。使用日誌會記錄實際生效的模型倍率、分組倍率、快取 Token、模型價格和特殊使用者分組倍率。',
          },
          {
            type: 'callout',
            tone: 'info',
            text: '範例：模型倍率 1.5、輸出倍率 2、快取倍率 0.1、QuotaPerUnit=500000、分組倍率 0.8。輸入 1000 Token（其中 200 快取命中），輸出 500 Token，費用為 (0.0024 + 0.00006 + 0.003) × 0.8 = $0.004368。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/rate-limits-errors',
    group: 'guide',
    title: '限流、逾時與錯誤',
    description: '了解請求限制、上游逾時、並行能力和錯誤處理。',
    sections: [
      {
        id: 'rate-limits',
        title: '速率限制',
        blocks: [
          {
            type: 'paragraph',
            text: '模型請求速率限制在「控制台 → 設定 → 安全 → 速率限制」中設定，用於限制單一使用者（設定分組限流時依使用者和分組）在時間視窗內的請求數量。',
          },
          {
            type: 'list',
            items: [
              '可開啟速率限制，設定週期（分鐘）、週期內最大請求數和最大成功請求數。',
              '分組速率限制 JSON 將分組映射為 `[總請求上限, 成功請求上限]`。',
              '全域 `/api` 限流透過環境變數設定（GLOBAL_API_RATE_LIMIT，預設每個 IP 每 180 秒 360 次）。',
              '系統沒有內建全域並行上限；如需嚴格並行限制，請在反向代理使用 `limit_conn`。',
            ],
          },
        ],
      },
      {
        id: 'timeouts',
        title: '逾時時間',
        blocks: [
          {
            type: 'table',
            headers: ['環境變數', '預設值', '含義'],
            rows: [
              ['RELAY_TIMEOUT', '0', '上游請求總逾時（秒）；0 表示不限制'],
              ['RELAY_RESPONSE_HEADER_TIMEOUT', '1800', '等待上游回應標頭的最大時間（30 分鐘）'],
              ['STREAMING_TIMEOUT', '300', 'SSE/WebSocket 串流無新資料的空閒逾時（5 分鐘）'],
              ['TASK_TIMEOUT_MINUTES', '4320', '非同步任務逾時失敗並退款的時間（72 小時）'],
              ['TASK_PLUGIN_PROTOCOL_TIMEOUT_SECONDS', '600', '協定橋接單次觀察逾時（10 分鐘）'],
              ['MAX_REQUEST_BODY_MB', '128', '單一請求體最大大小（MiB）'],
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            text: '逾時參數是環境變數而不是控制台選項，修改後需要重新啟動後端。除非明確需要同時限制串流和非串流請求的總時長，否則建議保持 RELAY_TIMEOUT=0。',
          },
        ],
      },
      {
        id: 'errors',
        title: '錯誤回應',
        blocks: [
          {
            type: 'paragraph',
            text: '閘道自行產生的錯誤使用 `{"error": {"message", "type", "param", "code"}}` 結構，其中 `type` 為 `api_error`，並包含穩定錯誤碼 `code`；Anthropic Messages 使用 `{"type": "error", "error": {"type", "message"}}`，任務介面使用 `{"code", "message", "data"}`。上游錯誤在可識別時會正規化或保留原始錯誤碼透傳，並記錄到使用日誌。',
          },
          { type: 'code', label: '閘道錯誤 JSON', code: CODE_ERROR },
          {
            type: 'table',
            headers: ['狀態碼', '典型錯誤碼', '含義', '處理建議'],
            rows: [
              ['400', 'invalid_request / model_price_error', '請求參數無效、協定轉換失敗或模型價格設定無效', '檢查模型名稱、JSON 請求內容、必填欄位與定價設定'],
              ['401', 'token invalid / authentication_error', 'API Key 缺少、無效或任務驗證失敗', '檢查 Authorization、x-api-key 或 x-goog-api-key 標頭以及權杖狀態'],
              ['403', 'access_denied / insufficient_user_quota', '金鑰、IP、分組、模型或額度不允許', '檢查權杖分組、可用分組、模型限制、IP 白名單與餘額'],
              ['402', 'task.failed.insufficient_quota', '正規化後的上游任務額度或積分不足', '稍後重試或檢查上游渠道餘額'],
              ['404 / 503', 'model_not_found / task_not_found', '模型未設定或沒有已啟用渠道服務該模型', '檢查模型名稱、分組、渠道狀態與模型清單'],
              ['408', 'channel:response_time_exceeded', '上游回應時間超過門檻', '退避後重試並檢查上游延遲'],
              ['413', 'read_request_body_failed', '請求內容超過 MAX_REQUEST_BODY_MB', '減小請求內容或提高上限'],
              ['429', 'rate limit / task.failed.rate_limited', '觸發限流或上游繁忙', '依提示視窗退避重試或使用指數退避'],
              ['500 / 502 / 503 / 504', '上游、渠道或逾時錯誤', '上游錯誤、無可用渠道、逾時或內部失敗', '檢查渠道健康、上游狀態與日誌，並退避重試'],
            ],
          },
          {
            type: 'cards',
            items: [
              {
                title: '完整錯誤參考',
                text: '查看各協定錯誤結構、全部閘道內建錯誤碼、任務錯誤正規化目錄與重試規則。',
                href: '/docs/api/errors',
              },
            ],
          },
        ],
      },
      {
        id: 'concurrency',
        title: '並行與容量',
        blocks: [
          {
            type: 'paragraph',
            text: '並行不是固定設定項：Go 閘道會依伺服器 CPU、記憶體、資料庫連線、請求體大小和上游限制承受並行請求。可用公式估算：並行數 ≈ 每秒請求數 × 平均請求耗時。',
          },
          {
            type: 'callout',
            tone: 'info',
            text: '在 4C16G 伺服器上，若只執行 Go 閘道且為小請求串流文字呼叫，可先從 300–800 並行流開始並持續壓測；非串流文字建議 100–300；大檔案媒體上傳需依請求體大小嚴格限制。若 Next.js、PostgreSQL 和 Redis 同機部署，應進一步降低目標值。',
          },
        ],
      },
    ],
  },
  {
    slug: 'userguide/faq',
    group: 'guide',
    title: '常見問題',
    description: '關於金鑰、分組、協定、計費和部署的常見問題。',
    sections: [
      {
        id: 'keys',
        title: 'API Key 與分組',
        blocks: [
          { type: 'subheading', text: '建立金鑰時為什麼看不到分組選擇？' },
          {
            type: 'paragraph',
            text: '早期前端版本在金鑰對話框中遺漏了分組選擇。現在建立和編輯金鑰時都會顯示目前帳號的可用分組；需要先在「設定 → 計費」設定分組，之後才能選擇。',
          },
          { type: 'subheading', text: '權杖分組留空會怎樣？' },
          {
            type: 'paragraph',
            text: '分組留空表示繼承帳號預設分組；選擇具體分組則覆蓋帳號分組；選擇 auto 會依 AutoGroups 順序自動嘗試。',
          },
        ],
      },
      {
        id: 'billing',
        title: '計費',
        blocks: [
          { type: 'subheading', text: '如何把模型設為免費？' },
          {
            type: 'paragraph',
            text: '在模型定價中把模型倍率或按次價格設為 0，或把某分組的 GroupRatio 設為 0。想繼承預設值則保持欄位留空。',
          },
          { type: 'subheading', text: '為什麼模型沒有價格？' },
          {
            type: 'paragraph',
            text: '請在模型定價中依對外模型名稱新增設定。如果關閉自用模式且模型沒有價格，閘道會回傳模型價格未設定錯誤。',
          },
        ],
      },
      {
        id: 'protocols',
        title: '協定與模型',
        blocks: [
          { type: 'subheading', text: '為什麼模型詳情頁的協定分頁不同？' },
          {
            type: 'paragraph',
            text: '任務外掛模型會顯示外掛宣告的協定（例如 Seedance 原生協定、OpenAI Video 和 OpenAI Responses）；一般對話模型則顯示標準的多協定分頁。',
          },
          { type: 'subheading', text: '產生範例中的閘道位址來自哪裡？' },
          {
            type: 'paragraph',
            text: '來自 SEO 設定的 canonicalOrigin，其次是 NEXT_PUBLIC_SITE_URL，最後是本地預設值。正式網域請在「控制台 → SEO & GEO → 全域中繼資料 → Canonical origin」設定。',
          },
        ],
      },
      {
        id: 'deployment',
        title: '控制台與部署',
        blocks: [
          { type: 'subheading', text: '「保持登入」如何生效？' },
          {
            type: 'paragraph',
            text: '勾選時會簽發 30 天持久化刷新 Cookie；不勾選時使用瀏覽器工作階段 Cookie。驗證金鑰已持久化，後端重新啟動不會導致使用者登出。',
          },
          { type: 'subheading', text: '前端可以部署為靜態頁面嗎？' },
          {
            type: 'paragraph',
            text: '不建議全站靜態匯出，因為系統依賴伺服器 API 代理、即時計價與文件、動態 SEO 檔案及後台設定。請使用 npm run build 與 npm run start 部署，或使用倉庫提供的 CI 部署工作流程。',
          },
        ],
      },
    ],
  },
  {
    slug: 'api/chat-completions',
    group: 'api',
    title: '建立對話補全',
    description: 'POST /v1/chat/completions —— 相容 OpenAI 的對話補全與串流輸出。',
    sections: [
      {
        id: 'endpoint',
        title: '介面位址',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/chat/completions`。使用 `Authorization: Bearer $API_KEY` 和 `Content-Type: application/json` 驗證。',
          },
          { type: 'code', label: 'curl', code: CODE_CHAT },
        ],
      },
      {
        id: 'request',
        title: '請求參數',
        blocks: [
          {
            type: 'table',
            headers: ['欄位', '類型', '說明'],
            rows: [
              ['model', 'string', '來自 `/v1/models` 或模型目錄的對外模型名稱'],
              ['messages', 'array', '包含 role 和 content 的對話訊息'],
              ['stream', 'boolean', '為 true 時回傳伺服器推送事件'],
              ['temperature', 'number', '取樣溫度，取決於上游支援情況'],
              ['max_tokens / max_completion_tokens', 'integer', '最大輸出 Token，具體欄位取決於模型供應商'],
              ['tools / tool_choice', 'array / object', '函式呼叫定義，支援的模型會透傳'],
              ['response_format', 'object', '模型支援時使用 JSON 模式或結構化輸出'],
            ],
          },
        ],
      },
      {
        id: 'response',
        title: '回應與串流輸出',
        blocks: [
          {
            type: 'paragraph',
            text: '非串流回應包含 `choices` 和 `usage`，其中 usage 用於計費並顯示在控制台日誌。串流回應回傳多個 chunk，並以 `data: [DONE]` 結束。',
          },
          { type: 'code', label: 'sse', code: CODE_SSE },
        ],
      },
    ],
  },
  {
    slug: 'api/responses',
    group: 'api',
    title: '建立 Response',
    description: 'POST /v1/responses —— 適用於文字和任務外掛模型的 OpenAI Responses API。',
    sections: [
      {
        id: 'endpoint',
        title: '介面位址',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/responses`。用於相容 Responses 的對話模型，以及宣告 OpenAI Responses 協定的影片、圖片、音樂等任務外掛模型。',
          },
          { type: 'code', label: '文字範例', code: CODE_RESPONSES },
          { type: 'code', label: '影片任務範例', code: CODE_RESPONSES_VIDEO },
        ],
      },
      {
        id: 'request',
        title: '請求欄位',
        blocks: [
          {
            type: 'table',
            headers: ['欄位', '類型', '說明'],
            rows: [
              ['model', 'string', '模型名稱'],
              ['input', 'string / array', '文字提示或結構化輸入項目'],
              ['stream', 'boolean', '以 SSE 形式觀察任務進度與輸出'],
              ['background', 'boolean', '在背景執行任務外掛請求'],
              ['max_output_tokens', 'integer', '對話模型輸出 Token 上限'],
              ['seconds / size / metadata', '任務欄位', '模型支援時的任務外掛請求參數'],
              ['tools', 'array', '工具定義；外掛協定可能過濾或拒絕不支援的工具'],
            ],
          },
        ],
      },
      {
        id: 'retrieve',
        title: '查詢 Response',
        blocks: [
          {
            type: 'paragraph',
            text: '背景任務外掛回應可透過建立時回傳的 response ID 查詢。建立時傳入 `"background": true` 才會回傳用於輪詢的 response ID；接著請求 `GET /v1/responses/:response_id`，直到 `status` 變成 `completed` 或 `failed`。查詢介面只回傳目前使用者擁有的任務。',
          },
          { type: 'code', label: 'curl', code: CODE_RESPONSES_GET },
          {
            type: 'table',
            headers: ['欄位', '類型', '說明'],
            rows: [
              ['id', 'string', '建立時回傳的 Response ID'],
              ['object', 'string', '固定為 `response`'],
              ['status', 'string', '`queued`、`in_progress`、`completed`、`failed`（或 `incomplete`）'],
              ['background', 'boolean', '是否以背景模式建立'],
              ['created_at', 'integer', '建立時間的 Unix 時間戳'],
              ['completed_at', 'integer / null', '進入終態時的 Unix 時間戳'],
              ['model', 'string', '任務使用的模型名稱'],
              ['output', 'array', '處理中為空陣列；完成後包含最終輸出項目'],
              ['error', 'object / null', '`status` 為 `failed` 時的失敗詳情'],
              ['metadata', 'object', '閘道任務欄位：`task_id`、`task_status`、`retrieval_path`'],
            ],
          },
          { type: 'code', label: '狀態回應', code: CODE_RESPONSES_RETRIEVE_RESPONSE },
          {
            type: 'callout',
            tone: 'info',
            text: '影片和圖片任務模型的最終回應會包含生成產物連結；背景模式下即使用戶端中斷，伺服器任務輪詢仍會繼續。',
          },
        ],
      },
    ],
  },
  {
    slug: 'api/messages-gemini',
    group: 'api',
    title: 'Anthropic 與 Gemini API',
    description: '透過閘道使用 /v1/messages 和 Gemini generateContent。',
    sections: [
      {
        id: 'anthropic',
        title: 'Anthropic Messages',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/messages` 接受 Anthropic Messages 格式。標頭攜帶 `x-api-key` 和 `anthropic-version: 2023-06-01`；可選 `stream: true` 回傳 Anthropic SSE 事件。',
          },
          { type: 'code', label: 'curl', code: CODE_ANTHROPIC },
        ],
      },
      {
        id: 'gemini',
        title: 'Gemini generateContent',
        blocks: [
          {
            type: 'paragraph',
            text: 'Gemini 相容請求把模型名稱放在 URL 路徑中。API Key 可透過查詢參數 `key` 或標頭 `x-goog-api-key` 傳遞。',
          },
          { type: 'code', label: 'curl', code: CODE_GEMINI },
        ],
      },
      {
        id: 'notes',
        title: '協定轉換',
        blocks: [
          {
            type: 'paragraph',
            text: '當模型所在渠道支援協定轉換時，閘道會在 OpenAI、Responses、Anthropic 和 Gemini 之間轉換請求、回應與串流事件。模型詳情頁會展示該模型宣告的協定。',
          },
          {
            type: 'list',
            items: [
              '使用所選協定支援的非串流或串流路徑。',
              '即使上游協定不同，閘道使用日誌仍會記錄 Token 用量。',
              '如果模型或渠道未宣告某協定，請使用已支援的協定或調整模型路由。',
            ],
          },
        ],
      },
    ],
  },
  {
    slug: 'api/models-embeddings',
    group: 'api',
    title: '模型、向量與重排',
    description: '取得模型清單並呼叫向量與重排介面。',
    sections: [
      {
        id: 'models',
        title: '取得模型清單',
        blocks: [
          {
            type: 'paragraph',
            text: '`GET {{origin}}/v1/models` 回傳目前金鑰可用的模型。Anthropic 風格模型清單可使用 `x-api-key` 和 `anthropic-version`；Gemini 使用 `key` 或 `x-goog-api-key`。',
          },
          { type: 'code', label: 'curl', code: CODE_MODELS },
        ],
      },
      {
        id: 'embeddings',
        title: '向量',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/embeddings` 接受 OpenAI 向量請求體，回傳向量結果和用量。',
          },
          { type: 'code', label: 'curl', code: CODE_EMBEDDINGS },
        ],
      },
      {
        id: 'rerank',
        title: '重排',
        blocks: [
          {
            type: 'paragraph',
            text: '支援重排的模型和供應商可呼叫 `POST {{origin}}/v1/rerank`。',
          },
          { type: 'code', label: 'curl', code: CODE_RERANK },
        ],
      },
    ],
  },
  {
    slug: 'api/images-video',
    group: 'api',
    title: '圖片、影片與任務',
    description: '生成圖片、提交影片任務並查詢非同步任務結果。',
    sections: [
      {
        id: 'images',
        title: '圖片生成',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/images/generations` 接受 OpenAI Images API 請求體，適用於由圖片渠道或外掛服務的模型。同步圖片模型回傳圖片資料或 URL；宣告 OpenAI Image 協定的任務外掛圖片模型也透過此介面提交。',
          },
          { type: 'code', label: 'curl', code: CODE_IMAGES },
        ],
      },
      {
        id: 'video',
        title: '影片生成',
        blocks: [
          {
            type: 'paragraph',
            text: '`POST {{origin}}/v1/videos` 提交影片生成任務。使用 `GET /v1/videos/:task_id` 查詢狀態，並在 `status` 變成 `completed` 後透過 `GET /v1/videos/:task_id/content` 取得檔案。',
          },
          { type: 'code', label: '提交任務', code: CODE_VIDEO },
          { type: 'code', label: '查詢狀態與內容', code: CODE_VIDEO_QUERY },
          {
            type: 'table',
            headers: ['欄位', '類型', '說明'],
            rows: [
              ['id', 'string', '提交任務時回傳的影片任務 ID'],
              ['object', 'string', '固定為 `video`'],
              ['model', 'string', '任務使用的模型名稱'],
              ['status', 'string', '`queued`、`in_progress`、`completed` 或 `failed`'],
              ['progress', 'integer', '進度百分比，範圍 0 到 100'],
              ['created_at', 'integer', '任務建立時間的 Unix 時間戳'],
              ['completed_at', 'integer', '任務進入終態時的 Unix 時間戳（可用時回傳）'],
              ['error', 'object', '`status` 為 `failed` 時的失敗詳情 `{ "code", "message" }`'],
            ],
          },
          { type: 'code', label: '狀態回應', code: CODE_VIDEO_STATUS_RESPONSE },
          {
            type: 'paragraph',
            text: '任務完成後，`GET /v1/videos/:task_id/content` 會回傳生成的影片檔案。部分供應商的狀態回應可能包含額外欄位。',
          },
        ],
      },
      {
        id: 'tasks',
        title: '任務外掛 API',
        blocks: [
          {
            type: 'table',
            headers: ['方法', '路徑', '用途'],
            rows: [
              ['POST', '/v1/tasks/:pluginKey', '向指定任務外掛提交任務'],
              ['GET', '/v1/tasks/:taskId', '查詢任務狀態和結果'],
              ['GET', '/v1/tasks/:taskId/artifacts', '列出任務產物'],
              ['GET / HEAD', '/v1/tasks/:taskId/artifacts/:artifactKey/content', '透過閘道讀取產物內容'],
            ],
          },
          {
            type: 'paragraph',
            text: '外掛也可宣告原生路由。例如 Seedance 的火山方舟原生提交路徑為 `/api/v3/contents/generations/tasks`，查詢路徑為 `/api/v3/contents/generations/tasks/:task_id`。模型詳情頁的協定分頁會展示該模型實際可用的路由。',
          },
          { type: 'code', label: 'seedance 原生協定', code: CODE_SEEDANCE_NATIVE },
          {
            type: 'callout',
            tone: 'info',
            text: '影片和任務生成是非同步的。提交會回傳任務 ID；提交時預留額度，任務完成後依供應商實際用量結算。任務失敗或逾時時會退還未使用預留。',
          },
        ],
      },
    ],
  },
]

const docsByLocale: Record<DocsLocale, DocPage[]> = {
  en: [...en, ...errorDocPages.en],
  'zh-CN': [...zh, ...errorDocPages['zh-CN']],
  'zh-TW': [...zhTW, ...errorDocPages['zh-TW']],
}

export function docsLocaleFor(locale: Locale): DocsLocale {
  if (locale === 'zh-CN' || locale === 'zh-TW') return locale
  return 'en'
}

export function getDocsPages(locale: Locale): DocPage[] {
  return docsByLocale[docsLocaleFor(locale)]
}

export function findDocPage(locale: Locale, slug: string): DocPage | undefined {
  return getDocsPages(locale).find((page) => page.slug === slug)
}

export function normalizeDocSlug(slug: string[] | undefined): string {
  if (!slug || slug.length === 0) return DEFAULT_DOC_SLUG
  return slug.join('/')
}

function replaceVars(value: string, vars: DocVariables): string {
  return value
    .replaceAll('{{origin}}', vars.origin)
    .replaceAll('{{model}}', vars.model)
    .replaceAll('{{brand}}', vars.brand)
    .replaceAll('{{modelCount}}', vars.modelCount)
}

function interpolateValue(value: unknown, vars: DocVariables): unknown {
  if (typeof value === 'string') return replaceVars(value, vars)
  if (Array.isArray(value)) return value.map((item) => interpolateValue(item, vars))
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        interpolateValue(item, vars),
      ])
    )
  }
  return value
}

export function interpolateDocPage(page: DocPage, vars: DocVariables): DocPage {
  return interpolateValue(page, vars) as DocPage
}

export function flattenDocText(page: DocPage): string {
  const parts: string[] = [page.title, page.description]
  for (const section of page.sections) {
    parts.push(section.title)
    for (const block of section.blocks) {
      if (block.type === 'paragraph' || block.type === 'subheading') parts.push(block.text)
      if (block.type === 'callout') parts.push(block.title ?? '', block.text)
      if (block.type === 'list') parts.push(...block.items)
      if (block.type === 'steps') {
        for (const step of block.items) parts.push(step.title, step.text)
      }
      if (block.type === 'cards') {
        for (const card of block.items) parts.push(card.title, card.text)
      }
      if (block.type === 'table') {
        parts.push(...block.headers, ...block.rows.flat())
      }
    }
  }
  return parts.join(' ')
}
