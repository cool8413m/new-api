import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`
    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      return (
        <code
          key={key}
          className='rounded-[4px] border border-line bg-canvas/70 px-1 py-0.5 font-mono text-[0.92em] text-ink'
        >
          {token.slice(1, -1)}
        </code>
      )
    }
    if (token.startsWith('**') && token.endsWith('**') && token.length >= 4) {
      return (
        <strong key={key} className='font-semibold text-ink'>
          {token.slice(2, -2)}
        </strong>
      )
    }
    return token
  })
}

function isBlockStart(line: string) {
  return (
    line.trim() === '' ||
    line.startsWith('```') ||
    /^#{1,4}\s*\S/.test(line) ||
    /^[-*]\s/.test(line) ||
    /^\d+\.\s/.test(line) ||
    line.startsWith('> ')
  )
}

export function MarkdownDoc(props: { content: string; compact?: boolean }) {
  const compact = props.compact === true
  const lines = props.content.replace(/\r\n/g, '\n').split('\n')
  const blocks: ReactNode[] = []
  let index = 0
  let key = 0

  while (index < lines.length) {
    const line = lines[index]
    if (line.trim() === '') {
      index += 1
      continue
    }

    if (line.startsWith('```')) {
      const codeLines: string[] = []
      index += 1
      while (index < lines.length && !lines[index].startsWith('```')) {
        codeLines.push(lines[index])
        index += 1
      }
      if (index < lines.length) index += 1
      blocks.push(
        <pre
          key={`code-${key++}`}
          className={cn(
            'overflow-x-auto rounded-md border border-line bg-[#0d1210] text-[#c9d5ce]',
            compact
              ? 'p-2.5 text-[10px] leading-5'
              : 'p-4 text-[11px] leading-6'
          )}
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      )
      continue
    }

    const heading = line.match(/^(#{1,4})\s*(.+)$/)
    if (heading) {
      const level = heading[1].length
      const text = renderInline(heading[2], `h-${key}`)
      if (level <= 1) {
        blocks.push(
          <h2
            key={`h-${key++}`}
            className={cn(
              'font-medium tracking-[-0.03em] text-ink',
              compact ? 'text-[13px] leading-5' : 'text-[22px]'
            )}
          >
            {text}
          </h2>
        )
      } else if (level === 2) {
        blocks.push(
          <h3
            key={`h-${key++}`}
            className={cn(
              'font-medium text-ink',
              compact
                ? 'text-[12.5px] leading-5'
                : 'text-[17px] tracking-[-0.02em]'
            )}
          >
            {text}
          </h3>
        )
      } else {
        blocks.push(
          <h4
            key={`h-${key++}`}
            className={cn(
              'font-medium text-ink',
              compact ? 'text-[12px] leading-5' : 'text-[14px]'
            )}
          >
            {text}
          </h4>
        )
      }
      index += 1
      continue
    }

    if (/^[-*]\s/.test(line)) {
      const items: string[] = []
      while (index < lines.length && /^[-*]\s/.test(lines[index])) {
        items.push(lines[index].replace(/^[-*]\s+/, ''))
        index += 1
      }
      blocks.push(
        <ul
          key={`ul-${key++}`}
          className={cn(
            'list-disc text-muted',
            compact
              ? 'ml-4 space-y-0.5 text-[11.5px] leading-5'
              : 'ml-5 space-y-1.5 text-[13px] leading-7'
          )}
        >
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item, `ul-${key}-${itemIndex}`)}</li>
          ))}
        </ul>
      )
      continue
    }

    if (/^\d+\.\s/.test(line)) {
      const items: string[] = []
      while (index < lines.length && /^\d+\.\s/.test(lines[index])) {
        items.push(lines[index].replace(/^\d+\.\s+/, ''))
        index += 1
      }
      blocks.push(
        <ol
          key={`ol-${key++}`}
          className={cn(
            'list-decimal text-muted',
            compact
              ? 'ml-4 space-y-0.5 text-[11.5px] leading-5'
              : 'ml-5 space-y-1.5 text-[13px] leading-7'
          )}
        >
          {items.map((item, itemIndex) => (
            <li key={itemIndex}>{renderInline(item, `ol-${key}-${itemIndex}`)}</li>
          ))}
        </ol>
      )
      continue
    }

    if (line.startsWith('> ')) {
      const quoteLines: string[] = []
      while (index < lines.length && lines[index].startsWith('> ')) {
        quoteLines.push(lines[index].slice(2))
        index += 1
      }
      blocks.push(
        <blockquote
          key={`quote-${key++}`}
          className={cn(
            'border-l-2 border-accent/50 bg-accent/5 text-muted',
            compact
              ? 'px-3 py-2 text-[11.5px] leading-5'
              : 'px-4 py-3 text-[13px] leading-7'
          )}
        >
          {renderInline(quoteLines.join(' '), `quote-${key}`)}
        </blockquote>
      )
      continue
    }

    const paragraphLines: string[] = [line]
    index += 1
    while (index < lines.length && !isBlockStart(lines[index])) {
      paragraphLines.push(lines[index])
      index += 1
    }
    blocks.push(
      <p
        key={`p-${key++}`}
        className={cn(
          'text-muted',
          compact ? 'text-[11.5px] leading-5' : 'text-[13px] leading-7'
        )}
      >
        {renderInline(paragraphLines.join(' '), `p-${key}`)}
      </p>
    )
  }

  return <div className={compact ? 'space-y-2' : 'space-y-4'}>{blocks}</div>
}
