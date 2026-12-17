import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const translations = {
  en: {
    'docs.metaTitle': 'Docs — integrate this gateway',
    'docs.metaDescription':
      'Authentication, OpenAI-compatible endpoints, streaming, errors and provider setup for this deployment.',
  },
  'zh-CN': {
    'docs.metaTitle': '文档 — 接入当前网关',
    'docs.metaDescription':
      '认证、兼容 OpenAI 的端点、流式响应、错误处理，以及为当前部署接入模型提供商。',
  },
  'zh-TW': {
    'docs.metaTitle': '文件 — 接入目前閘道',
    'docs.metaDescription':
      '認證、相容 OpenAI 的端點、串流回應、錯誤處理，以及為目前部署接入模型供應商。',
  },
  fr: {
    'docs.metaTitle': 'Docs — intégrer cette passerelle',
    'docs.metaDescription':
      'Authentification, endpoints compatibles OpenAI, streaming, erreurs et configuration des fournisseurs pour ce déploiement.',
  },
  ja: {
    'docs.metaTitle': 'ドキュメント — このゲートウェイを接続',
    'docs.metaDescription':
      '認証、OpenAI 互換エンドポイント、ストリーミング、エラー、プロバイダー設定。',
  },
  ru: {
    'docs.metaTitle': 'Документация — подключение шлюза',
    'docs.metaDescription':
      'Аутентификация, OpenAI-совместимые эндпоинты, стриминг, ошибки и настройка провайдеров.',
  },
  vi: {
    'docs.metaTitle': 'Tài liệu — kết nối cổng này',
    'docs.metaDescription':
      'Xác thực, endpoint tương thích OpenAI, streaming, lỗi và cấu hình nhà cung cấp.',
  },
}

for (const [locale, entries] of Object.entries(translations)) {
  const file = path.join(root, 'src/i18n/messages', `${locale}.json`)
  const messages = JSON.parse(readFileSync(file, 'utf8'))
  Object.assign(messages, entries)
  writeFileSync(file, `${JSON.stringify(messages, null, 2)}\n`, 'utf8')
  console.log(locale, Object.keys(entries).length)
}
