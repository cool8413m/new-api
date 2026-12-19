import type { Locale } from '@/i18n/config'

import type { DocErrorCatalogItem, DocPage, DocsLocale } from './docs-content'

const ERROR_ENVELOPE = `{
  "error": {
    "message": "Model {{model}} has not been priced by the administrator yet. Please contact the site administrator to enable this model. (request id: 202612191200001234567890abcdef12)",
    "type": "new_api_error",
    "param": "",
    "code": "model_price_error"
  }
}`

const CLAUDE_ERROR = `{
  "type": "error",
  "error": {
    "type": "new_api_error",
    "message": "Model {{model}} has not been priced by the administrator yet. Please contact the site administrator to enable this model. (request id: 202612191200001234567890abcdef12)"
  }
}`

const STREAM_ERROR = `data: {"error":{"message":"The upstream service is temporarily unavailable. Please try again later. (request id: 202612191200001234567890abcdef12)","type":"new_api_error","param":"","code":"do_request_failed"}}

data: [DONE]`

const TASK_ERROR = `{
  "code": "task.failed.timeout",
  "message": "The task timed out while waiting for the upstream service.",
  "data": null
}`

const WEBSOCKET_ERROR = `{
  "type": "error",
  "status": 503,
  "event_id": "evt_xxx",
  "stream_id": "stream_xxx",
  "error": {
    "message": "No available channel for model {{model}} under group default (distributor) (request id: 202612191200001234567890abcdef12)",
    "type": "new_api_error",
    "param": "",
    "code": "model_not_found"
  }
}`

const en: DocPage[] = [
  {
    slug: 'api/errors',
    group: 'api',
    title: 'Errors & error codes',
    description:
      'Gateway error envelopes, built-in error codes, normalized task failures and troubleshooting rules for this deployment.',
    sections: [
      {
        id: 'envelope',
        title: 'Error envelope',
        blocks: [
          {
            type: 'paragraph',
            text: 'All relay endpoints return a machine-readable `code` and a human-readable `message`. Gateway-generated errors use `type: "new_api_error"` and include the request ID in the message. Upstream errors are passed through with their original `type` and `code` when possible; sensitive upstream addresses are masked.',
          },
          { type: 'code', label: 'gateway error json', code: ERROR_ENVELOPE },
          {
            type: 'list',
            items: [
              '**message**: localized description. Gateway-generated errors append `(request id: <id>)`.',
              '**type**: usually `new_api_error` for gateway errors; upstream providers may use their own type such as `invalid_request_error`.',
              '**param**: offending parameter when known; may be an empty string or omitted at the middleware stage.',
              '**code**: stable error code to branch on. Gateway-defined codes are listed below; upstream errors may return a provider code.',
              '**X-Oneapi-Request-Id**: response header carrying the request ID. Include it in support requests and server log searches.',
            ],
          },
          {
            type: 'callout',
            tone: 'info',
            text: 'Gateway-defined messages follow the user language setting, then `Accept-Language` (`en`, `zh-CN`, `zh-TW`). The normalized task catalog supports `en`, `zh-CN`, `zh-TW`, `fr`, `ja`, `ru` and `vi`.',
          },
        ],
      },
      {
        id: 'protocols',
        title: 'Protocol-specific error formats',
        blocks: [
          {
            type: 'paragraph',
            text: 'The error body depends on the endpoint protocol. The HTTP status code remains authoritative for success or failure, so clients should check the status first and then read the protocol-specific error body.',
          },
          {
            type: 'table',
            headers: ['Endpoint', 'Error body'],
            rows: [
              [
                'OpenAI Chat / Responses / Embeddings / Images / Video / Rerank / Gemini-compatible `/v1beta` routes',
                '`{"error": {"message": "...", "type": "new_api_error", "param": "", "code": "..."}}`',
              ],
              [
                'Anthropic Messages (`/v1/messages`)',
                '`{"type": "error", "error": {"type": "...", "message": "..."}}`',
              ],
              [
                'Streaming after response headers were sent',
                'OpenAI-compatible: `data: {"error": {...}}` followed by `data: [DONE]`; Anthropic: `event: error` with `{"type": "error", "error": {...}}`',
              ],
              [
                'Task endpoints (`/v1/tasks/:key`, native task routes, `/v1/videos`)',
                '`{"code": "...", "message": "...", "data": null}`',
              ],
              [
                'Pinned task plugin routes',
                'Host fallback returns the task error body with sanitized task codes; a plugin may render its own vendor-native error body through the `native.error` hook.',
              ],
              [
                'Responses WebSocket',
                '`{"type": "error", "status": 503, "event_id": "...", "stream_id": "...", "error": {...}}`',
              ],
              [
                'Realtime WebSocket',
                '`{"event_id": "...", "type": "error", "error": {...}}`',
              ],
            ],
          },
          { type: 'code', label: 'anthropic json', code: CLAUDE_ERROR },
          { type: 'code', label: 'stream error', code: STREAM_ERROR },
          { type: 'code', label: 'task error', code: TASK_ERROR },
          { type: 'code', label: 'responses websocket error', code: WEBSOCKET_ERROR },
        ],
      },
      {
        id: 'gateway-codes',
        title: 'Built-in gateway error codes',
        blocks: [
          {
            type: 'paragraph',
            text: 'These codes are defined by the gateway. The HTTP column shows the typical status; an upstream status or a channel status-code mapping configured by an administrator may change the final HTTP status.',
          },
          { type: 'subheading', text: 'Request, policy and access' },
          {
            type: 'table',
            headers: ['Code', 'HTTP', 'Meaning', 'Action'],
            rows: [
              ['invalid_request', '400', 'Request body, parameters or format failed validation', 'Fix the JSON body, model name and required fields'],
              ['sensitive_words_detected', '400', 'Request was blocked by sensitive-word or policy filtering', 'Revise the prompt or check content policy settings'],
              ['request_rejected', '400', 'Rejected by a request plugin or policy rule', 'Review the prompt, parameters or plugin policy'],
              ['request_plugin_failed', '500', 'A request plugin failed while processing the request', 'Retry; if it persists, contact the administrator with the request ID'],
              ['response_rejected', '400', 'A streaming response was stopped by a response plugin', 'Check the response policy or plugin configuration'],
              ['access_denied', '403', 'Token IP allowlist, group, channel or model access denied', 'Check token limits, group access and IP allowlist'],
              ['prompt_blocked', '400', 'Prompt was blocked by an upstream safety filter', 'Change the prompt and retry'],
              ['violation_fee.grok.csam', 'upstream status', 'Grok safety termination that can trigger a violation fee', 'Do not retry; review the content policy and billing rules'],
            ],
          },
          { type: 'subheading', text: 'Quota, routing and channels' },
          {
            type: 'table',
            headers: ['Code', 'HTTP', 'Meaning', 'Action'],
            rows: [
              ['insufficient_user_quota', '403', 'Wallet or subscription quota is insufficient', 'Top up, check the subscription or adjust the quota limit'],
              ['pre_consume_token_quota_failed', '403', 'Token quota cannot cover the pre-consumed amount', 'Check the token quota or increase the token limit'],
              ['model_price_error', '400', 'Model price is missing or pricing parameters are invalid', 'Configure model pricing or contact the administrator'],
              ['model_not_found', '404 / 503', 'Model is not configured for the group, or no enabled channel serves it', 'Check the model name, group, channel status and model list'],
              ['get_channel_failed', '500', 'Gateway failed to obtain an available channel', 'Retry; inspect channel configuration and logs'],
              ['channel:no_available_key', '500', 'Channel has no available or enabled key', 'Check channel keys and key status'],
              ['channel:invalid_key', '500', 'Channel credential or authentication configuration is invalid', 'Fix the upstream credential or channel type'],
              ['channel:param_override_invalid', '500', 'Channel parameter override configuration is invalid', 'Fix the channel parameter override rules'],
              ['channel:header_override_invalid', '500', 'Channel header override configuration is invalid', 'Fix the channel header override rules'],
              ['channel:model_mapped_error', '500', 'Model mapping failed for the channel', 'Check the channel model mapping'],
              ['channel:aws_client_error', '500', 'AWS client initialization failed', 'Check the AWS channel, region and credentials'],
              ['channel:response_time_exceeded', '408', 'Upstream response time exceeded the configured threshold', 'Increase the threshold or inspect upstream latency'],
            ],
          },
          { type: 'subheading', text: 'Request conversion and upstream response' },
          {
            type: 'table',
            headers: ['Code', 'HTTP', 'Meaning', 'Action'],
            rows: [
              ['read_request_body_failed', '400 / 413', 'Request body could not be read or exceeds MAX_REQUEST_BODY_MB', 'Check the body and request size limit'],
              ['bad_request_body', '500', 'Request body could not be decoded for the upstream request', 'Check supported parameters and channel configuration'],
              ['convert_request_failed', '400 / 500', 'Protocol conversion of the request failed', 'Check fields supported by the model and endpoint'],
              ['json_marshal_failed', '500', 'Failed to encode the request JSON', 'Retry; contact the administrator if it persists'],
              ['invalid_api_type', '500', 'Channel API type or adaptor is unsupported', 'Fix the channel type or adaptor configuration'],
              ['gen_relay_info_failed', '500', 'Failed to build relay context for the request', 'Retry; contact the administrator if it persists'],
              ['count_token_failed', '500', 'Token counting failed before billing', 'Retry; check tokenizer and model configuration'],
              ['do_request_failed', '500 / 502', 'Network, dial or proxy request to the upstream failed', 'Retry; inspect channel network and proxy settings'],
              ['read_response_body_failed', '500', 'Failed to read the upstream response body', 'Retry; inspect the upstream service'],
              ['bad_response_status_code', 'upstream status', 'Upstream returned a non-2xx status and the body was not a recognized error shape', 'Inspect the upstream status and gateway error logs'],
              ['bad_response', '500 / upstream status', 'Upstream response was malformed or unexpected', 'Retry; inspect adaptor compatibility and upstream logs'],
              ['bad_response_body', '500', 'Upstream response body could not be parsed', 'Inspect upstream compatibility and response format'],
              ['empty_response', '500 / 502', 'Upstream ended the response without returning output', 'Retry; inspect upstream health and timeout settings'],
              ['aws_invoke_error', '500', 'AWS Bedrock invocation failed', 'Check the AWS channel, region, model and credentials'],
            ],
          },
          { type: 'subheading', text: 'Storage and internal' },
          {
            type: 'table',
            headers: ['Code', 'HTTP', 'Meaning', 'Action'],
            rows: [
              ['query_data_error', '500', 'Database query failed', 'Retry later; inspect database and server logs'],
              ['update_data_error', '500', 'Database update or settlement failed', 'Retry later; inspect database and server logs'],
            ],
          },
        ],
      },
      {
        id: 'task-catalog',
        title: 'Normalized task error catalog',
        blocks: [
          {
            type: 'paragraph',
            text: 'Task submission errors and task failure reasons are normalized into stable `task.failed.*` codes by the gateway error normalizer. Normalization is enabled by default (`error_normalization.enabled`) and is managed in Console → Error Rules.',
          },
          {
            type: 'list',
            items: [
              'Rules match by scope (`global`, `channel_type`, `channel`, `plugin`, `model`) and matcher (`code`, `status`, `keyword`, `regex`). The lowest priority value wins, then the more specific scope, then the rule ID.',
              'Built-in fallbacks classify unmatched failures by keywords and HTTP status: `400/422` → `task.failed.invalid_input`, `401/403` → `task.failed.auth`, `402` → `task.failed.insufficient_quota`, `408/504/524` → `task.failed.timeout`, `429` → `task.failed.rate_limited`, `5xx` → `task.failed.provider_unavailable`, otherwise `task.failed.unknown`.',
              'Task submission errors return the normalized `code` and localized `message` in the task error body. Task status responses expose the localized failure reason in `fail_reason`.',
              'Catalog messages are provided in `en`, `zh-CN`, `zh-TW`, `fr`, `ja`, `ru` and `vi`, selected from the user language setting or `Accept-Language`.',
            ],
          },
          { type: 'code', label: 'normalized task error', code: TASK_ERROR },
          { type: 'error_catalog' },
          {
            type: 'callout',
            tone: 'info',
            text: 'When error normalization is disabled, non-local task errors keep their original code and sanitized message. Enabling normalization is recommended for stable client handling and localized messages.',
          },
        ],
      },
      {
        id: 'task-plugin-errors',
        title: 'Task plugin and artifact errors',
        blocks: [
          {
            type: 'paragraph',
            text: 'Pinned task plugin routes and task protocol bridges sanitize host-level failures into stable codes. They use the task error body (`code`, `message`, `data`) unless the plugin renders its own native error.',
          },
          {
            type: 'table',
            headers: ['Code', 'HTTP', 'Meaning'],
            rows: [
              ['invalid_request', '400', 'Invalid task request parameters or body'],
              ['authentication_error', '401', 'Missing or invalid API key or task authentication'],
              ['permission_denied', '403', 'Token, user or group cannot access this task route'],
              ['task_not_found', '404', 'Task does not exist or does not belong to the caller'],
              ['request_conflict', '409', 'Task state conflict or duplicate request'],
              ['rate_limit_exceeded', '429', 'Task rate limit exceeded; retry after backoff'],
              ['server_error', '5xx', 'Host or plugin task failure'],
              ['task_protocol_error', '500', 'Task protocol bridge failed'],
              ['task_protocol_not_available', '501', 'Task protocol bridge is not available for this model'],
              ['not_found', '404', 'Responses-style response ID was not found'],
            ],
          },
          {
            type: 'paragraph',
            text: 'Task artifact endpoints (`/v1/tasks/:key/artifacts...`, `/v1/videos/:task_id/content`) return `{"error": {"message", "type", "code"}}` on relay routes and `{"success": false, "code", "message"}` on `/api/` console routes. Artifact codes include `artifact_not_found` (404), `artifact_not_ready` (409), `artifact_upstream_error` (502), `artifact_upstream_timeout` (504), `artifact_upstream_auth_failed` (502), `artifact_upstream_busy` (503), `artifact_internal_error` (500), `artifact_url_error` (500), `artifact_plugin_unavailable` (503) and `artifact_plugin_error` (500).',
          },
        ],
      },
      {
        id: 'handling',
        title: 'Handling and troubleshooting',
        blocks: [
          {
            type: 'list',
            items: [
              '**Retry** only after `408`, `429` or `5xx` responses, or when a normalized task code has `retryable: true`. Use exponential backoff with jitter.',
              '**Do not retry** `400`, `401`, `403`, `404`, `409` or `422` without changing the request; `violation_fee.grok.csam` is also non-retryable.',
              '**Attach the request ID** from the `X-Oneapi-Request-Id` header or the message suffix when contacting the administrator.',
              '**Authentication failures**: check the key header (`Authorization: Bearer`, `x-api-key` or `x-goog-api-key`), token expiry, IP allowlist, token group, usable groups and model limits.',
              '**No channel or model errors**: confirm the model is configured for the request group, at least one channel is enabled and serving it, and model pricing exists.',
              '**Charges**: failed requests release pre-consumed quota; asynchronous tasks settle or refund when they finish or fail. Violation-fee errors are the exception and may be charged according to channel policy.',
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            text: 'Do not parse free-form error messages as the primary contract. Branch on HTTP status and `code`; messages are localized and may include request IDs or provider details.',
          },
        ],
      },
    ],
  },
]

const zh: DocPage[] = [
  {
    slug: 'api/errors',
    group: 'api',
    title: '错误响应与错误码',
    description:
      '当前部署的网关错误结构、内置错误码、任务错误归一化目录与排查说明。',
    sections: [
      {
        id: 'envelope',
        title: '错误响应结构',
        blocks: [
          {
            type: 'paragraph',
            text: '所有转发接口都会返回机器可读的 `code` 和人类可读的 `message`。网关自身生成的错误使用 `type: "new_api_error"`，并在消息中附带请求 ID。上游错误在可以识别时会保留原始 `type` 与 `code` 透传，同时隐藏敏感的上游地址。',
          },
          { type: 'code', label: '网关错误 JSON', code: ERROR_ENVELOPE },
          {
            type: 'list',
            items: [
              '**message**：本地化后的错误描述。网关生成的错误会追加 `(request id: <id>)`。',
              '**type**：网关错误通常为 `new_api_error`；上游提供商可能返回自己的类型，例如 `invalid_request_error`。',
              '**param**：已知出错参数时返回；中间件阶段可能为空字符串或不返回该字段。',
              '**code**：用于程序分支判断的稳定错误码。网关定义的内置错误码见下文；上游错误可能返回提供商自己的错误码。',
              '**X-Oneapi-Request-Id**：响应头中的请求 ID。联系管理员或在服务端日志中查询问题时请提供该值。',
            ],
          },
          {
            type: 'callout',
            tone: 'info',
            text: '网关内置错误消息优先使用用户设置的语言，其次读取 `Accept-Language`（支持 `en`、`zh-CN`、`zh-TW`）。任务错误归一化目录额外支持 `fr`、`ja`、`ru`、`vi`。',
          },
        ],
      },
      {
        id: 'protocols',
        title: '不同协议的异常返回格式',
        blocks: [
          {
            type: 'paragraph',
            text: '错误响应体取决于接口协议。HTTP 状态码始终是判断成功或失败的依据，客户端应先检查状态码，再按协议读取错误体。',
          },
          {
            type: 'table',
            headers: ['接口', '错误响应体'],
            rows: [
              [
                'OpenAI Chat / Responses / Embeddings / Images / Video / Rerank / Gemini 兼容 `/v1beta` 路由',
                '`{"error": {"message": "...", "type": "new_api_error", "param": "", "code": "..."}}`',
              ],
              [
                'Anthropic Messages（`/v1/messages`）',
                '`{"type": "error", "error": {"type": "...", "message": "..."}}`',
              ],
              [
                '响应头已发送后的流式错误',
                'OpenAI 兼容：输出 `data: {"error": {...}}` 后再输出 `data: [DONE]`；Anthropic：输出 `event: error`，数据为 `{"type": "error", "error": {...}}`',
              ],
              [
                '任务接口（`/v1/tasks/:key`、原生任务路由、`/v1/videos`）',
                '`{"code": "...", "message": "...", "data": null}`',
              ],
              [
                '固定任务插件路由',
                '宿主兜底返回脱敏后的任务错误体与任务错误码；插件也可以通过 `native.error` 钩子渲染自己的供应商原生错误体。',
              ],
              [
                'Responses WebSocket',
                '`{"type": "error", "status": 503, "event_id": "...", "stream_id": "...", "error": {...}}`',
              ],
              [
                'Realtime WebSocket',
                '`{"event_id": "...", "type": "error", "error": {...}}`',
              ],
            ],
          },
          { type: 'code', label: 'Anthropic JSON', code: CLAUDE_ERROR },
          { type: 'code', label: '流式错误', code: STREAM_ERROR },
          { type: 'code', label: '任务错误', code: TASK_ERROR },
          { type: 'code', label: 'Responses WebSocket 错误', code: WEBSOCKET_ERROR },
        ],
      },
      {
        id: 'gateway-codes',
        title: '网关内置错误码',
        blocks: [
          {
            type: 'paragraph',
            text: '以下错误码由网关定义。HTTP 列给出典型状态码；上游返回的状态码或管理员配置的渠道状态码映射可能改变最终 HTTP 状态码。',
          },
          { type: 'subheading', text: '请求、策略与访问权限' },
          {
            type: 'table',
            headers: ['错误码', 'HTTP', '含义', '处理建议'],
            rows: [
              ['invalid_request', '400', '请求体、参数或格式校验失败', '检查 JSON 请求体、模型名和必填字段'],
              ['sensitive_words_detected', '400', '请求被敏感词或内容策略过滤拦截', '调整提示词或检查内容策略配置'],
              ['request_rejected', '400', '被请求插件或策略规则拒绝', '检查提示词、参数或插件策略'],
              ['request_plugin_failed', '500', '请求插件处理请求时失败', '重试；持续失败时携带请求 ID 联系管理员'],
              ['response_rejected', '400', '流式响应被响应插件中止', '检查响应策略或插件配置'],
              ['access_denied', '403', '令牌 IP 白名单、分组、渠道或模型访问被拒绝', '检查令牌限制、分组权限与 IP 白名单'],
              ['prompt_blocked', '400', '提示词被上游安全过滤拦截', '修改提示词后重试'],
              ['violation_fee.grok.csam', '上游状态码', 'Grok 安全策略终止，可能产生违规费用', '不要重试；查看内容策略与计费规则'],
            ],
          },
          { type: 'subheading', text: '额度、路由与渠道' },
          {
            type: 'table',
            headers: ['错误码', 'HTTP', '含义', '处理建议'],
            rows: [
              ['insufficient_user_quota', '403', '钱包或订阅额度不足', '充值、检查订阅或调整额度上限'],
              ['pre_consume_token_quota_failed', '403', '令牌额度不足以预扣本次请求', '检查令牌额度或提高令牌上限'],
              ['model_price_error', '400', '模型价格未配置或计费参数无效', '配置模型定价或联系管理员'],
              ['model_not_found', '404 / 503', '分组未配置该模型，或没有已启用渠道服务该模型', '检查模型名、分组、渠道状态和模型列表'],
              ['get_channel_failed', '500', '网关获取可用渠道失败', '重试；检查渠道配置与日志'],
              ['channel:no_available_key', '500', '渠道没有可用或已启用的 Key', '检查渠道 Key 与 Key 状态'],
              ['channel:invalid_key', '500', '渠道凭据或鉴权配置无效', '修正上游凭据或渠道类型配置'],
              ['channel:param_override_invalid', '500', '渠道参数覆盖配置无效', '修正渠道参数覆盖规则'],
              ['channel:header_override_invalid', '500', '渠道请求头覆盖配置无效', '修正渠道请求头覆盖规则'],
              ['channel:model_mapped_error', '500', '渠道模型映射失败', '检查渠道的模型映射配置'],
              ['channel:aws_client_error', '500', 'AWS 客户端初始化失败', '检查 AWS 渠道、区域和凭据'],
              ['channel:response_time_exceeded', '408', '上游响应时间超过配置阈值', '提高阈值或检查上游延迟'],
            ],
          },
          { type: 'subheading', text: '请求转换与上游响应' },
          {
            type: 'table',
            headers: ['错误码', 'HTTP', '含义', '处理建议'],
            rows: [
              ['read_request_body_failed', '400 / 413', '读取请求体失败或请求体超过 MAX_REQUEST_BODY_MB', '检查请求体和大小限制'],
              ['bad_request_body', '500', '无法为上游请求解析请求体', '检查模型支持的参数和渠道配置'],
              ['convert_request_failed', '400 / 500', '请求协议转换失败', '检查模型和接口支持的字段'],
              ['json_marshal_failed', '500', '请求 JSON 编码失败', '重试；持续失败时联系管理员'],
              ['invalid_api_type', '500', '渠道 API 类型或适配器不受支持', '修正渠道类型或适配器配置'],
              ['gen_relay_info_failed', '500', '构建转发上下文失败', '重试；持续失败时联系管理员'],
              ['count_token_failed', '500', '计费前 Token 计数失败', '重试；检查分词器和模型配置'],
              ['do_request_failed', '500 / 502', '向上游发送请求时发生网络、拨号或代理错误', '重试；检查渠道网络和代理设置'],
              ['read_response_body_failed', '500', '读取上游响应体失败', '重试；检查上游服务状态'],
              ['bad_response_status_code', '上游状态码', '上游返回非 2xx 状态且响应体不是可识别的错误结构', '检查上游状态与网关错误日志'],
              ['bad_response', '500 / 上游状态码', '上游响应格式异常或不符合预期', '重试；检查适配器兼容性与上游日志'],
              ['bad_response_body', '500', '上游响应体解析失败', '检查上游兼容性与响应格式'],
              ['empty_response', '500 / 502', '上游结束响应但未返回任何内容', '重试；检查上游健康状态与超时配置'],
              ['aws_invoke_error', '500', 'AWS Bedrock 调用失败', '检查 AWS 渠道、区域、模型与凭据'],
            ],
          },
          { type: 'subheading', text: '存储与内部错误' },
          {
            type: 'table',
            headers: ['错误码', 'HTTP', '含义', '处理建议'],
            rows: [
              ['query_data_error', '500', '数据库查询失败', '稍后重试；检查数据库和服务端日志'],
              ['update_data_error', '500', '数据库更新或结算失败', '稍后重试；检查数据库和服务端日志'],
            ],
          },
        ],
      },
      {
        id: 'task-catalog',
        title: '任务错误归一化目录',
        blocks: [
          {
            type: 'paragraph',
            text: '任务提交错误和任务失败原因会被网关错误归一化器映射为稳定的 `task.failed.*` 错误码。错误归一化默认开启（`error_normalization.enabled`），在「控制台 → 错误规则」中管理。',
          },
          {
            type: 'list',
            items: [
              '规则按作用域（`global`、`channel_type`、`channel`、`plugin`、`model`）和匹配方式（`code`、`status`、`keyword`、`regex`）匹配。优先级数值越小越先命中，其次作用域越具体越优先，最后按规则 ID 排序。',
              '内置兜底规则根据关键词和 HTTP 状态码归类：`400/422` → `task.failed.invalid_input`，`401/403` → `task.failed.auth`，`402` → `task.failed.insufficient_quota`，`408/504/524` → `task.failed.timeout`，`429` → `task.failed.rate_limited`，`5xx` → `task.failed.provider_unavailable`，其余为 `task.failed.unknown`。',
              '任务提交错误会在任务错误体中返回归一化后的 `code` 和本地化 `message`。任务状态接口通过 `fail_reason` 返回本地化的失败原因。',
              '目录消息支持 `en`、`zh-CN`、`zh-TW`、`fr`、`ja`、`ru`、`vi`，根据用户语言设置或 `Accept-Language` 选择。',
            ],
          },
          { type: 'code', label: '归一化任务错误', code: TASK_ERROR },
          { type: 'error_catalog' },
          {
            type: 'callout',
            tone: 'info',
            text: '关闭错误归一化时，非本地任务错误会保留原始错误码与脱敏后的消息。建议开启归一化，便于客户端稳定处理并返回本地化信息。',
          },
        ],
      },
      {
        id: 'task-plugin-errors',
        title: '任务插件与产物错误',
        blocks: [
          {
            type: 'paragraph',
            text: '固定任务插件路由和任务协议桥接会把宿主层错误脱敏为标准错误码。除非插件自行渲染原生错误，否则返回任务错误体（`code`、`message`、`data`）。',
          },
          {
            type: 'table',
            headers: ['错误码', 'HTTP', '含义'],
            rows: [
              ['invalid_request', '400', '任务请求参数或请求体无效'],
              ['authentication_error', '401', 'API Key 缺失、无效或任务鉴权失败'],
              ['permission_denied', '403', '令牌、用户或分组无权访问该任务路由'],
              ['task_not_found', '404', '任务不存在或不属于当前调用方'],
              ['request_conflict', '409', '任务状态冲突或重复请求'],
              ['rate_limit_exceeded', '429', '任务请求触发限流；退避后重试'],
              ['server_error', '5xx', '宿主或插件任务执行失败'],
              ['task_protocol_error', '500', '任务协议桥接失败'],
              ['task_protocol_not_available', '501', '当前模型不支持该任务协议桥接'],
              ['not_found', '404', '未找到 Responses 风格的响应 ID'],
            ],
          },
          {
            type: 'paragraph',
            text: '任务产物接口（`/v1/tasks/:key/artifacts...`、`/v1/videos/:task_id/content`）在转发路由返回 `{"error": {"message", "type", "code"}}`，在 `/api/` 控制台路由返回 `{"success": false, "code", "message"}`。产物错误码包括 `artifact_not_found`（404）、`artifact_not_ready`（409）、`artifact_upstream_error`（502）、`artifact_upstream_timeout`（504）、`artifact_upstream_auth_failed`（502）、`artifact_upstream_busy`（503）、`artifact_internal_error`（500）、`artifact_url_error`（500）、`artifact_plugin_unavailable`（503）和 `artifact_plugin_error`（500）。',
          },
        ],
      },
      {
        id: 'handling',
        title: '重试与排查建议',
        blocks: [
          {
            type: 'list',
            items: [
              '仅在返回 `408`、`429`、`5xx`，或归一化任务错误码的 `retryable: true` 时重试。建议使用带随机抖动的指数退避。',
              '`400`、`401`、`403`、`404`、`409`、`422` 在修改请求前不要重试；`violation_fee.grok.csam` 同样不应重试。',
              '联系管理员时请提供 `X-Oneapi-Request-Id` 响应头或消息末尾的请求 ID。',
              '鉴权失败时检查密钥请求头（`Authorization: Bearer`、`x-api-key` 或 `x-goog-api-key`）、令牌过期时间、IP 白名单、令牌分组、可用分组和模型限制。',
              '无渠道或模型错误时确认该模型已对请求分组配置、至少一个渠道已启用并服务该模型，且模型已配置价格。',
              '失败请求会释放预扣额度；异步任务在完成或失败时结算或退款。违规费用错误例外，可能按渠道策略扣费。',
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            text: '不要将自由文本错误消息作为主要判断依据。请按 HTTP 状态码和 `code` 分支处理；错误消息会本地化，并可能包含请求 ID 或上游详情。',
          },
        ],
      },
    ],
  },
]

const zhTW: DocPage[] = [
  {
    slug: 'api/errors',
    group: 'api',
    title: '錯誤回應與錯誤碼',
    description:
      '目前部署的閘道錯誤結構、內建錯誤碼、任務錯誤正規化目錄與排查說明。',
    sections: [
      {
        id: 'envelope',
        title: '錯誤回應結構',
        blocks: [
          {
            type: 'paragraph',
            text: '所有轉發介面都會回傳機器可讀的 `code` 與人類可讀的 `message`。閘道自行產生的錯誤使用 `type: "new_api_error"`，並在訊息中附帶請求 ID。上游錯誤在可識別時會保留原始 `type` 與 `code` 透傳，同時隱藏敏感的上游位址。',
          },
          { type: 'code', label: '閘道錯誤 JSON', code: ERROR_ENVELOPE },
          {
            type: 'list',
            items: [
              '**message**：本地化後的錯誤描述。閘道錯誤會附加 `(request id: <id>)`。',
              '**type**：閘道錯誤通常為 `new_api_error`；上游供應商可能回傳自己的類型，例如 `invalid_request_error`。',
              '**param**：已知出錯參數時回傳；中介層階段可能為空字串或不回傳該欄位。',
              '**code**：供程式分支判斷的穩定錯誤碼。閘道定義的內建錯誤碼見下文；上游錯誤可能回傳供應商自己的錯誤碼。',
              '**X-Oneapi-Request-Id**：回應標頭中的請求 ID。聯絡管理員或在伺服器日誌查詢問題時請提供此值。',
            ],
          },
          {
            type: 'callout',
            tone: 'info',
            text: '閘道內建錯誤訊息優先使用使用者設定的語言，其次讀取 `Accept-Language`（支援 `en`、`zh-CN`、`zh-TW`）。任務錯誤正規化目錄另外支援 `fr`、`ja`、`ru`、`vi`。',
          },
        ],
      },
      {
        id: 'protocols',
        title: '不同協定的異常回傳格式',
        blocks: [
          {
            type: 'paragraph',
            text: '錯誤回應內容取決於介面協定。HTTP 狀態碼始終是判斷成功或失敗的依據，用戶端應先檢查狀態碼，再依協定讀取錯誤內容。',
          },
          {
            type: 'table',
            headers: ['介面', '錯誤回應內容'],
            rows: [
              [
                'OpenAI Chat / Responses / Embeddings / Images / Video / Rerank / Gemini 相容 `/v1beta` 路由',
                '`{"error": {"message": "...", "type": "new_api_error", "param": "", "code": "..."}}`',
              ],
              [
                'Anthropic Messages（`/v1/messages`）',
                '`{"type": "error", "error": {"type": "...", "message": "..."}}`',
              ],
              [
                '回應標頭已送出後的串流錯誤',
                'OpenAI 相容：輸出 `data: {"error": {...}}` 後再輸出 `data: [DONE]`；Anthropic：輸出 `event: error`，資料為 `{"type": "error", "error": {...}}`',
              ],
              [
                '任務介面（`/v1/tasks/:key`、原生任務路由、`/v1/videos`）',
                '`{"code": "...", "message": "...", "data": null}`',
              ],
              [
                '固定任務外掛路由',
                '宿主保底回傳脫敏後的任務錯誤內容與任務錯誤碼；外掛也可透過 `native.error` 鉤子渲染自己的供應商原生錯誤內容。',
              ],
              [
                'Responses WebSocket',
                '`{"type": "error", "status": 503, "event_id": "...", "stream_id": "...", "error": {...}}`',
              ],
              [
                'Realtime WebSocket',
                '`{"event_id": "...", "type": "error", "error": {...}}`',
              ],
            ],
          },
          { type: 'code', label: 'Anthropic JSON', code: CLAUDE_ERROR },
          { type: 'code', label: '串流錯誤', code: STREAM_ERROR },
          { type: 'code', label: '任務錯誤', code: TASK_ERROR },
          { type: 'code', label: 'Responses WebSocket 錯誤', code: WEBSOCKET_ERROR },
        ],
      },
      {
        id: 'gateway-codes',
        title: '閘道內建錯誤碼',
        blocks: [
          {
            type: 'paragraph',
            text: '以下錯誤碼由閘道定義。HTTP 欄位提供典型狀態碼；上游回傳的狀態碼或管理員設定的渠道狀態碼對應可能改變最終 HTTP 狀態碼。',
          },
          { type: 'subheading', text: '請求、策略與存取權限' },
          {
            type: 'table',
            headers: ['錯誤碼', 'HTTP', '含義', '處理建議'],
            rows: [
              ['invalid_request', '400', '請求內容、參數或格式驗證失敗', '檢查 JSON 請求內容、模型名稱與必填欄位'],
              ['sensitive_words_detected', '400', '請求被敏感詞或內容策略過濾攔截', '調整提示詞或檢查內容策略設定'],
              ['request_rejected', '400', '被請求外掛或策略規則拒絕', '檢查提示詞、參數或外掛策略'],
              ['request_plugin_failed', '500', '請求外掛處理請求時失敗', '重試；持續失敗時附帶請求 ID 聯絡管理員'],
              ['response_rejected', '400', '串流回應被回應外掛中止', '檢查回應策略或外掛設定'],
              ['access_denied', '403', '權杖 IP 白名單、分組、渠道或模型存取被拒絕', '檢查權杖限制、分組權限與 IP 白名單'],
              ['prompt_blocked', '400', '提示詞被上游安全過濾攔截', '修改提示詞後重試'],
              ['violation_fee.grok.csam', '上游狀態碼', 'Grok 安全策略終止，可能產生違規費用', '不要重試；查看內容策略與計費規則'],
            ],
          },
          { type: 'subheading', text: '額度、路由與渠道' },
          {
            type: 'table',
            headers: ['錯誤碼', 'HTTP', '含義', '處理建議'],
            rows: [
              ['insufficient_user_quota', '403', '錢包或訂閱額度不足', '儲值、檢查訂閱或調整額度上限'],
              ['pre_consume_token_quota_failed', '403', '權杖額度不足以預扣本次請求', '檢查權杖額度或提高權杖上限'],
              ['model_price_error', '400', '模型價格未設定或計費參數無效', '設定模型定價或聯絡管理員'],
              ['model_not_found', '404 / 503', '分組未設定該模型，或沒有已啟用渠道服務該模型', '檢查模型名稱、分組、渠道狀態與模型清單'],
              ['get_channel_failed', '500', '閘道取得可用渠道失敗', '重試；檢查渠道設定與日誌'],
              ['channel:no_available_key', '500', '渠道沒有可用或已啟用的 Key', '檢查渠道 Key 與 Key 狀態'],
              ['channel:invalid_key', '500', '渠道憑證或驗證設定無效', '修正上游憑證或渠道類型設定'],
              ['channel:param_override_invalid', '500', '渠道參數覆寫設定無效', '修正渠道參數覆寫規則'],
              ['channel:header_override_invalid', '500', '渠道請求標頭覆寫設定無效', '修正渠道請求標頭覆寫規則'],
              ['channel:model_mapped_error', '500', '渠道模型對應失敗', '檢查渠道的模型對應設定'],
              ['channel:aws_client_error', '500', 'AWS 用戶端初始化失敗', '檢查 AWS 渠道、區域與憑證'],
              ['channel:response_time_exceeded', '408', '上游回應時間超過設定門檻', '提高門檻或檢查上游延遲'],
            ],
          },
          { type: 'subheading', text: '請求轉換與上游回應' },
          {
            type: 'table',
            headers: ['錯誤碼', 'HTTP', '含義', '處理建議'],
            rows: [
              ['read_request_body_failed', '400 / 413', '讀取請求內容失敗或超過 MAX_REQUEST_BODY_MB', '檢查請求內容與大小限制'],
              ['bad_request_body', '500', '無法為上游請求解析請求內容', '檢查模型支援的參數與渠道設定'],
              ['convert_request_failed', '400 / 500', '請求協定轉換失敗', '檢查模型與介面支援的欄位'],
              ['json_marshal_failed', '500', '請求 JSON 編碼失敗', '重試；持續失敗時聯絡管理員'],
              ['invalid_api_type', '500', '渠道 API 類型或轉接器不受支援', '修正渠道類型或轉接器設定'],
              ['gen_relay_info_failed', '500', '建構轉發上下文失敗', '重試；持續失敗時聯絡管理員'],
              ['count_token_failed', '500', '計費前 Token 計數失敗', '重試；檢查分詞器與模型設定'],
              ['do_request_failed', '500 / 502', '向上游送出請求時發生網路、撥號或代理錯誤', '重試；檢查渠道網路與代理設定'],
              ['read_response_body_failed', '500', '讀取上游回應內容失敗', '重試；檢查上游服務狀態'],
              ['bad_response_status_code', '上游狀態碼', '上游回傳非 2xx 狀態且回應內容不是可識別的錯誤結構', '檢查上游狀態與閘道錯誤日誌'],
              ['bad_response', '500 / 上游狀態碼', '上游回應格式異常或不符合預期', '重試；檢查轉接器相容性與上游日誌'],
              ['bad_response_body', '500', '上游回應內容解析失敗', '檢查上游相容性與回應格式'],
              ['empty_response', '500 / 502', '上游結束回應但未回傳任何內容', '重試；檢查上游健康狀態與逾時設定'],
              ['aws_invoke_error', '500', 'AWS Bedrock 呼叫失敗', '檢查 AWS 渠道、區域、模型與憑證'],
            ],
          },
          { type: 'subheading', text: '儲存與內部錯誤' },
          {
            type: 'table',
            headers: ['錯誤碼', 'HTTP', '含義', '處理建議'],
            rows: [
              ['query_data_error', '500', '資料庫查詢失敗', '稍後重試；檢查資料庫與伺服器日誌'],
              ['update_data_error', '500', '資料庫更新或結算失敗', '稍後重試；檢查資料庫與伺服器日誌'],
            ],
          },
        ],
      },
      {
        id: 'task-catalog',
        title: '任務錯誤正規化目錄',
        blocks: [
          {
            type: 'paragraph',
            text: '任務提交錯誤與任務失敗原因會被閘道錯誤正規化器對應為穩定的 `task.failed.*` 錯誤碼。錯誤正規化預設開啟（`error_normalization.enabled`），在「控制台 → 錯誤規則」中管理。',
          },
          {
            type: 'list',
            items: [
              '規則依作用域（`global`、`channel_type`、`channel`、`plugin`、`model`）與比對方式（`code`、`status`、`keyword`、`regex`）比對。優先級數值越小越先命中，其次作用域越具體越優先，最後依規則 ID 排序。',
              '內建保底規則依關鍵詞與 HTTP 狀態碼歸類：`400/422` → `task.failed.invalid_input`，`401/403` → `task.failed.auth`，`402` → `task.failed.insufficient_quota`，`408/504/524` → `task.failed.timeout`，`429` → `task.failed.rate_limited`，`5xx` → `task.failed.provider_unavailable`，其餘為 `task.failed.unknown`。',
              '任務提交錯誤會在任務錯誤內容中回傳正規化後的 `code` 與本地化 `message`。任務狀態介面透過 `fail_reason` 回傳本地化的失敗原因。',
              '目錄訊息支援 `en`、`zh-CN`、`zh-TW`、`fr`、`ja`、`ru`、`vi`，依使用者語言設定或 `Accept-Language` 選擇。',
            ],
          },
          { type: 'code', label: '正規化任務錯誤', code: TASK_ERROR },
          { type: 'error_catalog' },
          {
            type: 'callout',
            tone: 'info',
            text: '關閉錯誤正規化時，非本地任務錯誤會保留原始錯誤碼與脫敏後的訊息。建議開啟正規化，便於用戶端穩定處理並回傳本地化資訊。',
          },
        ],
      },
      {
        id: 'task-plugin-errors',
        title: '任務外掛與產物錯誤',
        blocks: [
          {
            type: 'paragraph',
            text: '固定任務外掛路由與任務協定橋接會將宿主層錯誤脫敏為標準錯誤碼。除非外掛自行渲染原生錯誤，否則回傳任務錯誤內容（`code`、`message`、`data`）。',
          },
          {
            type: 'table',
            headers: ['錯誤碼', 'HTTP', '含義'],
            rows: [
              ['invalid_request', '400', '任務請求參數或內容無效'],
              ['authentication_error', '401', 'API Key 缺少、無效或任務驗證失敗'],
              ['permission_denied', '403', '權杖、使用者或分組無權存取該任務路由'],
              ['task_not_found', '404', '任務不存在或不屬於目前呼叫方'],
              ['request_conflict', '409', '任務狀態衝突或重複請求'],
              ['rate_limit_exceeded', '429', '任務請求觸發限流；退避後重試'],
              ['server_error', '5xx', '宿主或外掛任務執行失敗'],
              ['task_protocol_error', '500', '任務協定橋接失敗'],
              ['task_protocol_not_available', '501', '目前模型不支援該任務協定橋接'],
              ['not_found', '404', '找不到 Responses 風格的回應 ID'],
            ],
          },
          {
            type: 'paragraph',
            text: '任務產物介面（`/v1/tasks/:key/artifacts...`、`/v1/videos/:task_id/content`）在轉發路由回傳 `{"error": {"message", "type", "code"}}`，在 `/api/` 控制台路由回傳 `{"success": false, "code", "message"}`。產物錯誤碼包括 `artifact_not_found`（404）、`artifact_not_ready`（409）、`artifact_upstream_error`（502）、`artifact_upstream_timeout`（504）、`artifact_upstream_auth_failed`（502）、`artifact_upstream_busy`（503）、`artifact_internal_error`（500）、`artifact_url_error`（500）、`artifact_plugin_unavailable`（503）與 `artifact_plugin_error`（500）。',
          },
        ],
      },
      {
        id: 'handling',
        title: '重試與排查建議',
        blocks: [
          {
            type: 'list',
            items: [
              '僅在回傳 `408`、`429`、`5xx`，或正規化任務錯誤碼的 `retryable: true` 時重試。建議使用帶隨機抖動的指數退避。',
              '`400`、`401`、`403`、`404`、`409`、`422` 在修改請求前不要重試；`violation_fee.grok.csam` 同樣不應重試。',
              '聯絡管理員時請提供 `X-Oneapi-Request-Id` 回應標頭或訊息末尾的請求 ID。',
              '驗證失敗時檢查金鑰請求標頭（`Authorization: Bearer`、`x-api-key` 或 `x-goog-api-key`）、權杖到期時間、IP 白名單、權杖分組、可用分組與模型限制。',
              '無渠道或模型錯誤時確認該模型已對請求分組設定、至少一個渠道已啟用並服務該模型，且模型已設定價格。',
              '失敗請求會釋放預扣額度；非同步任務在完成或失敗時結算或退款。違規費用錯誤例外，可能依渠道策略扣費。',
            ],
          },
          {
            type: 'callout',
            tone: 'warning',
            text: '不要將自由文字錯誤訊息作為主要判斷依據。請依 HTTP 狀態碼與 `code` 分支處理；錯誤訊息會本地化，並可能包含請求 ID 或上游詳情。',
          },
        ],
      },
    ],
  },
]

export const errorDocPages: Record<DocsLocale, DocPage[]> = {
  en,
  'zh-CN': zh,
  'zh-TW': zhTW,
}

type FallbackErrorDefinition = {
  code: string
  category: string
  retryable: boolean
  http_status: number
  messages: Record<string, string>
}

const FALLBACK_ERROR_CATALOG: FallbackErrorDefinition[] = [
  {
    code: 'task.failed.content_policy',
    category: 'content',
    retryable: false,
    http_status: 400,
    messages: {
      en: 'The task was rejected because its content does not meet the safety policy.',
      'zh-CN': '任务因内容不符合安全规范被拒绝。',
      'zh-TW': '任務因內容不符合安全規範被拒絕。',
      fr: 'La tâche a été refusée car son contenu ne respecte pas la politique de sécurité.',
      ja: 'タスクはコンテンツが安全ポリシーに違反しているため拒否されました。',
      ru: 'Задача отклонена, так как её содержимое не соответствует правилам безопасности.',
      vi: 'Tác vụ bị từ chối vì nội dung không đáp ứng chính sách an toàn.',
    },
  },
  {
    code: 'task.failed.invalid_input',
    category: 'input',
    retryable: false,
    http_status: 400,
    messages: {
      en: 'The task request contains invalid or unsupported parameters.',
      'zh-CN': '任务请求包含无效或不支持的参数。',
      'zh-TW': '任務請求包含無效或不支援的參數。',
      fr: 'La demande de tâche contient des paramètres invalides ou non pris en charge.',
      ja: 'タスクリクエストに無効または未対応のパラメータが含まれています。',
      ru: 'Запрос задачи содержит недопустимые или неподдерживаемые параметры.',
      vi: 'Yêu cầu tác vụ chứa tham số không hợp lệ hoặc không được hỗ trợ.',
    },
  },
  {
    code: 'task.failed.insufficient_quota',
    category: 'quota',
    retryable: true,
    http_status: 402,
    messages: {
      en: 'The upstream channel has insufficient quota or credits. Please try again later.',
      'zh-CN': '上游渠道额度或积分不足，请稍后重试。',
      'zh-TW': '上游渠道額度或積分不足，請稍後重試。',
      fr: "Le canal amont n'a pas de quota ou de crédits suffisants. Veuillez réessayer plus tard.",
      ja: '上流チャネルの残高またはクレジットが不足しています。後でもう一度お試しください。',
      ru: 'На вышестоящем канале недостаточно квоты или средств. Повторите попытку позже.',
      vi: 'Kênh thượng nguồn không đủ hạn mức hoặc tín dụng. Vui lòng thử lại sau.',
    },
  },
  {
    code: 'task.failed.rate_limited',
    category: 'rate_limit',
    retryable: true,
    http_status: 429,
    messages: {
      en: 'The upstream service is rate limited. Please try again later.',
      'zh-CN': '上游服务触发限流，请稍后重试。',
      'zh-TW': '上游服務觸發限流，請稍後重試。',
      fr: 'Le service amont limite le débit des requêtes. Veuillez réessayer plus tard.',
      ja: '上流サービスのレート制限に達しました。後でもう一度お試しください。',
      ru: 'Превышен лимит запросов вышестоящего сервиса. Повторите попытку позже.',
      vi: 'Dịch vụ thượng nguồn đang bị giới hạn tần suất. Vui lòng thử lại sau.',
    },
  },
  {
    code: 'task.failed.auth',
    category: 'auth',
    retryable: false,
    http_status: 401,
    messages: {
      en: 'The upstream channel authentication failed. Please contact the administrator.',
      'zh-CN': '上游渠道鉴权失败，请联系管理员。',
      'zh-TW': '上游渠道驗證失敗，請聯絡管理員。',
      fr: "L'authentification du canal amont a échoué. Veuillez contacter l'administrateur.",
      ja: '上流チャネルの認証に失敗しました。管理者にお問い合わせください。',
      ru: 'Ошибка аутентификации вышестоящего канала. Обратитесь к администратору.',
      vi: 'Xác thực kênh thượng nguồn thất bại. Vui lòng liên hệ quản trị viên.',
    },
  },
  {
    code: 'task.failed.provider_unavailable',
    category: 'upstream',
    retryable: true,
    http_status: 503,
    messages: {
      en: 'The upstream service is temporarily unavailable. Please try again later.',
      'zh-CN': '上游服务暂时不可用，请稍后重试。',
      'zh-TW': '上游服務暫時無法使用，請稍後重試。',
      fr: 'Le service amont est temporairement indisponible. Veuillez réessayer plus tard.',
      ja: '上流サービスは一時的に利用できません。後でもう一度お試しください。',
      ru: 'Вышестоящий сервис временно недоступен. Повторите попытку позже.',
      vi: 'Dịch vụ thượng nguồn tạm thời không khả dụng. Vui lòng thử lại sau.',
    },
  },
  {
    code: 'task.failed.timeout',
    category: 'timeout',
    retryable: true,
    http_status: 504,
    messages: {
      en: 'The task timed out while waiting for the upstream service.',
      'zh-CN': '任务等待上游服务超时。',
      'zh-TW': '任務等待上游服務逾時。',
      fr: "La tâche a expiré en attendant le service amont.",
      ja: '上流サービスを待機中にタスクがタイムアウトしました。',
      ru: 'Превышено время ожидания ответа вышестоящего сервиса.',
      vi: 'Tác vụ đã quá thời gian chờ dịch vụ thượng nguồn.',
    },
  },
  {
    code: 'task.failed.poll_failed',
    category: 'poll',
    retryable: true,
    http_status: 502,
    messages: {
      en: 'Failed to query the upstream task status',
      'zh-CN': '查询上游任务状态失败。',
      'zh-TW': '查詢上游任務狀態失敗。',
      fr: 'Échec de la vérification du statut de la tâche amont.',
      ja: '上流タスクの状態確認に失敗しました。',
      ru: 'Не удалось получить статус вышестоящей задачи.',
      vi: 'Không thể truy vấn trạng thái tác vụ thượng nguồn.',
    },
  },
  {
    code: 'task.failed.not_found',
    category: 'poll',
    retryable: false,
    http_status: 404,
    messages: {
      en: 'Upstream task not found',
      'zh-CN': '未找到上游任务。',
      'zh-TW': '找不到上游任務。',
      fr: 'Tâche amont introuvable.',
      ja: '上流タスクが見つかりません。',
      ru: 'Вышестоящая задача не найдена.',
      vi: 'Không tìm thấy tác vụ thượng nguồn.',
    },
  },
  {
    code: 'task.failed.cancelled',
    category: 'cancelled',
    retryable: false,
    http_status: 499,
    messages: {
      en: 'The task was cancelled.',
      'zh-CN': '任务已取消。',
      'zh-TW': '任務已取消。',
      fr: 'La tâche a été annulée.',
      ja: 'タスクはキャンセルされました。',
      ru: 'Задача была отменена.',
      vi: 'Tác vụ đã bị hủy.',
    },
  },
  {
    code: 'task.failed.unknown',
    category: 'unknown',
    retryable: false,
    http_status: 500,
    messages: {
      en: 'The task failed. Please contact the administrator with the request ID if the problem persists.',
      'zh-CN': '任务执行失败，如问题持续请联系管理员并提供请求 ID。',
      'zh-TW': '任務執行失敗，如問題持續請聯絡管理員並提供請求 ID。',
      fr: "La tâche a échoué. Si le problème persiste, contactez l'administrateur avec l'ID de requête.",
      ja: 'タスクに失敗しました。問題が続く場合はリクエスト ID を添えて管理者にお問い合わせください。',
      ru: 'Задача завершилась с ошибкой. Если проблема повторяется, обратитесь к администратору с ID запроса.',
      vi: 'Tác vụ thất bại. Nếu sự cố vẫn tiếp diễn, hãy liên hệ quản trị viên kèm mã yêu cầu.',
    },
  },
]

export function fallbackErrorCatalog(locale: Locale): DocErrorCatalogItem[] {
  return FALLBACK_ERROR_CATALOG.map((item) => ({
    code: item.code,
    category: item.category,
    retryable: item.retryable,
    http_status: item.http_status,
    message: item.messages[locale] ?? item.messages.en ?? '',
  }))
}
