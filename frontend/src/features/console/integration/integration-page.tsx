'use client'

import { Bot, Cable, Download, Loader2, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { CodeBlock } from '@/components/code-block'
import { ConsolePageHeader } from '@/components/console/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input, Label } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useI18n } from '@/i18n/provider'
import { useRemote } from '@/lib/use-remote'
import { useAuthStore } from '@/stores/auth'

type IntegrationEndpoint = {
  id: string
  method: string
  path: string
  protocol: string
}

type IntegrationOverview = {
  base_url: string
  server_address: string
  version: string
  openai_base_url: string
  anthropic_base_url: string
  gemini_base_url: string
  models_url: string
  endpoints: IntegrationEndpoint[]
  plugin_sdk: {
    api_version: number
    template_url: string
    sdk_url: string
    template_file: string
    sdk_file: string
    contract_types: string
    manifest_schema: string
  }
}

const emptyOverview: IntegrationOverview = {
  base_url: '',
  server_address: '',
  version: '',
  openai_base_url: '',
  anthropic_base_url: '',
  gemini_base_url: '',
  models_url: '',
  endpoints: [],
  plugin_sdk: {
    api_version: 1,
    template_url: '/api/custom/integration/plugin-template',
    sdk_url: '/api/custom/integration/plugin-sdk',
    template_file: 'newapi-plugin-template.zip',
    sdk_file: 'newapi-plugin-sdk.zip',
    contract_types: 'newapi-plugin-v1.d.ts',
    manifest_schema: 'v1.schema.json',
  },
}

const tokenPlaceholder = 'sk-your-new-api-token'

function buildSnippets(baseUrl: string) {
  const root = baseUrl.replace(/\/+$/, '') || 'https://your-gateway.example'
  const openaiBase = `${root}/v1`
  return {
    openaiPython: `from openai import OpenAI

client = OpenAI(
    base_url="${openaiBase}",
    api_key="${tokenPlaceholder}",
)

response = client.chat.completions.create(
    model="your-model-name",
    messages=[{"role": "user", "content": "Hello"}],
)
print(response.choices[0].message.content)`,
    openaiNode: `import OpenAI from 'openai'

const client = new OpenAI({
  baseURL: '${openaiBase}',
  apiKey: '${tokenPlaceholder}',
})

const response = await client.chat.completions.create({
  model: 'your-model-name',
  messages: [{ role: 'user', content: 'Hello' }],
})
console.log(response.choices[0].message.content)`,
    claudeCode: `export ANTHROPIC_BASE_URL="${root}"
export ANTHROPIC_AUTH_TOKEN="${tokenPlaceholder}"
export ANTHROPIC_MODEL="your-model-name"
claude`,
    codex: `export OPENAI_BASE_URL="${openaiBase}"
export OPENAI_API_KEY="${tokenPlaceholder}"

# Responses API endpoint: ${root}/v1/responses`,
    compatible: `Provider: OpenAI Compatible
Base URL: ${openaiBase}
API Key: ${tokenPlaceholder}
Models: ${root}/v1/models`,
    curl: `curl ${openaiBase}/chat/completions \\
  -H "Authorization: Bearer ${tokenPlaceholder}" \\
  -H "Content-Type: application/json" \\
  -d '{"model":"your-model-name","messages":[{"role":"user","content":"Hello"}]}'`,
  }
}

export function IntegrationPage() {
  const { t } = useI18n()
  const token = useAuthStore((state) => state.accessToken)
  const overview = useRemote<IntegrationOverview>('/api/custom/integration/overview', emptyOverview)
  const [customBaseUrl, setCustomBaseUrl] = useState('')
  const [downloading, setDownloading] = useState('')

  const detectedBaseUrl = overview.data.base_url || overview.data.server_address
  const effectiveBaseUrl = customBaseUrl.trim() || detectedBaseUrl
  const snippets = buildSnippets(effectiveBaseUrl)
  const sdk = overview.data.plugin_sdk

  async function download(url: string, filename: string) {
    setDownloading(url)
    try {
      const headers = new Headers()
      if (token && token !== 'demo') {
        headers.set('Authorization', `Bearer ${token}`)
      }
      const response = await fetch(url, { headers, credentials: 'include' })
      if (!response.ok) throw new Error(t('console.integration.downloadFailed'))
      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(objectUrl)
      toast.success(t('common.success'))
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setDownloading('')
    }
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.integration.title')}
        description={t('console.integration.subtitle')}
        actions={
          <Button variant='outline' size='sm' onClick={overview.refresh}>
            <RefreshCw className='size-3.5' />
            {t('common.refresh')}
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <div>
            <CardTitle>{t('console.integration.baseUrl.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.integration.baseUrl.description')}</p>
          </div>
          <Badge variant='outline'>
            {t('console.integration.baseUrl.version')}: {overview.data.version || '-'}
          </Badge>
        </CardHeader>
        <CardContent>
          <Label>{t('console.integration.baseUrl.label')}</Label>
          <div className='mt-1.5 flex flex-col gap-2 sm:flex-row'>
            <Input
              value={customBaseUrl}
              placeholder={detectedBaseUrl || 'https://your-gateway.example'}
              onChange={(event) => setCustomBaseUrl(event.target.value)}
              className='font-mono text-[11.5px]'
            />
            <Button
              variant='outline'
              size='sm'
              disabled={!customBaseUrl}
              onClick={() => setCustomBaseUrl('')}
            >
              {t('console.integration.baseUrl.reset')}
            </Button>
          </div>
          <p className='mt-2 text-[11px] leading-5 text-subtle'>
            {t('console.integration.baseUrl.note')}
          </p>
        </CardContent>
      </Card>

      <div className='mt-4 grid gap-4 xl:grid-cols-[1.05fr_0.95fr]'>
        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.integration.endpoints.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.integration.endpoints.description')}</p>
            </div>
            <Badge variant='accent'>{t('console.integration.endpoints.badge')}</Badge>
          </CardHeader>
          <CardContent className='p-0'>
            {overview.loading && overview.data.endpoints.length === 0 ? (
              <div className='flex items-center justify-center gap-2 py-10 text-[11px] text-subtle'>
                <Loader2 className='size-3.5 animate-spin' />
                {t('common.loading')}
              </div>
            ) : overview.error && overview.data.endpoints.length === 0 ? (
              <div className='px-5 py-10 text-center text-[11px] text-danger'>
                {t('console.integration.loadFailed')}: {overview.error}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className='hover:bg-transparent'>
                    <TableHead className='pl-5'>{t('console.integration.endpoints.method')}</TableHead>
                    <TableHead>{t('console.integration.endpoints.protocol')}</TableHead>
                    <TableHead>{t('console.integration.endpoints.path')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {overview.data.endpoints.map((endpoint) => (
                    <TableRow key={endpoint.id}>
                      <TableCell className='pl-5'>
                        <Badge variant={endpoint.method === 'GET' ? 'outline' : 'accent'}>
                          {endpoint.method}
                        </Badge>
                      </TableCell>
                      <TableCell className='text-[11px]'>{endpoint.protocol}</TableCell>
                      <TableCell className='font-mono text-[10.5px] text-muted'>{endpoint.path}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>{t('console.integration.plugin.title')}</CardTitle>
              <p className='mt-1 text-[11px] text-muted'>{t('console.integration.plugin.description')}</p>
            </div>
            <Cable className='size-4 text-accent/70' />
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='flex flex-wrap items-center gap-2'>
              <Badge variant='outline'>
                {t('console.integration.plugin.apiVersion')}: v{sdk.api_version}
              </Badge>
              <Badge variant='outline'>{sdk.contract_types}</Badge>
              <Badge variant='outline'>{sdk.manifest_schema}</Badge>
            </div>
            <div className='flex flex-wrap gap-2'>
              <Button
                size='sm'
                disabled={downloading === sdk.template_url}
                onClick={() => download(sdk.template_url, sdk.template_file)}
              >
                {downloading === sdk.template_url ? (
                  <Loader2 className='size-3.5 animate-spin' />
                ) : (
                  <Download className='size-3.5' />
                )}
                {t('console.integration.plugin.downloadTemplate')}
              </Button>
              <Button
                size='sm'
                variant='outline'
                disabled={downloading === sdk.sdk_url}
                onClick={() => download(sdk.sdk_url, sdk.sdk_file)}
              >
                {downloading === sdk.sdk_url ? (
                  <Loader2 className='size-3.5 animate-spin' />
                ) : (
                  <Download className='size-3.5' />
                )}
                {t('console.integration.plugin.downloadSdk')}
              </Button>
            </div>
            <div>
              <p className='text-[11px] font-medium'>{t('console.integration.plugin.cliTitle')}</p>
              <p className='mt-1 text-[11px] leading-5 text-muted'>
                {t('console.integration.plugin.cliDescription')}
              </p>
            </div>
            <CodeBlock
              label='plugin-cli'
              code={`new-api plugin lint plugin.js
new-api plugin test plugin.js --fixture fixture.json`}
            />
            <p className='text-[11px] leading-5 text-subtle'>{t('console.integration.plugin.uploadHint')}</p>
          </CardContent>
        </Card>
      </div>

      <Card className='mt-4'>
        <CardHeader>
          <div>
            <CardTitle>{t('console.integration.agents.title')}</CardTitle>
            <p className='mt-1 text-[11px] text-muted'>{t('console.integration.agents.description')}</p>
          </div>
          <Bot className='size-4 text-accent/70' />
        </CardHeader>
        <CardContent className='space-y-4'>
          <p className='rounded-sm border border-accent/20 bg-accent/5 px-3 py-2 text-[11px] leading-5 text-muted'>
            {t('console.integration.agents.secretNote')}
          </p>
          <div className='grid gap-4 lg:grid-cols-2'>
            <div>
              <p className='text-[11.5px] font-medium'>{t('console.integration.agents.openaiPython.title')}</p>
              <p className='mt-0.5 text-[11px] text-muted'>{t('console.integration.agents.openaiPython.description')}</p>
              <div className='mt-2'>
                <CodeBlock label='python' code={snippets.openaiPython} />
              </div>
            </div>
            <div>
              <p className='text-[11.5px] font-medium'>{t('console.integration.agents.openaiNode.title')}</p>
              <p className='mt-0.5 text-[11px] text-muted'>{t('console.integration.agents.openaiNode.description')}</p>
              <div className='mt-2'>
                <CodeBlock label='node.js' code={snippets.openaiNode} />
              </div>
            </div>
            <div>
              <p className='text-[11.5px] font-medium'>{t('console.integration.agents.claudeCode.title')}</p>
              <p className='mt-0.5 text-[11px] text-muted'>{t('console.integration.agents.claudeCode.description')}</p>
              <div className='mt-2'>
                <CodeBlock label='shell' code={snippets.claudeCode} />
              </div>
            </div>
            <div>
              <p className='text-[11.5px] font-medium'>{t('console.integration.agents.codex.title')}</p>
              <p className='mt-0.5 text-[11px] text-muted'>{t('console.integration.agents.codex.description')}</p>
              <div className='mt-2'>
                <CodeBlock label='shell' code={snippets.codex} />
              </div>
            </div>
            <div>
              <p className='text-[11.5px] font-medium'>{t('console.integration.agents.compatible.title')}</p>
              <p className='mt-0.5 text-[11px] text-muted'>{t('console.integration.agents.compatible.description')}</p>
              <div className='mt-2'>
                <CodeBlock label='installer' code={snippets.compatible} />
              </div>
            </div>
            <div>
              <p className='text-[11.5px] font-medium'>{t('console.integration.agents.curl.title')}</p>
              <p className='mt-0.5 text-[11px] text-muted'>{t('console.integration.agents.curl.description')}</p>
              <div className='mt-2'>
                <CodeBlock label='curl' code={snippets.curl} />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
