import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = process.cwd()

const translations = {
  en: {
    'about.pointOfView': 'Point of view',
    'about.architecture': 'Architecture',
    'about.nominal': 'All systems nominal',
  },
  'zh-CN': {
    'about.pointOfView': '观点',
    'about.architecture': '架构',
    'about.nominal': '所有系统正常',
  },
  'zh-TW': {
    'about.pointOfView': '觀點',
    'about.architecture': '架構',
    'about.nominal': '所有系統正常',
  },
  fr: {
    'about.pointOfView': 'Point de vue',
    'about.architecture': 'Architecture',
    'about.nominal': 'Tous les systèmes sont nominaux',
  },
  ja: {
    'about.pointOfView': '視点',
    'about.architecture': 'アーキテクチャ',
    'about.nominal': 'すべてのシステムは正常です',
  },
  ru: {
    'about.pointOfView': 'Точка зрения',
    'about.architecture': 'Архитектура',
    'about.nominal': 'Все системы в норме',
  },
  vi: {
    'about.pointOfView': 'Quan điểm',
    'about.architecture': 'Kiến trúc',
    'about.nominal': 'Tất cả hệ thống bình thường',
  },
}

for (const [locale, entries] of Object.entries(translations)) {
  const file = path.join(root, 'src/i18n/messages', `${locale}.json`)
  const messages = JSON.parse(readFileSync(file, 'utf8'))
  Object.assign(messages, entries)
  writeFileSync(file, `${JSON.stringify(messages, null, 2)}\n`, 'utf8')
  console.log(locale, Object.keys(entries).length)
}
