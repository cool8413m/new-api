import Link from 'next/link'
import { ArrowRight, BookOpen, KeyRound, Network, Terminal } from 'lucide-react'

import { CodeBlock } from '@/components/code-block'
import { ImpactPageHero } from '@/components/marketing/impact-page-hero'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { localePath, type Locale } from '@/i18n/config'
import { getPublicPricing, getPublicStatus } from '@/lib/public-data'
import { effectiveSiteName } from '@/lib/seo/brand'
import { readSeoConfig, siteOrigin } from '@/lib/seo/store'

type DocsCopy = {
  kicker: string
  title: string
  accent: string
  description: string
  toc: Array<{ id: string; label: string }>
  introTitle: string
  introBody: string
  baseUrl: string
  authTitle: string
  authBody: string
  authSteps: string[]
  chatTitle: string
  chatBody: string
  modelsTitle: string
  modelsBody: string
  providersTitle: string
  providersBody: string
  providersSteps: string[]
  errorsTitle: string
  errorsBody: string
  billingTitle: string
  billingBody: string
  referenceTitle: string
  referenceBody: string
  openConsole: string
  createKey: string
  copyHeaders: string
  languageNote: string
  externalRef: string
  authLabel: string
  modelsLabel: string
  available: string
  fullCatalog: string
  channelsLink: string
  modelsLink: string
  tableStatus: string
  tableMeaning: string
  tableAction: string
  errorRows: Array<[string, string, string]>
  pricingLink: string
  upstreamDocs: string
  billingLine: string
  badges: string[]
}

const en: DocsCopy = {
  kicker: 'DOCUMENTATION',
  title: 'CONNECT THIS GATEWAY',
  accent: 'TO ANY MODEL.',
  description:
    'The practical guide for this deployment: authentication, endpoints, streaming, errors and how models are connected behind the gateway.',
  toc: [
    { id: 'overview', label: 'Overview' },
    { id: 'auth', label: 'Authentication' },
    { id: 'chat', label: 'Chat completions' },
    { id: 'models', label: 'Models' },
    { id: 'providers', label: 'Connect providers' },
    { id: 'errors', label: 'Errors' },
    { id: 'billing', label: 'Billing' },
    { id: 'reference', label: 'Reference' },
  ],
  introTitle: 'One base URL. One key. Every model.',
  introBody:
    'This deployment exposes an OpenAI-compatible API. Point any OpenAI SDK at the base URL below and use a key issued from the console. The gateway handles protocol translation, channel routing, retries and metering.',
  baseUrl: 'Base URL',
  authTitle: 'Authentication',
  authBody:
    'Create an API key in the console, then send it as a Bearer token. Keys can be scoped to a group, a model set, an IP range and a quota.',
  authSteps: [
    'Open Console → API keys.',
    'Create a key and copy it once.',
    'Send it as Authorization: Bearer <key>.',
  ],
  chatTitle: 'Chat completions',
  chatBody:
    'Use /v1/chat/completions exactly as you would with the OpenAI API. Streaming is supported for providers that support it.',
  modelsTitle: 'List models',
  modelsBody:
    'GET /v1/models returns the models this key can use. Pricing and capabilities for the full catalog live on the pricing page.',
  providersTitle: 'Connect providers behind the gateway',
  providersBody:
    'Administrators connect upstream providers with channels. A channel holds the base URL, provider key, model list, group and routing weight. The gateway then selects a healthy channel for each request.',
  providersSteps: [
    'Add a channel with the provider base URL and key.',
    'Attach the models that channel serves.',
    'Assign the channel to a group and set priority / weight.',
    'Issue a key to the team that should use that group.',
  ],
  errorsTitle: 'Errors',
  errorsBody:
    'Errors use OpenAI-compatible shapes. The gateway returns the upstream error when available and records it in the usage log.',
  billingTitle: 'Billing',
  billingBody:
    'Every request is metered from the active model configuration. The ledger records input tokens, output tokens, cache reads and task-specific units. The pricing page shows the effective rate before you call.',
  referenceTitle: 'Reference',
  referenceBody:
    'The console is the source of truth for this deployment. Use the pricing page for live rates and the public docs for the upstream project.',
  openConsole: 'Open console',
  createKey: 'Create an API key',
  copyHeaders: 'Send these headers',
  languageNote:
    'Technical examples are in English. The surrounding interface follows your selected language.',
  externalRef: 'External reference ↗',
  authLabel: 'Auth',
  modelsLabel: 'Models',
  available: 'available',
  fullCatalog: 'Full pricing catalog',
  channelsLink: 'Channels',
  modelsLink: 'Models',
  tableStatus: 'Status',
  tableMeaning: 'Meaning',
  tableAction: 'Action',
  errorRows: [
    ['401', 'Missing or invalid key', 'Check the Bearer token'],
    ['403', 'Key or group not allowed', 'Check model limits and group'],
    ['429', 'Rate limit or quota exhausted', 'Retry with backoff or top up'],
    ['502', 'Upstream provider error', 'Inspect the channel health'],
    ['503', 'No healthy channel', 'Check channel status and models'],
  ],
  pricingLink: 'Pricing',
  upstreamDocs: 'Upstream docs ↗',
  billingLine: '{brand} · {count} models · effective rates are shown on the pricing page.',
  badges: ['OpenAI-compatible', 'streaming', 'self-hosted'],
}

const zh: DocsCopy = {
  kicker: '文档',
  title: '把这个网关',
  accent: '接入任何模型。',
  description:
    '这份文档讲的是当前这套部署：怎么认证、有哪些接口、怎么流式输出、出错怎么办，以及模型是怎么接到网关后面的。',
  toc: [
    { id: 'overview', label: '概览' },
    { id: 'auth', label: '认证' },
    { id: 'chat', label: '对话补全' },
    { id: 'models', label: '模型列表' },
    { id: 'providers', label: '接入提供商' },
    { id: 'errors', label: '错误' },
    { id: 'billing', label: '计费' },
    { id: 'reference', label: '参考' },
  ],
  introTitle: '一个地址，一把密钥，所有模型。',
  introBody:
    '这套部署提供兼容 OpenAI 的 API。把任何 OpenAI SDK 的 base URL 换成下面这个地址，再用控制台签发的密钥就能用。协议转换、渠道路由、重试和计量，网关都会处理好。',
  baseUrl: '接口地址',
  authTitle: '认证',
  authBody:
    '在控制台创建 API 密钥，然后放在 Bearer Token 里发送。密钥可以限定到某个分组、一组模型、IP 范围和额度。',
  authSteps: [
    '打开控制台 → API 密钥。',
    '创建密钥，并当场复制下来。',
    '请求时带上 Authorization: Bearer <key>。',
  ],
  chatTitle: '对话补全',
  chatBody:
    '像用 OpenAI API 一样调用 /v1/chat/completions。只要上游支持流式输出，这里就能直接流式返回。',
  modelsTitle: '模型列表',
  modelsBody:
    'GET /v1/models 会返回当前密钥能用的模型。完整目录、价格和能力可以在价格页查看。',
  providersTitle: '在网关后面接入提供商',
  providersBody:
    '管理员用渠道把上游接进来。每个渠道保存 Base URL、提供商密钥、模型列表、分组和路由权重，网关再为每次请求挑一条健康的渠道。',
  providersSteps: [
    '添加渠道，填上游的 Base URL 和密钥。',
    '把这条渠道要提供的模型加进去。',
    '把渠道分到某个分组，设好优先级和权重。',
    '给对应的团队签发一把该分组的密钥。',
  ],
  errorsTitle: '错误',
  errorsBody:
    '错误响应保持 OpenAI 的结构。上游有具体错误时，网关会原样返回，并记进使用日志。',
  billingTitle: '计费',
  billingBody:
    '每次请求都按当时生效的模型配置计量。账本会记下输入 Token、输出 Token、缓存读取和任务单位。调用之前，就能在价格页看到实际费率。',
  referenceTitle: '参考',
  referenceBody:
    '这套部署以控制台里的配置为准。实时价格看价格页，上游项目的公开文档可以作为补充。',
  openConsole: '打开控制台',
  createKey: '创建 API 密钥',
  copyHeaders: '请求时带上这些头',
  languageNote: '技术示例保留英文，页面其余部分跟随你选择的语言。',
  externalRef: '外部参考 ↗',
  authLabel: '认证',
  modelsLabel: '模型',
  available: '个可用',
  fullCatalog: '查看完整价格',
  channelsLink: '渠道',
  modelsLink: '模型',
  tableStatus: '状态码',
  tableMeaning: '含义',
  tableAction: '怎么处理',
  errorRows: [
    ['401', '密钥缺失或无效', '检查 Bearer Token 是否正确'],
    ['403', '密钥或分组无权使用', '检查模型限制和分组'],
    ['429', '触发限流或额度用完', '退避后重试，或先充值'],
    ['502', '上游提供商报错', '看一下对应渠道的健康状态'],
    ['503', '没有可用渠道', '检查渠道状态和模型配置'],
  ],
  pricingLink: '价格',
  upstreamDocs: '上游文档 ↗',
  billingLine: '{brand} · 共 {count} 个模型 · 实际价格以价格页为准。',
  badges: ['兼容 OpenAI', '支持流式', '可自托管'],
}

const zhTW: DocsCopy = {
  kicker: '文件',
  title: '把這個閘道',
  accent: '接入任何模型。',
  description:
    '這份文件講的是目前這套部署：怎麼驗證、有哪些介面、怎麼串流輸出、出錯怎麼辦，以及模型是怎麼接到閘道後面的。',
  toc: [
    { id: 'overview', label: '概覽' },
    { id: 'auth', label: '驗證' },
    { id: 'chat', label: '對話補全' },
    { id: 'models', label: '模型清單' },
    { id: 'providers', label: '接入供應商' },
    { id: 'errors', label: '錯誤' },
    { id: 'billing', label: '計費' },
    { id: 'reference', label: '參考' },
  ],
  introTitle: '一個位址，一把金鑰，所有模型。',
  introBody:
    '這套部署提供相容 OpenAI 的 API。把任何 OpenAI SDK 的 base URL 換成下面這個位址，再用控制台簽發的金鑰就能用。協定轉換、渠道路由、重試和計量，閘道都會處理好。',
  baseUrl: '介面位址',
  authTitle: '驗證',
  authBody:
    '在控制台建立 API 金鑰，然後放在 Bearer Token 裡送出。金鑰可以限定到某個群組、一組模型、IP 範圍和額度。',
  authSteps: [
    '開啟控制台 → API 金鑰。',
    '建立金鑰，並當場複製下來。',
    '請求時帶上 Authorization: Bearer <key>。',
  ],
  chatTitle: '對話補全',
  chatBody:
    '像用 OpenAI API 一樣呼叫 /v1/chat/completions。只要上游支援串流輸出，這裡就能直接串流回傳。',
  modelsTitle: '模型清單',
  modelsBody:
    'GET /v1/models 會回傳目前金鑰能用的模型。完整目錄、價格和能力可以在價格頁查看。',
  providersTitle: '在閘道後面接入供應商',
  providersBody:
    '管理員用渠道把上游接進來。每個渠道保存 Base URL、供應商金鑰、模型清單、群組和路由權重，閘道再為每次請求挑一條健康的渠道。',
  providersSteps: [
    '新增渠道，填上游的 Base URL 和金鑰。',
    '把這條渠道要提供的模型加進去。',
    '把渠道分到某個群組，設好優先級和權重。',
    '給對應的團隊簽發一把該群組的金鑰。',
  ],
  errorsTitle: '錯誤',
  errorsBody:
    '錯誤回應保持 OpenAI 的結構。上游有具體錯誤時，閘道會原樣回傳，並記進使用記錄。',
  billingTitle: '計費',
  billingBody:
    '每次請求都依當時生效的模型設定計量。帳本會記下輸入 Token、輸出 Token、快取讀取和任務單位。呼叫之前，就能在價格頁看到實際費率。',
  referenceTitle: '參考',
  referenceBody:
    '這套部署以控制台裡的設定為準。即時價格看價格頁，上游專案的公開文件可以作為補充。',
  openConsole: '開啟控制台',
  createKey: '建立 API 金鑰',
  copyHeaders: '請求時帶上這些標頭',
  languageNote: '技術範例保留英文，頁面其餘部分跟隨你選擇的語言。',
  externalRef: '外部參考 ↗',
  authLabel: '驗證',
  modelsLabel: '模型',
  available: '個可用',
  fullCatalog: '查看完整價格',
  channelsLink: '渠道',
  modelsLink: '模型',
  tableStatus: '狀態碼',
  tableMeaning: '含義',
  tableAction: '怎麼處理',
  errorRows: [
    ['401', '金鑰缺少或無效', '檢查 Bearer Token 是否正確'],
    ['403', '金鑰或群組無權使用', '檢查模型限制和群組'],
    ['429', '觸發限流或額度用完', '退避後重試，或先儲值'],
    ['502', '上游供應商報錯', '看一下對應渠道的健康狀態'],
    ['503', '沒有可用渠道', '檢查渠道狀態和模型設定'],
  ],
  pricingLink: '價格',
  upstreamDocs: '上游文件 ↗',
  billingLine: '{brand} · 共 {count} 個模型 · 實際價格以價格頁為準。',
  badges: ['相容 OpenAI', '支援串流', '可自架'],
}

export async function DocsPage(props: { locale: Locale }) {
  const [status, models, config] = await Promise.all([
    getPublicStatus(),
    getPublicPricing(),
    readSeoConfig(),
  ])
  const origin = siteOrigin(config)
  const brandName = effectiveSiteName(config, status.systemName)
  const copy =
    props.locale === 'zh-CN' ? zh : props.locale === 'zh-TW' ? zhTW : en
  const model = models[0]

  const curlChat = `curl ${origin}/v1/chat/completions \\
  -H "Authorization: Bearer $NEW_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model?.id ?? 'gpt-5.2'}",
    "messages": [
      { "role": "user", "content": "Hello from the gateway" }
    ],
    "stream": true
  }'`

  const curlModels = `curl ${origin}/v1/models \\
  -H "Authorization: Bearer $NEW_API_KEY"`

  const nodeExample = `import OpenAI from "openai";

const client = new OpenAI({
  apiKey: process.env.NEW_API_KEY,
  baseURL: "${origin}/v1",
});

const completion = await client.chat.completions.create({
  model: "${model?.id ?? 'gpt-5.2'}",
  messages: [{ role: "user", content: "Hello" }],
});`

  return (
    <div>
      <ImpactPageHero
        kicker={copy.kicker}
        title={copy.title}
        accent={copy.accent}
        description={copy.description}
        word='DOCS'
        aside={
          <div className='on-dark glow-card relative overflow-hidden rounded-xl p-5'>
            <div className='flex items-center justify-between'>
              <span className='flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-accent'>
                <Terminal className='size-3' />
                {copy.baseUrl}
              </span>
              <Badge variant='success'>v1</Badge>
            </div>
            <code className='mt-4 block break-all rounded-sm border border-line/60 bg-[#03060d] px-3 py-3 font-mono text-[11px] text-accent'>
              {origin}/v1
            </code>
            <div className='mt-4 grid grid-cols-2 gap-3 border-t border-line/60 pt-4 text-[10px]'>
              <div>
                <p className='uppercase tracking-[0.12em] text-subtle'>{copy.authLabel}</p>
                <p className='mt-1 font-mono text-ink'>Bearer token</p>
              </div>
              <div>
                <p className='uppercase tracking-[0.12em] text-subtle'>{copy.modelsLabel}</p>
                <p className='mt-1 font-mono text-ink'>
                  {models.length} {copy.available}
                </p>
              </div>
            </div>
            <div className='mt-4 flex flex-wrap gap-2'>
              <Button asChild size='sm'>
                <Link href={localePath(props.locale, '/console')}>{copy.openConsole}</Link>
              </Button>
              <Button asChild variant='outline' size='sm'>
                <Link href={localePath(props.locale, '/console/keys')}>{copy.createKey}</Link>
              </Button>
            </div>
          </div>
        }
      >
        <div className='flex flex-wrap gap-2'>
          <Badge variant='accent'>{copy.badges[0]}</Badge>
          <Badge variant='outline'>{copy.badges[1]}</Badge>
          <Badge variant='outline'>{copy.badges[2]}</Badge>
        </div>
      </ImpactPageHero>

      <div className='mx-auto grid w-full gap-10 px-5 pb-24 pt-12 md:px-[5vw] lg:grid-cols-[220px_1fr]'>
        <aside className='hidden lg:block'>
          <nav className='sticky top-24 space-y-1 border-l border-line/70 pl-4'>
            {copy.toc.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className='block py-1.5 text-[11px] text-muted transition-colors hover:text-accent'
              >
                {item.label}
              </a>
            ))}
            <a
              href={status.docsLink}
              target='_blank'
              rel='noreferrer'
              className='mt-3 block border-t border-line/70 pt-3 text-[10px] text-subtle hover:text-accent'
            >
              {copy.externalRef}
            </a>
          </nav>
        </aside>

        <article className='min-w-0'>
          <section id='overview' className='scroll-mt-24'>
            <div className='flex items-center gap-2 text-[9px] uppercase tracking-[0.2em] text-accent'>
              <BookOpen className='size-3' />
              01 / {copy.toc[0].label}
            </div>
            <h2 className='mt-3 text-[clamp(1.8rem,3.6vw,3.2rem)] font-semibold uppercase leading-[0.95] tracking-[-0.04em] text-gradient'>
              {copy.introTitle}
            </h2>
            <p className='mt-4 max-w-3xl text-[14px] leading-7 text-muted'>{copy.introBody}</p>
            <div className='mt-6 grid gap-3 sm:grid-cols-2'>
              <div className='rounded-lg border border-line bg-surface/50 p-4'>
                <p className='text-[9px] uppercase tracking-[0.14em] text-subtle'>{copy.baseUrl}</p>
                <code className='mt-2 block break-all font-mono text-[12px] text-accent'>{origin}/v1</code>
              </div>
              <div className='rounded-lg border border-line bg-surface/50 p-4'>
                <p className='text-[9px] uppercase tracking-[0.14em] text-subtle'>{copy.copyHeaders}</p>
                <code className='mt-2 block font-mono text-[12px] text-ink'>Authorization: Bearer …</code>
              </div>
            </div>
          </section>

          <DocSection id='auth' index='02' title={copy.authTitle} body={copy.authBody}>
            <ol className='space-y-2'>
              {copy.authSteps.map((step, index) => (
                <li key={step} className='flex gap-3 text-[13px] leading-6 text-muted'>
                  <span className='font-mono text-[9px] text-accent'>0{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            <div className='mt-5'>
              <CodeBlock label='headers' code={`Authorization: Bearer $NEW_API_KEY\nContent-Type: application/json`} />
            </div>
          </DocSection>

          <DocSection id='chat' index='03' title={copy.chatTitle} body={copy.chatBody}>
            <CodeBlock label='curl' code={curlChat} />
            <div className='mt-4'>
              <CodeBlock label='node' code={nodeExample} />
            </div>
          </DocSection>

          <DocSection id='models' index='04' title={copy.modelsTitle} body={copy.modelsBody}>
            <CodeBlock label='curl' code={curlModels} />
            <div className='mt-5 grid gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-2 lg:grid-cols-3'>
              {models.slice(0, 9).map((item) => (
                <div key={item.id} className='bg-surface/50 p-4'>
                  <div className='flex items-center gap-2'>
                    <Network className='size-3.5 text-accent' />
                    <p className='truncate text-[12px] font-medium'>{item.name}</p>
                  </div>
                  <p className='mt-1 text-[9px] uppercase tracking-[0.1em] text-subtle'>{item.provider}</p>
                  <p className='mt-2 font-mono text-[10px] text-muted'>
                    ${item.input.toFixed(2)} in · ${item.output.toFixed(2)} out
                  </p>
                </div>
              ))}
            </div>
            <div className='mt-4'>
              <Button asChild variant='outline' size='sm'>
                <Link href={localePath(props.locale, '/pricing')}>
                  {copy.fullCatalog}
                  <ArrowRight className='size-3.5' />
                </Link>
              </Button>
            </div>
          </DocSection>

          <DocSection id='providers' index='05' title={copy.providersTitle} body={copy.providersBody}>
            <ol className='grid gap-2 sm:grid-cols-2'>
              {copy.providersSteps.map((step, index) => (
                <li key={step} className='rounded-lg border border-line bg-surface/50 p-4 text-[12px] leading-6 text-muted'>
                  <span className='mb-2 block font-mono text-[9px] text-accent'>0{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            <div className='mt-4 flex flex-wrap gap-2'>
              <Button asChild variant='outline' size='sm'>
                <Link href={localePath(props.locale, '/console/channels')}>{copy.channelsLink}</Link>
              </Button>
              <Button asChild variant='outline' size='sm'>
                <Link href={localePath(props.locale, '/console/models')}>{copy.modelsLink}</Link>
              </Button>
            </div>
          </DocSection>

          <DocSection id='errors' index='06' title={copy.errorsTitle} body={copy.errorsBody}>
            <div className='overflow-hidden rounded-lg border border-line'>
              <table className='w-full text-left text-[12px]'>
                <thead className='bg-canvas/50 text-[9px] uppercase tracking-[0.12em] text-subtle'>
                  <tr>
                    <th className='px-4 py-2.5 font-medium'>{copy.tableStatus}</th>
                    <th className='px-4 py-2.5 font-medium'>{copy.tableMeaning}</th>
                    <th className='px-4 py-2.5 font-medium'>{copy.tableAction}</th>
                  </tr>
                </thead>
                <tbody className='divide-y divide-line'>
                  {copy.errorRows.map(([statusCode, meaning, action]) => (
                    <tr key={statusCode}>
                      <td className='px-4 py-2.5 font-mono text-accent'>{statusCode}</td>
                      <td className='px-4 py-2.5 text-muted'>{meaning}</td>
                      <td className='px-4 py-2.5 text-muted'>{action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DocSection>

          <DocSection id='billing' index='07' title={copy.billingTitle} body={copy.billingBody}>
            <div className='flex items-start gap-3 rounded-lg border border-accent/20 bg-accent/5 p-4'>
              <KeyRound className='mt-0.5 size-4 text-accent' />
              <p className='text-[12px] leading-6 text-muted'>
                {copy.billingLine
                  .replace('{brand}', brandName)
                  .replace('{count}', String(models.length))}
              </p>
            </div>
          </DocSection>

          <DocSection id='reference' index='08' title={copy.referenceTitle} body={copy.referenceBody}>
            <div className='flex flex-wrap gap-2'>
              <Button asChild>
                <Link href={localePath(props.locale, '/console')}>{copy.openConsole}</Link>
              </Button>
              <Button asChild variant='outline'>
                <Link href={localePath(props.locale, '/pricing')}>{copy.pricingLink}</Link>
              </Button>
              <Button asChild variant='outline'>
                <a href={status.docsLink} target='_blank' rel='noreferrer'>
                  {copy.upstreamDocs}
                </a>
              </Button>
            </div>
            <p className='mt-4 text-[10px] text-subtle'>{copy.languageNote}</p>
          </DocSection>
        </article>
      </div>
    </div>
  )
}

function DocSection(props: {
  id: string
  index: string
  title: string
  body: string
  children: React.ReactNode
}) {
  return (
    <section id={props.id} className='mt-10 scroll-mt-24 border-t border-line/70 pt-10'>
      <div className='flex items-center gap-2 text-[9px] uppercase tracking-[0.2em] text-accent'>
        {props.index} / {props.title}
      </div>
      <h2 className='mt-3 text-[clamp(1.5rem,2.6vw,2.2rem)] font-medium leading-tight tracking-[-0.03em]'>
        {props.title}
      </h2>
      <p className='mt-3 max-w-3xl text-[13px] leading-7 text-muted'>{props.body}</p>
      <div className='mt-5'>{props.children}</div>
    </section>
  )
}
