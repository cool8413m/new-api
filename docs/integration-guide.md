# Agent 与开源合作方集成指南（E8）

本文说明如何把外部 Agent、OpenAI 兼容客户端和合作方任务插件接入本网关。控制台提供同名页面 `/console/integration`，可直接复制配置并下载插件模板与 SDK。

## 1. 接入前准备

1. 在控制台「令牌」中为每个 Agent 或应用创建独立 API Token，按需限制分组、模型和额度。
2. 确认网关公网地址，例如 `https://gateway.example.com`。生产环境请在系统设置中配置 `ServerAddress`，并确保反向代理正确传递 `Host`、`X-Forwarded-Proto`、`X-Forwarded-Host`。
3. 不要在代码仓库、日志或截图中保存真实 Token。控制台示例中的 `sk-your-new-api-token` 仅为占位符。

## 2. 兼容接口

| 能力 | 方法 | 路径 |
| --- | --- | --- |
| OpenAI Chat Completions | POST | `/v1/chat/completions` |
| OpenAI Responses | POST | `/v1/responses`（同时支持 `GET /v1/responses` WebSocket） |
| Anthropic Messages | POST | `/v1/messages` |
| OpenAI Embeddings | POST | `/v1/embeddings` |
| OpenAI Images | POST | `/v1/images/generations` |
| OpenAI Audio | POST | `/v1/audio/speech` |
| Rerank | POST | `/v1/rerank` |
| 模型列表 | GET | `/v1/models` |
| Gemini generateContent | POST | `/v1beta/models/:model:generateContent` |
| 任务插件通用提交 | POST | `/v1/tasks/:pluginKey` |
| 任务插件状态 | GET | `/v1/tasks/:taskId` |
| 任务插件产物 | GET | `/v1/tasks/:taskId/artifacts` |

管理接口（需要管理员登录）：

- `GET /api/custom/integration/overview`：返回当前识别到的公网地址、协议入口和 SDK 信息。
- `GET /api/custom/integration/plugin-template`：下载 `newapi-plugin-template.zip`。
- `GET /api/custom/integration/plugin-sdk`：下载 `newapi-plugin-sdk.zip`。

## 3. Agent 与客户端接入

### 3.1 OpenAI SDK（Python）

```python
from openai import OpenAI

client = OpenAI(
    base_url="https://gateway.example.com/v1",
    api_key="sk-your-new-api-token",
)

response = client.chat.completions.create(
    model="your-model-name",
    messages=[{"role": "user", "content": "Hello"}],
)
print(response.choices[0].message.content)
```

### 3.2 OpenAI SDK（Node.js）

```js
import OpenAI from 'openai'

const client = new OpenAI({
  baseURL: 'https://gateway.example.com/v1',
  apiKey: 'sk-your-new-api-token',
})

const response = await client.chat.completions.create({
  model: 'your-model-name',
  messages: [{ role: 'user', content: 'Hello' }],
})
console.log(response.choices[0].message.content)
```

### 3.3 Claude Code

```sh
export ANTHROPIC_BASE_URL="https://gateway.example.com"
export ANTHROPIC_AUTH_TOKEN="sk-your-new-api-token"
export ANTHROPIC_MODEL="your-model-name"
claude
```

### 3.4 Codex 与 Responses API

```sh
export OPENAI_BASE_URL="https://gateway.example.com/v1"
export OPENAI_API_KEY="sk-your-new-api-token"
# Responses API：https://gateway.example.com/v1/responses
```

支持 Responses API 的 Agent 可直接使用 `/v1/responses`；不支持时退回 `/v1/chat/completions`。

### 3.5 Cursor / Cline / Open WebUI / Dify 等

```text
Provider: OpenAI Compatible
Base URL: https://gateway.example.com/v1
API Key: sk-your-new-api-token
Models: https://gateway.example.com/v1/models
```

模型名称需与网关中已配置的模型或渠道模型一致；使用分组倍率、模型倍率、客户折扣和文件存储时，由网关统一处理。

### 3.6 cURL 验证

```sh
curl https://gateway.example.com/v1/chat/completions \
  -H "Authorization: Bearer sk-your-new-api-token" \
  -H "Content-Type: application/json" \
  -d '{"model":"your-model-name","messages":[{"role":"user","content":"Hello"}]}'
```

## 4. 合作方插件接入

### 4.1 获取模板与 SDK

- 控制台打开「控制台 → 开放集成」或 `/console/integration`，点击「下载模板」「下载 SDK」。
- 或使用管理员凭证访问：
  - `GET /api/custom/integration/plugin-template`
  - `GET /api/custom/integration/plugin-sdk`

模板包 `newapi-plugin-template.zip` 包含：

```text
plugin.js                 最小可用的按任务轮询任务插件模板
fixture.json              可回放的确定性夹具
README.md                 模板使用说明
sdk/newapi-plugin-v1.d.ts Task Plugin API v1 TypeScript 类型声明
sdk/v1.schema.json        Task Plugin API v1 manifest JSON Schema
```

SDK 包 `newapi-plugin-sdk.zip` 只包含类型声明、Schema 和 SDK 说明，便于合作方仓库单独引用。

### 4.2 本地校验

```sh
new-api plugin lint plugin.js
new-api plugin test plugin.js --fixture fixture.json
```

模板已通过上述 lint 与 fixture 校验。开发时把 `plugin.js` 中的 `meta.key`、`meta.name`、`models`、请求地址和响应字段替换为合作方协议；`usageSchema` 的数值字段描述需写明「计费对象 + 单价」（如 `Video generation unit price` / `视频生成单价`），不要写数量说明或写死价格。

### 4.3 上传与绑定

1. 在控制台「任务插件」页面上传 `plugin.js`，或调用 `POST /api/plugin/task` 提交 `{"source":"...","remark":"..."}`。
2. 新建 `Task Plugin`（类型 61）渠道，绑定插件 Key，填写渠道 Base URL 和 API Key，并配置支持的模型。
3. 配置模型价格或插件计费表达式。插件只返回用量事实，定价、预扣、结算和退款由网关负责。
4. 如需让插件返回原生任务路由，可在 `meta.routes` 声明；如需兼容 OpenAI Responses/Video/Image，可声明 `meta.protocols`。

### 4.4 安全边界

- 插件是同步 ECMAScript 模块，不提供 `fetch`、文件系统、环境变量、`require`、`import`、`eval` 或 `Function` 构造器。
- 联网仅能通过宿主提供的 `utils.fetch`，且受请求主机、响应大小、超时和权限限制。
- 上传插件等同于授予管理员级信任；请评审源码和版本差异后再启用。
- 第三方插件模板中的 `author`、`allowedHosts`、`baseUrl` 需按实际出发地填写，不要允许向未授权主机发送渠道凭证。

## 5. 验收清单

- [ ] `GET /api/custom/integration/overview` 返回的 `base_url` 与生产公网地址一致。
- [ ] Python / Node.js / Claude Code / Responses API / OpenAI 兼容客户端至少各验证一次请求。
- [ ] `/v1/models` 能返回当前 Token 可用模型。
- [ ] 模板与 SDK 下载成功，解压后的文件完整。
- [ ] `new-api plugin lint plugin.js` 和 `new-api plugin test plugin.js --fixture fixture.json` 通过。
- [ ] 上传模板插件后可绑定 Task Plugin 渠道并完成一次最小任务提交与轮询。
- [ ] 真实 Token 未出现在模板、代码仓库或日志中。
