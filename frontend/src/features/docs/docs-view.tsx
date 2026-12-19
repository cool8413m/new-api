'use client'

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Braces,
  CheckCircle2,
  ChevronRight,
  FileText,
  Info,
  KeyRound,
  Menu,
  Search,
  SearchX,
  Terminal,
} from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { CodeBlock } from '@/components/code-block'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { cn } from '@/lib/utils'

import type {
  DocBlock,
  DocErrorCatalogItem,
  DocPage,
  DocSection,
  DocsNavPage,
  DocsSearchEntry,
} from './docs-content'

const DEFAULT_SLUG = 'userguide/introduction'

function docHref(slug: string) {
  return slug === DEFAULT_SLUG ? '/docs' : `/docs/${slug}`
}

function renderInline(
  text: string,
  keyPrefix: string,
  locale: Locale
): ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g)
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`
    if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
      return (
        <code
          key={key}
          className='rounded-[4px] border border-line/80 bg-surface px-1.5 py-0.5 font-mono text-[0.86em] leading-5 text-accent'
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
    const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (link) {
      const [, label, href] = link
      const className =
        'font-medium text-accent underline decoration-accent/30 underline-offset-4 transition-colors hover:decoration-accent'
      if (href.startsWith('/')) {
        return (
          <Link key={key} href={localePath(locale, href)} className={className}>
            {label}
          </Link>
        )
      }
      if (href.startsWith('#')) {
        return (
          <a key={key} href={href} className={className}>
            {label}
          </a>
        )
      }
      return (
        <a
          key={key}
          href={href}
          target='_blank'
          rel='noreferrer'
          className={className}
        >
          {label}
        </a>
      )
    }
    return token
  })
}

const calloutStyles = {
  info: {
    icon: Info,
    box: 'border-info/25 bg-info-soft/55',
    iconColor: 'text-info',
  },
  warning: {
    icon: AlertTriangle,
    box: 'border-warning/25 bg-warning-soft/55',
    iconColor: 'text-warning',
  },
  success: {
    icon: CheckCircle2,
    box: 'border-success/25 bg-success-soft/55',
    iconColor: 'text-success',
  },
} as const

function ErrorCatalogTable(props: { items: DocErrorCatalogItem[] }) {
  const { t } = useI18n()

  return (
    <div className='overflow-x-auto rounded-lg border border-line'>
      <table className='min-w-full text-left text-[12.5px]'>
        <thead className='bg-canvas/55 text-[10px] uppercase tracking-[0.12em] text-subtle'>
          <tr>
            <th className='whitespace-nowrap px-4 py-3 font-medium'>
              {t('docs.errorCatalog.code')}
            </th>
            <th className='whitespace-nowrap px-4 py-3 font-medium'>
              {t('docs.errorCatalog.category')}
            </th>
            <th className='whitespace-nowrap px-4 py-3 font-medium'>
              {t('docs.errorCatalog.httpStatus')}
            </th>
            <th className='whitespace-nowrap px-4 py-3 font-medium'>
              {t('docs.errorCatalog.retryable')}
            </th>
            <th className='px-4 py-3 font-medium'>
              {t('docs.errorCatalog.message')}
            </th>
          </tr>
        </thead>
        <tbody className='divide-y divide-line'>
          {props.items.map((item) => {
            const categoryKey = `console.errorRules.category.${item.category}`
            const categoryLabel = t(categoryKey)
            return (
              <tr
                key={item.code}
                className='transition-colors hover:bg-accent/[0.025]'
              >
                <td className='whitespace-nowrap px-4 py-3 align-top font-mono text-[11px] leading-6 text-accent'>
                  {item.code}
                </td>
                <td className='px-4 py-3 align-top'>
                  <Badge variant='outline' className='whitespace-nowrap'>
                    {categoryLabel === categoryKey ? item.category : categoryLabel}
                  </Badge>
                </td>
                <td className='whitespace-nowrap px-4 py-3 align-top font-mono text-[11px] leading-6 text-ink'>
                  {item.http_status}
                </td>
                <td className='px-4 py-3 align-top'>
                  <Badge
                    variant={item.retryable ? 'warning' : 'default'}
                    className='whitespace-nowrap'
                  >
                    {item.retryable
                      ? t('docs.errorCatalog.retryableYes')
                      : t('docs.errorCatalog.retryableNo')}
                  </Badge>
                </td>
                <td className='min-w-[240px] px-4 py-3 align-top leading-6 text-muted'>
                  {item.message}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function DocsBlockView(props: {
  block: DocBlock
  locale: Locale
  blockKey: string
  errorCatalog: DocErrorCatalogItem[]
}) {
  const { block, locale, blockKey, errorCatalog } = props

  if (block.type === 'paragraph') {
    return (
      <p className='text-[14px] leading-7 text-muted'>
        {renderInline(block.text, blockKey, locale)}
      </p>
    )
  }

  if (block.type === 'subheading') {
    return (
      <h3 className='pt-1 text-[15px] font-semibold tracking-[-0.01em] text-ink'>
        {renderInline(block.text, blockKey, locale)}
      </h3>
    )
  }

  if (block.type === 'list') {
    if (block.ordered) {
      return (
        <ol className='space-y-2.5'>
          {block.items.map((item, index) => (
            <li
              key={`${blockKey}-${index}`}
              className='flex gap-3 text-[14px] leading-7 text-muted'
            >
              <span className='mt-0.5 w-5 shrink-0 font-mono text-[11px] leading-7 text-accent'>
                {String(index + 1).padStart(2, '0')}
              </span>
              <span>{renderInline(item, `${blockKey}-${index}`, locale)}</span>
            </li>
          ))}
        </ol>
      )
    }
    return (
      <ul className='space-y-2.5'>
        {block.items.map((item, index) => (
          <li
            key={`${blockKey}-${index}`}
            className='flex gap-3 text-[14px] leading-7 text-muted'
          >
            <span className='mt-[11px] size-1.5 shrink-0 rounded-full bg-accent/80 shadow-[0_0_10px_-1px_var(--accent)]' />
            <span>{renderInline(item, `${blockKey}-${index}`, locale)}</span>
          </li>
        ))}
      </ul>
    )
  }

  if (block.type === 'steps') {
    return (
      <ol className='relative ml-2 space-y-5 border-l border-line/80 pl-6'>
        {block.items.map((step, index) => (
          <li key={`${blockKey}-${index}`} className='relative'>
            <span className='absolute -left-[35px] top-0 grid size-6 place-items-center rounded-full border border-accent/30 bg-canvas font-mono text-[10px] text-accent shadow-[0_0_16px_-6px_var(--accent)]'>
              {index + 1}
            </span>
            <p className='text-[13.5px] font-medium text-ink'>
              {renderInline(step.title, `${blockKey}-title-${index}`, locale)}
            </p>
            <p className='mt-1 text-[13.5px] leading-6 text-muted'>
              {renderInline(step.text, `${blockKey}-text-${index}`, locale)}
            </p>
          </li>
        ))}
      </ol>
    )
  }

  if (block.type === 'code') {
    return (
      <div className='pt-1'>
        <CodeBlock label={block.label} code={block.code} />
      </div>
    )
  }

  if (block.type === 'table') {
    return (
      <div className='overflow-x-auto rounded-lg border border-line'>
        <table className='min-w-full text-left text-[12.5px]'>
          <thead className='bg-canvas/55 text-[10px] uppercase tracking-[0.12em] text-subtle'>
            <tr>
              {block.headers.map((header, index) => (
                <th
                  key={`${blockKey}-h-${index}`}
                  className='whitespace-nowrap px-4 py-3 font-medium'
                >
                  {renderInline(header, `${blockKey}-h-${index}`, locale)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className='divide-y divide-line'>
            {block.rows.map((row, rowIndex) => (
              <tr
                key={`${blockKey}-r-${rowIndex}`}
                className='transition-colors hover:bg-accent/[0.025]'
              >
                {row.map((cell, cellIndex) => (
                  <td
                    key={`${blockKey}-c-${rowIndex}-${cellIndex}`}
                    className={cn(
                      'px-4 py-3 align-top leading-6 text-muted',
                      cellIndex === 0 && 'font-medium text-ink'
                    )}
                  >
                    {renderInline(
                      cell,
                      `${blockKey}-c-${rowIndex}-${cellIndex}`,
                      locale
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  if (block.type === 'callout') {
    const style = calloutStyles[block.tone ?? 'info']
    const Icon = style.icon
    return (
      <div
        className={cn(
          'flex items-start gap-3 rounded-lg border px-4 py-3.5',
          style.box
        )}
      >
        <Icon className={cn('mt-1 size-4 shrink-0', style.iconColor)} />
        <div className='min-w-0'>
          {block.title ? (
            <p className='text-[13px] font-semibold text-ink'>{block.title}</p>
          ) : null}
          <p className='text-[13px] leading-6 text-muted'>
            {renderInline(block.text, `${blockKey}-callout`, locale)}
          </p>
        </div>
      </div>
    )
  }

  if (block.type === 'error_catalog') {
    return <ErrorCatalogTable items={errorCatalog} />
  }

  return (
    <div className='grid gap-3 sm:grid-cols-2'>
      {block.items.map((card, index) => {
        const cardClass =
          'group h-full p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:bg-accent/[0.035]'
        const body = (
          <>
            <div className='flex items-start justify-between gap-3'>
              <p className='text-[13px] font-medium text-ink transition-colors group-hover:text-accent'>
                {renderInline(
                  card.title,
                  `${blockKey}-card-title-${index}`,
                  locale
                )}
              </p>
              {card.href ? (
                <ArrowUpRight className='mt-0.5 size-3.5 shrink-0 text-subtle transition-colors group-hover:text-accent' />
              ) : null}
            </div>
            <p className='mt-2 text-[12px] leading-6 text-muted'>
              {renderInline(
                card.text,
                `${blockKey}-card-text-${index}`,
                locale
              )}
            </p>
          </>
        )

        if (!card.href) {
          return (
            <Card key={`${blockKey}-card-${index}`} className={cardClass}>
              {body}
            </Card>
          )
        }
        const external = card.external || /^https?:\/\//.test(card.href)
        return external ? (
          <a
            key={`${blockKey}-card-${index}`}
            href={card.href}
            target='_blank'
            rel='noreferrer'
            className='block'
          >
            <Card className={cardClass}>{body}</Card>
          </a>
        ) : (
          <Link
            key={`${blockKey}-card-${index}`}
            href={localePath(locale, card.href)}
            className='block'
          >
            <Card className={cardClass}>{body}</Card>
          </Link>
        )
      })}
    </div>
  )
}

function DocsSectionView(props: {
  section: DocSection
  locale: Locale
  errorCatalog: DocErrorCatalogItem[]
}) {
  return (
    <section
      id={props.section.id}
      className='scroll-mt-28 border-t border-line/70 pt-8 first:border-t-0 first:pt-0'
    >
      <h2 className='text-[20px] font-semibold tracking-[-0.025em] text-ink'>
        {props.section.title}
      </h2>
      <div className='mt-4 space-y-4'>
        {props.section.blocks.map((block, index) => (
          <DocsBlockView
            key={`${props.section.id}-${index}`}
            block={block}
            locale={props.locale}
            blockKey={`${props.section.id}-${index}`}
            errorCatalog={props.errorCatalog}
          />
        ))}
      </div>
    </section>
  )
}

function DocsSidebar(props: {
  locale: Locale
  pages: DocsNavPage[]
  currentSlug: string
  upstreamDocsUrl: string
  onSearch: () => void
  onNavigate?: () => void
}) {
  const { t } = useI18n()
  const groups = [
    {
      key: 'guide',
      label: t('docs.groupGuide'),
      icon: BookOpen,
      pages: props.pages.filter((page) => page.group === 'guide'),
    },
    {
      key: 'api',
      label: t('docs.groupApi'),
      icon: Braces,
      pages: props.pages.filter((page) => page.group === 'api'),
    },
  ]

  return (
    <div className='flex min-h-full flex-col'>
      <div className='flex items-center justify-between gap-2'>
        <Link
          href={localePath(props.locale, '/docs')}
          onClick={props.onNavigate}
          className='flex items-center gap-2 text-[13px] font-semibold tracking-[-0.01em] text-ink'
        >
          <span className='grid size-7 place-items-center rounded-md border border-accent/30 bg-accent/10 text-accent'>
            <BookOpen className='size-3.5' />
          </span>
          <span>{t('docs.title')}</span>
        </Link>
        <Badge variant='outline' className='font-mono text-[10px]'>
          v1
        </Badge>
      </div>

      <button
        type='button'
        onClick={props.onSearch}
        className='mt-5 flex h-9 w-full items-center gap-2 rounded-md border border-line bg-surface/60 px-3 text-left text-[12px] text-subtle transition-colors hover:border-accent/40 hover:bg-surface hover:text-ink'
      >
        <Search className='size-3.5 shrink-0' />
        <span className='flex-1 truncate'>{t('docs.searchPlaceholder')}</span>
        <kbd className='rounded border border-line bg-canvas/70 px-1.5 py-0.5 font-mono text-[9px] text-subtle'>
          ⌘K
        </kbd>
      </button>

      <nav className='mt-6 flex-1 space-y-6' aria-label={t('docs.title')}>
        {groups.map((group) => {
          const Icon = group.icon
          return (
            <div key={group.key}>
              <p className='flex items-center gap-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle'>
                <Icon className='size-3' />
                {group.label}
              </p>
              <ul className='mt-2 space-y-0.5'>
                {group.pages.map((item) => {
                  const active = item.slug === props.currentSlug
                  return (
                    <li key={item.slug}>
                      <Link
                        href={localePath(props.locale, docHref(item.slug))}
                        onClick={props.onNavigate}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'group flex items-start gap-2.5 rounded-md px-2.5 py-1.5 text-[12.5px] leading-5 transition-colors',
                          active
                            ? 'bg-accent/10 font-medium text-accent'
                            : 'text-muted hover:bg-ink/[0.04] hover:text-ink'
                        )}
                      >
                        <span
                          className={cn(
                            'mt-[7px] size-1 shrink-0 rounded-full transition-colors',
                            active
                              ? 'bg-accent shadow-[0_0_8px_var(--accent)]'
                              : 'bg-line-strong group-hover:bg-accent/60'
                          )}
                        />
                        <span>{item.title}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </nav>

      <div className='mt-6 space-y-0.5 border-t border-line/70 pt-4'>
        <Link
          href={localePath(props.locale, '/console')}
          onClick={props.onNavigate}
          className='flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[11.5px] text-muted transition-colors hover:bg-accent/5 hover:text-accent'
        >
          <KeyRound className='size-3.5' />
          {t('docs.openConsole')}
          <ArrowUpRight className='ml-auto size-3' />
        </Link>
        <a
          href={props.upstreamDocsUrl}
          target='_blank'
          rel='noreferrer'
          onClick={props.onNavigate}
          className='flex items-center gap-2 rounded-md px-2.5 py-1.5 text-[11.5px] text-muted transition-colors hover:bg-accent/5 hover:text-accent'
        >
          <Terminal className='size-3.5' />
          {t('docs.externalDocs')}
          <ArrowUpRight className='ml-auto size-3' />
        </a>
      </div>
    </div>
  )
}

function IntroPanel(props: {
  locale: Locale
  origin: string
  brandName: string
  model: string
  modelCount: number
}) {
  const { t } = useI18n()

  return (
    <div className='mt-8 overflow-hidden rounded-xl border border-line bg-surface/45 backdrop-blur-xl'>
      <div className='grid gap-px bg-line/80 sm:grid-cols-[1.4fr_1fr_1fr]'>
        <div className='bg-canvas/65 p-4'>
          <p className='text-[10px] font-medium uppercase tracking-[0.15em] text-subtle'>
            {t('docs.baseUrl')}
          </p>
          <code className='mt-2 block break-all font-mono text-[12px] leading-5 text-accent'>
            {props.origin}/v1
          </code>
        </div>
        <div className='bg-canvas/65 p-4'>
          <p className='text-[10px] font-medium uppercase tracking-[0.15em] text-subtle'>
            {t('docs.exampleModel')}
          </p>
          <code className='mt-2 block break-all font-mono text-[12px] leading-5 text-ink'>
            {props.model}
          </code>
        </div>
        <div className='bg-canvas/65 p-4'>
          <p className='text-[10px] font-medium uppercase tracking-[0.15em] text-subtle'>
            {t('docs.availableModels')}
          </p>
          <p className='mt-2 font-display text-[1.35rem] font-semibold leading-5 text-ink'>
            {props.modelCount}
          </p>
        </div>
      </div>
      <div className='flex flex-wrap items-center gap-2 border-t border-line/70 bg-surface/30 p-4'>
        <Button asChild size='sm'>
          <Link href={localePath(props.locale, '/docs/userguide/quickstart')}>
            {t('docs.quickstart')}
            <ArrowRight className='size-3.5' />
          </Link>
        </Button>
        <Button asChild variant='outline' size='sm'>
          <Link href={localePath(props.locale, '/console/keys')}>
            {t('docs.createKey')}
          </Link>
        </Button>
        <span className='ml-auto hidden items-center gap-1.5 text-[10px] text-subtle sm:inline-flex'>
          <span className='size-1.5 rounded-full bg-success' />
          {props.brandName}
        </span>
      </div>
    </div>
  )
}

export function DocsView(props: {
  locale: Locale
  page: DocPage
  pages: DocsNavPage[]
  searchEntries: DocsSearchEntry[]
  origin: string
  brandName: string
  model: string
  modelCount: number
  errorCatalog: DocErrorCatalogItem[]
  upstreamDocsUrl: string
  showFallbackNotice: boolean
}) {
  const { t, locale } = useI18n()
  const router = useRouter()
  const [searchOpen, setSearchOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeSection, setActiveSection] = useState(
    props.page.sections[0]?.id ?? ''
  )
  const searchInputRef = useRef<HTMLInputElement>(null)

  const currentIndex = props.pages.findIndex(
    (item) => item.slug === props.page.slug
  )
  const previous = currentIndex > 0 ? props.pages[currentIndex - 1] : undefined
  const next =
    currentIndex >= 0 && currentIndex < props.pages.length - 1
      ? props.pages[currentIndex + 1]
      : undefined

  const normalizedQuery = query.trim().toLowerCase()
  const results = useMemo(() => {
    if (!normalizedQuery) return props.searchEntries
    const terms = normalizedQuery.split(/\s+/).filter(Boolean)
    return props.searchEntries
      .filter((entry) => {
        const haystack =
          `${entry.title} ${entry.description} ${entry.text}`.toLowerCase()
        return terms.every((term) => haystack.includes(term))
      })
      .slice(0, 12)
  }, [normalizedQuery, props.searchEntries])

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === 'k'
      ) {
        event.preventDefault()
        setSearchOpen((value) => !value)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  useEffect(() => {
    const headings = props.page.sections
      .map((section) => document.getElementById(section.id))
      .filter((element): element is HTMLElement => Boolean(element))
    if (headings.length === 0) return
    let frame = 0

    const updateActiveSection = () => {
      frame = 0
      let current = headings[0].id
      for (const heading of headings) {
        if (heading.getBoundingClientRect().top <= 140) current = heading.id
      }
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 8
      ) {
        current = headings[headings.length - 1].id
      }
      setActiveSection(current)
    }
    const scheduleUpdate = () => {
      if (!frame) frame = window.requestAnimationFrame(updateActiveSection)
    }

    scheduleUpdate()
    window.addEventListener('scroll', scheduleUpdate, { passive: true })
    window.addEventListener('resize', scheduleUpdate)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      window.removeEventListener('scroll', scheduleUpdate)
      window.removeEventListener('resize', scheduleUpdate)
    }
  }, [props.page.slug, props.page.sections])

  function closeSearch() {
    setSearchOpen(false)
    setQuery('')
  }

  function handleSearchOpenChange(open: boolean) {
    setSearchOpen(open)
    if (!open) setQuery('')
  }

  function openSearchFromMobile() {
    setMobileOpen(false)
    setSearchOpen(true)
  }

  function goToDoc(slug: string) {
    router.push(localePath(locale, docHref(slug)))
    closeSearch()
  }

  const isIntro = props.page.slug === DEFAULT_SLUG
  const groupLabel =
    props.page.group === 'guide' ? t('docs.groupGuide') : t('docs.groupApi')

  return (
    <div className='relative min-h-[calc(100vh-68px)]'>
      <div
        aria-hidden
        className='pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_70%_100%_at_50%_0%,color-mix(in_oklab,var(--accent)_8%,transparent),transparent_75%)]'
      />
      <div className='relative mx-auto w-full max-w-[1500px] px-4 md:px-6 lg:px-8'>
        <div className='grid lg:grid-cols-[250px_minmax(0,1fr)] xl:grid-cols-[250px_minmax(0,1fr)_220px]'>
          <aside className='hidden lg:block'>
            <div className='sticky top-[68px] h-[calc(100vh-68px)] overflow-y-auto border-r border-line/70 py-7 pr-5'>
              <DocsSidebar
                locale={locale}
                pages={props.pages}
                currentSlug={props.page.slug}
                upstreamDocsUrl={props.upstreamDocsUrl}
                onSearch={() => setSearchOpen(true)}
              />
            </div>
          </aside>

          <div className='min-w-0 lg:px-9 xl:px-12'>
            <div className='sticky top-[68px] z-30 -mx-4 flex items-center gap-2 border-b border-line/70 bg-canvas/85 px-4 py-2.5 backdrop-blur-xl md:-mx-6 md:px-6 lg:hidden'>
              <Button
                variant='outline'
                size='sm'
                onClick={() => setMobileOpen(true)}
              >
                <Menu className='size-3.5' />
                {t('docs.title')}
              </Button>
              <button
                type='button'
                onClick={() => setSearchOpen(true)}
                className='flex h-8 min-w-0 flex-1 items-center gap-2 rounded-sm border border-line bg-surface/50 px-2.5 text-left text-[12px] text-subtle transition-colors hover:border-accent/40 hover:text-ink'
              >
                <Search className='size-3.5 shrink-0' />
                <span className='flex-1 truncate'>
                  {t('docs.searchPlaceholder')}
                </span>
              </button>
            </div>

            <div className='py-8 lg:py-10'>
              <article className='mx-auto max-w-3xl pb-10'>
                <header>
                  <div className='flex flex-wrap items-center gap-1.5 text-[11px] text-subtle'>
                    <Link
                      href={localePath(locale, '/docs')}
                      className='transition-colors hover:text-accent'
                    >
                      {t('docs.title')}
                    </Link>
                    <ChevronRight className='size-3' />
                    <span>{groupLabel}</span>
                  </div>
                  <div className='mt-5 flex flex-wrap items-center gap-2'>
                    <Badge variant='accent'>{groupLabel}</Badge>
                    <Badge variant='outline'>v1</Badge>
                  </div>
                  <h1 className='mt-4 text-balance text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-[1.05] tracking-[-0.04em] text-ink'>
                    {props.page.title}
                  </h1>
                  <p className='mt-4 max-w-2xl text-[15px] leading-7 text-muted'>
                    {props.page.description}
                  </p>
                  {isIntro ? (
                    <IntroPanel
                      locale={locale}
                      origin={props.origin}
                      brandName={props.brandName}
                      model={props.model}
                      modelCount={props.modelCount}
                    />
                  ) : null}
                </header>

                {props.showFallbackNotice ? (
                  <div className='mt-6 flex items-start gap-3 rounded-lg border border-info/25 bg-info-soft/55 px-4 py-3 text-[12px] leading-6 text-muted'>
                    <Info className='mt-1 size-4 shrink-0 text-info' />
                    <p>{t('docs.fallbackNotice')}</p>
                  </div>
                ) : null}

                <div className='mt-10 space-y-10'>
                  {props.page.sections.map((section) => (
                    <DocsSectionView
                      key={section.id}
                      section={section}
                      locale={locale}
                      errorCatalog={props.errorCatalog}
                    />
                  ))}
                </div>

                {previous || next ? (
                  <nav className='mt-14 grid gap-3 border-t border-line/70 pt-6 sm:grid-cols-2'>
                    {previous ? (
                      <Link
                        href={localePath(locale, docHref(previous.slug))}
                        className='group flex flex-col gap-1.5 rounded-lg border border-line bg-surface/40 p-4 transition-colors hover:border-accent/40 hover:bg-accent/5'
                      >
                        <span className='inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-subtle'>
                          <ArrowLeft className='size-3 transition-transform group-hover:-translate-x-0.5' />
                          {t('docs.previous')}
                        </span>
                        <span className='text-[13px] font-medium text-ink transition-colors group-hover:text-accent'>
                          {previous.title}
                        </span>
                      </Link>
                    ) : (
                      <span className='hidden sm:block' />
                    )}
                    {next ? (
                      <Link
                        href={localePath(locale, docHref(next.slug))}
                        className='group flex flex-col items-end gap-1.5 rounded-lg border border-line bg-surface/40 p-4 text-right transition-colors hover:border-accent/40 hover:bg-accent/5'
                      >
                        <span className='inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.16em] text-subtle'>
                          {t('docs.next')}
                          <ArrowRight className='size-3 transition-transform group-hover:translate-x-0.5' />
                        </span>
                        <span className='text-[13px] font-medium text-ink transition-colors group-hover:text-accent'>
                          {next.title}
                        </span>
                      </Link>
                    ) : null}
                  </nav>
                ) : null}
              </article>
            </div>
          </div>

          <aside className='hidden xl:block'>
            <div className='sticky top-[68px] h-[calc(100vh-68px)] overflow-y-auto py-10 pl-5'>
              <p className='text-[10px] font-semibold uppercase tracking-[0.16em] text-subtle'>
                {t('docs.onThisPage')}
              </p>
              <ul className='mt-3 space-y-1 border-l border-line/70'>
                {props.page.sections.map((section) => {
                  const active = activeSection === section.id
                  return (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        aria-current={active ? 'location' : undefined}
                        className={cn(
                          '-ml-px block border-l py-1.5 pl-3 text-[12px] leading-5 transition-colors',
                          active
                            ? 'border-accent font-medium text-accent'
                            : 'border-transparent text-muted hover:border-line-strong hover:text-ink'
                        )}
                      >
                        {section.title}
                      </a>
                    </li>
                  )
                })}
              </ul>
              <div className='mt-8 space-y-1 border-t border-line/70 pt-4'>
                <Link
                  href={localePath(locale, '/models')}
                  className='flex items-center gap-2 rounded-md py-1.5 text-[11.5px] text-muted transition-colors hover:text-accent'
                >
                  <FileText className='size-3.5' />
                  {t('nav.models')}
                </Link>
                <Link
                  href={localePath(locale, '/pricing')}
                  className='flex items-center gap-2 rounded-md py-1.5 text-[11.5px] text-muted transition-colors hover:text-accent'
                >
                  <Braces className='size-3.5' />
                  {t('nav.pricing')}
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </div>

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent
          showClose={false}
          className='left-0 top-0 h-[100dvh] w-[88vw] max-w-[320px] translate-x-0 translate-y-0 overflow-y-auto rounded-none border-y-0 border-l-0 border-r border-line bg-canvas p-5'
        >
          <div className='mb-5 flex items-center justify-between gap-3'>
            <DialogHeader className='mb-0 space-y-0 pr-0'>
              <DialogTitle className='text-[14px]'>
                {t('docs.mobileMenu')}
              </DialogTitle>
              <DialogDescription className='sr-only'>
                {t('docs.mobileMenu')}
              </DialogDescription>
            </DialogHeader>
            <DialogClose
              aria-label={t('common.close')}
              className='rounded-sm p-1.5 text-muted transition-colors hover:bg-ink/5 hover:text-ink'
            >
              <span aria-hidden className='text-base leading-none'>
                ×
              </span>
            </DialogClose>
          </div>
          <DocsSidebar
            locale={locale}
            pages={props.pages}
            currentSlug={props.page.slug}
            upstreamDocsUrl={props.upstreamDocsUrl}
            onSearch={openSearchFromMobile}
            onNavigate={() => setMobileOpen(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={searchOpen} onOpenChange={handleSearchOpenChange}>
        <DialogContent
          showClose={false}
          className='max-w-2xl gap-0 overflow-hidden p-0'
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            searchInputRef.current?.focus()
          }}
        >
          <div className='flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3'>
            <DialogHeader className='mb-0 space-y-0'>
              <DialogTitle className='flex items-center gap-2 text-[14px]'>
                <Search className='size-4 text-accent' />
                {t('docs.searchTitle')}
              </DialogTitle>
              <DialogDescription className='sr-only'>
                {t('docs.searchHint')}
              </DialogDescription>
            </DialogHeader>
            <DialogClose
              aria-label={t('common.close')}
              className='rounded-sm p-1.5 text-muted transition-colors hover:bg-ink/5 hover:text-ink'
            >
              <span aria-hidden className='text-base leading-none'>
                ×
              </span>
            </DialogClose>
          </div>

          <div className='px-4 pt-3'>
            <div className='relative'>
              <Search className='absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-subtle' />
              <Input
                ref={searchInputRef}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === 'Enter' &&
                    query.trim() &&
                    results[0]
                  ) {
                    event.preventDefault()
                    goToDoc(results[0].slug)
                  }
                }}
                placeholder={t('docs.searchPlaceholder')}
                aria-label={t('docs.searchPlaceholder')}
                className='h-9 pl-9 text-[13px]'
              />
            </div>
            <p className='mt-2 text-[11px] leading-5 text-subtle'>
              {t('docs.searchHint')}
            </p>
          </div>

          <div className='mt-3 max-h-[55vh] overflow-y-auto border-t border-line/70 p-2'>
            {results.length > 0 ? (
              <>
                <p className='px-2.5 py-1.5 text-[10px] uppercase tracking-[0.14em] text-subtle'>
                  {t('docs.searchResults', { count: results.length })}
                </p>
                <div className='space-y-0.5'>
                  {results.map((entry) => (
                    <button
                      key={entry.slug}
                      type='button'
                      onClick={() => goToDoc(entry.slug)}
                      className='flex w-full items-start gap-3 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-accent/[0.07] focus-visible:bg-accent/[0.07] focus-visible:outline-none'
                    >
                      <span className='mt-0.5 grid size-7 shrink-0 place-items-center rounded border border-line bg-canvas/60 text-subtle'>
                        {entry.group === 'api' ? (
                          <Braces className='size-3.5' />
                        ) : (
                          <FileText className='size-3.5' />
                        )}
                      </span>
                      <span className='min-w-0 flex-1'>
                        <span className='flex items-center gap-2'>
                          <span className='truncate text-[13px] font-medium text-ink'>
                            {entry.title}
                          </span>
                          <span className='shrink-0 rounded-full border border-line px-1.5 py-0.5 text-[9px] uppercase tracking-[0.1em] text-subtle'>
                            {entry.group === 'api'
                              ? t('docs.groupApi')
                              : t('docs.groupGuide')}
                          </span>
                        </span>
                        <span className='mt-0.5 line-clamp-2 block text-[11.5px] leading-5 text-muted'>
                          {entry.description}
                        </span>
                      </span>
                      <ChevronRight className='mt-1 size-3.5 shrink-0 text-subtle' />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className='px-4 py-10 text-center'>
                <SearchX className='mx-auto size-6 text-subtle' />
                <p className='mt-3 text-[13px] text-muted'>
                  {t('docs.searchEmpty')}
                </p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
