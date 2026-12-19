import type { ReactNode } from 'react'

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
    /^#{1,4}\s/.test(line) ||
    /^[-*]\s/.test(line) ||
    /^\d+\.\s/.test(line) ||
    line.startsWith('> ')
  )
}

export function MarkdownDoc(props: { content: string }) {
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
          className='overflow-x-auto rounded-md border border-line bg-[#0d1210] p-4 text-[11px] leading-6 text-[#c9d5ce]'
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      )
      continue
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/)
    if (heading) {
      const level = heading[1].length
      const text = renderInline(heading[2], `h-${key}`)
      if (level <= 1) {
        blocks.push(
          <h2 key={`h-${key++}`} className='text-[22px] font-medium tracking-[-0.03em] text-ink'>
            {text}
          </h2>
        )
      } else if (level === 2) {
        blocks.push(
          <h3 key={`h-${key++}`} className='text-[17px] font-medium tracking-[-0.02em] text-ink'>
            {text}
          </h3>
        )
      } else {
        blocks.push(
          <h4 key={`h-${key++}`} className='text-[14px] font-medium text-ink'>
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
        <ul key={`ul-${key++}`} className='ml-5 list-disc space-y-1.5 text-[13px] leading-7 text-muted'>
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
        <ol key={`ol-${key++}`} className='ml-5 list-decimal space-y-1.5 text-[13px] leading-7 text-muted'>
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
          className='border-l-2 border-accent/50 bg-accent/5 px-4 py-3 text-[13px] leading-7 text-muted'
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
      <p key={`p-${key++}`} className='text-[13px] leading-7 text-muted'>
        {renderInline(paragraphLines.join(' '), `p-${key}`)}
      </p>
    )
  }

  return <div className='space-y-4'>{blocks}</div>
}
