'use client'

import {
  ArrowUpRight,
  Check,
  ChevronDown,
  LayoutGrid,
  Rows3,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { useMemo, useState } from 'react'

import { ProviderMark } from '@/components/provider-mark'
import { ImpactPageHero } from '@/components/marketing/impact-page-hero'
import { AuroraBackground } from '@/components/aurora-background'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import type { PublicModel } from '@/lib/public-data'
import { cn } from '@/lib/utils'

type SortKey = 'name' | 'input' | 'output'

export function PricingPage(props: { locale: Locale; models: PublicModel[] }) {
  const { t } = useI18n()
  const [search, setSearch] = useState('')
  const [provider, setProvider] = useState('all')
  const [group, setGroup] = useState('all')
  const [capability, setCapability] = useState('all')
  const [sort, setSort] = useState<SortKey>('name')
  const [view, setView] = useState<'table' | 'cards'>('table')
  const [selected, setSelected] = useState<string[]>([])
  const [compareOpen, setCompareOpen] = useState(false)

  const providers = useMemo(
    () => Array.from(new Set(props.models.map((model) => model.provider))).sort(),
    [props.models]
  )
  const groups = useMemo(
    () => Array.from(new Set(props.models.flatMap((model) => model.groups))).sort(),
    [props.models]
  )
  const capabilities = useMemo(
    () =>
      Array.from(
        new Set(
          props.models.flatMap((model) => [
            ...model.tags,
            ...model.endpoints.map((endpoint) => endpoint.replace(/_/g, ' ')),
          ])
        )
      )
        .filter(Boolean)
        .sort()
        .slice(0, 16),
    [props.models]
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    const rows = props.models.filter((model) => {
      if (provider !== 'all' && model.provider !== provider) return false
      if (group !== 'all' && !model.groups.includes(group)) return false
      if (
        capability !== 'all' &&
        !model.tags.includes(capability) &&
        !model.endpoints.some((endpoint) => endpoint.replace(/_/g, ' ') === capability)
      ) {
        return false
      }
      if (!query) return true
      return (
        model.name.toLowerCase().includes(query) ||
        model.provider.toLowerCase().includes(query) ||
        model.description.toLowerCase().includes(query)
      )
    })

    return rows.sort((a, b) => {
      if (sort === 'input') return a.input - b.input
      if (sort === 'output') return a.output - b.output
      return a.name.localeCompare(b.name)
    })
  }, [props.models, provider, group, capability, search, sort])

  const selectedModels = props.models.filter((model) => selected.includes(model.id))
  const hasFilters =
    search !== '' || provider !== 'all' || group !== 'all' || capability !== 'all'
  const inputPrices = props.models.map((model) => model.input)
  const minInput = Math.min(...inputPrices)
  const maxInput = Math.max(...inputPrices)
  const minCache = Math.min(...props.models.map((model) => model.cache))
  const maxOutput = Math.max(...props.models.map((model) => model.output))
  const cacheRatio =
    props.models.reduce((sum, model) => sum + (model.input ? model.cache / model.input : 0), 0) /
    Math.max(1, props.models.length)

  function toggleSelected(id: string) {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      if (current.length >= 3) return current
      return [...current, id]
    })
  }

  function resetFilters() {
    setSearch('')
    setProvider('all')
    setGroup('all')
    setCapability('all')
  }

  return (
    <div className='relative isolate'>
      <ImpactPageHero
        kicker={t('nav.pricing')}
        title={t('pricing.title')}
        accent={t('pricing.accent')}
        description={t('pricing.subtitle')}
        word='RATES'
        aside={
          <div className='on-dark glow-card relative overflow-hidden rounded-xl p-5 shadow-[0_40px_120px_-60px_var(--accent)]'>
            <div className='flex items-center justify-between'>
              <span className='flex items-center gap-2 text-[9px] uppercase tracking-[0.18em] text-accent'>
                <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_8px_var(--accent)]' />
                live rate engine
              </span>
              <Badge variant='success'>streaming</Badge>
            </div>
            <p className='mt-5 text-[9px] uppercase tracking-[0.14em] text-subtle'>{t('pricing.input')}</p>
            <p className='mt-1 font-display text-[clamp(2rem,3vw,2.8rem)] font-semibold leading-none text-gradient'>
              ${minInput.toFixed(2)} — ${maxInput.toFixed(2)}
            </p>
            <div className='mt-5 grid grid-cols-3 gap-3 border-t border-line/60 pt-4'>
              <HeroMetric label={t('common.models')} value={String(props.models.length)} />
              <HeroMetric label={t('impact.providers')} value={String(providers.length)} />
              <HeroMetric label={t('pricing.cache')} value={`${Math.round(cacheRatio * 100)}%`} />
            </div>
            <div className='mt-5 rounded-sm border border-line/60 bg-[#03060d] p-3 font-mono text-[9px] leading-5 text-muted'>
              effective = upstream × group × cache
            </div>
          </div>
        }
      >
        <div className='flex flex-wrap gap-2'>
          <Badge variant='accent'>OpenAI-compatible</Badge>
          <Badge variant='outline'>cache-aware</Badge>
          <Badge variant='outline'>tier-aware</Badge>
          <Badge variant='outline'>task-aware</Badge>
        </div>
      </ImpactPageHero>

      <div className='w-full px-5 pb-24 pt-10 md:px-[5vw]'>
        <div className='rounded-lg border border-line bg-surface/50 backdrop-blur-xl'>
        <div className='flex flex-col gap-3 border-b border-line p-3 md:flex-row md:items-center'>
          <div className='relative flex-1'>
            <Search className='absolute left-3 top-1/2 size-4 -translate-y-1/2 text-subtle' />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('pricing.search')}
              className='pl-9'
              aria-label={t('pricing.search')}
            />
          </div>
          <div className='grid grid-cols-2 gap-2 md:flex md:items-center'>
            <Select value={provider} onValueChange={setProvider}>
              <SelectTrigger className='w-full md:w-[160px]' aria-label={t('pricing.provider')}>
                <SelectValue placeholder={t('pricing.provider')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>{t('pricing.provider')}: {t('common.all')}</SelectItem>
                {providers.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={group} onValueChange={setGroup}>
              <SelectTrigger className='w-full md:w-[140px]' aria-label={t('common.group')}>
                <SelectValue placeholder={t('common.group')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>{t('common.group')}: {t('common.all')}</SelectItem>
                {groups.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={capability} onValueChange={setCapability}>
              <SelectTrigger className='w-full md:w-[170px]' aria-label={t('pricing.capability')}>
                <SelectValue placeholder={t('pricing.capability')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='all'>{t('pricing.capability')}: {t('common.all')}</SelectItem>
                {capabilities.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={sort} onValueChange={(value) => setSort(value as SortKey)}>
              <SelectTrigger className='w-full md:w-[150px]' aria-label='Sort'>
                <SlidersHorizontal className='size-3.5 text-subtle' />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='name'>{t('common.name')}</SelectItem>
                <SelectItem value='input'>{t('pricing.input')}</SelectItem>
                <SelectItem value='output'>{t('pricing.output')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className='flex items-center gap-1 rounded-sm border border-line bg-canvas/60 p-0.5'>
            <button
              type='button'
              aria-label={t('pricing.table')}
              aria-pressed={view === 'table'}
              onClick={() => setView('table')}
              className={cn(
                'inline-flex size-8 items-center justify-center rounded-[4px] transition-colors',
                view === 'table' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              )}
            >
              <Rows3 className='size-4' />
            </button>
            <button
              type='button'
              aria-label={t('pricing.cards')}
              aria-pressed={view === 'cards'}
              onClick={() => setView('cards')}
              className={cn(
                'inline-flex size-8 items-center justify-center rounded-[4px] transition-colors',
                view === 'cards' ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'
              )}
            >
              <LayoutGrid className='size-4' />
            </button>
          </div>
        </div>

        {hasFilters ? (
          <div className='flex items-center justify-between gap-3 border-b border-line bg-canvas/40 px-4 py-2 text-[11px] text-muted'>
            <span>
              {filtered.length} of {props.models.length} models
            </span>
            <button
              type='button'
              onClick={resetFilters}
              className='inline-flex items-center gap-1 text-accent hover:underline'
            >
              <X className='size-3' />
              {t('pricing.reset')}
            </button>
          </div>
        ) : null}

        {filtered.length === 0 ? (
          <div className='flex flex-col items-center justify-center px-6 py-20 text-center'>
            <p className='text-sm font-medium'>{t('pricing.noResults')}</p>
            <Button variant='outline' size='sm' className='mt-4' onClick={resetFilters}>
              {t('pricing.reset')}
            </Button>
          </div>
        ) : view === 'table' ? (
          <div className='hidden md:block'>
            <Table>
              <TableHeader>
                <TableRow className='bg-canvas/40 hover:bg-canvas/40'>
                  <TableHead className='w-10 pl-4'>
                    <span className='sr-only'>Compare</span>
                  </TableHead>
                  <TableHead>{t('common.model')}</TableHead>
                  <TableHead>{t('pricing.provider')}</TableHead>
                  <TableHead>{t('pricing.context')}</TableHead>
                  <TableHead className='text-right'>{t('pricing.input')}</TableHead>
                  <TableHead className='text-right'>{t('pricing.output')}</TableHead>
                  <TableHead className='text-right'>{t('pricing.cache')}</TableHead>
                  <TableHead className='text-right'>{t('common.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((model) => (
                  <TableRow key={model.id} className='hover:bg-accent/[0.04]'>
                    <TableCell className='pl-4'>
                      <button
                        type='button'
                        aria-label={`Compare ${model.name}`}
                        aria-pressed={selected.includes(model.id)}
                        onClick={() => toggleSelected(model.id)}
                        className={cn(
                          'grid size-4 place-items-center rounded-[3px] border transition-colors',
                          selected.includes(model.id)
                            ? 'border-accent bg-accent text-accent-ink'
                            : 'border-line-strong text-transparent hover:border-accent/60'
                        )}
                      >
                        <Check className='size-2.5' />
                      </button>
                    </TableCell>
                    <TableCell>
                      <div className='flex items-center gap-3'>
                        <ProviderMark name={model.provider} />
                        <div className='min-w-0'>
                          <p className='truncate text-[13px] font-medium text-ink'>{model.name}</p>
                          <div className='mt-1 flex flex-wrap gap-1'>
                            {model.tags.slice(0, 2).map((tag) => (
                              <span key={tag} className='text-[10px] text-subtle'>
                                {tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className='text-muted'>{model.provider}</TableCell>
                    <TableCell className='font-mono text-[11px] text-muted'>{model.context}</TableCell>
                    <TableCell className='text-right font-mono text-[12px] tnum'>
                      ${model.input.toFixed(2)}
                    </TableCell>
                    <TableCell className='text-right font-mono text-[12px] tnum'>
                      ${model.output.toFixed(2)}
                    </TableCell>
                    <TableCell className='text-right font-mono text-[12px] text-muted tnum'>
                      ${model.cache.toFixed(3)}
                    </TableCell>
                    <TableCell className='text-right'>
                      <Link
                        href={localePath(props.locale, `/pricing/${model.id}`)}
                        className='inline-flex items-center gap-1 text-[11px] text-accent hover:underline'
                      >
                        {t('common.details')}
                        <ArrowUpRight className='size-3' />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className='grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-3'>
            {filtered.map((model) => (
              <article key={model.id} className='bg-surface/50 p-5 backdrop-blur-xl transition-colors hover:bg-accent/[0.04]'>
                <div className='flex items-start justify-between gap-3'>
                  <div className='flex items-center gap-3'>
                    <ProviderMark name={model.provider} />
                    <div>
                      <h3 className='text-[14px] font-medium'>{model.name}</h3>
                      <p className='text-[11px] text-subtle'>{model.provider}</p>
                    </div>
                  </div>
                  <button
                    type='button'
                    aria-label={`Compare ${model.name}`}
                    aria-pressed={selected.includes(model.id)}
                    onClick={() => toggleSelected(model.id)}
                    className={cn(
                      'grid size-4 place-items-center rounded-[3px] border transition-colors',
                      selected.includes(model.id)
                        ? 'border-accent bg-accent text-accent-ink'
                        : 'border-line-strong text-transparent hover:border-accent/60'
                    )}
                  >
                    <Check className='size-2.5' />
                  </button>
                </div>
                <p className='mt-4 line-clamp-2 min-h-10 text-[12px] leading-5 text-muted'>
                  {model.description}
                </p>
                <div className='mt-4 grid grid-cols-3 gap-2 rounded-sm border border-line bg-canvas/40 p-3'>
                  <Price label={t('pricing.input')} value={model.input} />
                  <Price label={t('pricing.output')} value={model.output} />
                  <Price label={t('pricing.cache')} value={model.cache} />
                </div>
                <div className='mt-4 flex items-center justify-between'>
                  <span className='font-mono text-[10px] text-subtle'>{model.context} context</span>
                  <Link
                    href={localePath(props.locale, `/pricing/${model.id}`)}
                    className='inline-flex items-center gap-1 text-[11px] text-accent hover:underline'
                  >
                    {t('common.details')}
                    <ArrowUpRight className='size-3' />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className='flex flex-col gap-2 border-t border-line bg-canvas/40 px-4 py-3 text-[10px] text-subtle sm:flex-row sm:items-center sm:justify-between'>
          <span>{t('pricing.billingNote')}</span>
          <span className='inline-flex items-center gap-1.5'>
            <span className='size-1.5 rounded-full bg-success' />
            {t('pricing.updated')} just now
          </span>
        </div>
      </div>

      <section className='on-dark relative mt-10 overflow-hidden rounded-xl border border-line/60 bg-[#03050a] p-8 md:p-12'>
        <AuroraBackground beams />
        <div aria-hidden className='surface-grid radial-fade absolute inset-0 opacity-50' />
        <span
          aria-hidden
          className='pointer-events-none absolute -right-4 top-2 select-none font-display text-[clamp(5rem,14vw,12rem)] font-bold uppercase leading-none tracking-[-0.08em] text-outline opacity-10'
        >
          METER
        </span>
        <div className='relative grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-end'>
          <div>
            <p className='flex items-center gap-2 text-[9px] uppercase tracking-[0.24em] text-accent'>
              <span className='size-1.5 animate-pulse rounded-full bg-accent shadow-[0_0_10px_var(--accent)]' />
              the billing model
            </p>
            <h2 className='mt-4 max-w-[16ch] text-[clamp(2rem,4.6vw,4.2rem)] font-semibold uppercase leading-[0.88] tracking-[-0.06em] text-gradient'>
              {t('home.feature3Title')}
            </h2>
            <p className='mt-4 max-w-xl text-[13px] leading-6 text-muted'>{t('pricing.billingNote')}</p>
            <div className='mt-6 flex flex-wrap gap-2'>
              <Badge variant='accent'>cache-aware</Badge>
              <Badge variant='outline'>tier-aware</Badge>
              <Badge variant='outline'>task-aware</Badge>
            </div>
          </div>
          <div className='grid gap-2 sm:grid-cols-3'>
            <BandMetric label={t('pricing.input')} value={`$${minInput.toFixed(2)}`} hint='from / 1M' />
            <BandMetric label={t('pricing.output')} value={`$${maxOutput.toFixed(2)}`} hint='up to / 1M' />
            <BandMetric label={t('pricing.cache')} value={`$${minCache.toFixed(3)}`} hint='from / 1M' />
          </div>
        </div>
      </section>

      {selected.length > 0 ? (
        <div className='fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-lg items-center justify-between gap-3 rounded-lg border border-accent/25 bg-surface/85 px-4 py-3 shadow-[0_0_48px_-16px_var(--accent)] backdrop-blur-xl'>
          <div className='flex items-center gap-2 text-[12px] text-muted'>
            <Badge variant='accent'>{selected.length}</Badge>
            selected for comparison
          </div>
          <div className='flex items-center gap-2'>
            <Button variant='ghost' size='sm' onClick={() => setSelected([])}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={() => setCompareOpen(true)}>
              {t('pricing.compare')}
              <ChevronDown className='size-3.5' />
            </Button>
          </div>
        </div>
      ) : null}

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className='max-w-3xl'>
          <DialogHeader>
            <DialogTitle>{t('pricing.compare')}</DialogTitle>
            <DialogDescription>{t('pricing.billingNote')}</DialogDescription>
          </DialogHeader>
          <div className='overflow-x-auto'>
            <table className='w-full text-[12px]'>
              <thead>
                <tr className='border-b border-line text-left text-[10px] uppercase tracking-[0.12em] text-subtle'>
                  <th className='py-2 pr-4 font-medium'>{t('common.model')}</th>
                  <th className='px-4 py-2 text-right font-medium'>{t('pricing.input')}</th>
                  <th className='px-4 py-2 text-right font-medium'>{t('pricing.output')}</th>
                  <th className='px-4 py-2 text-right font-medium'>{t('pricing.cache')}</th>
                  <th className='py-2 pl-4 text-right font-medium'>{t('pricing.context')}</th>
                </tr>
              </thead>
              <tbody>
                {selectedModels.map((model) => (
                  <tr key={model.id} className='border-b border-line last:border-0'>
                    <td className='py-3 pr-4'>
                      <p className='font-medium'>{model.name}</p>
                      <p className='text-[10px] text-subtle'>{model.provider}</p>
                    </td>
                    <td className='px-4 py-3 text-right font-mono tnum'>${model.input.toFixed(2)}</td>
                    <td className='px-4 py-3 text-right font-mono tnum'>${model.output.toFixed(2)}</td>
                    <td className='px-4 py-3 text-right font-mono text-muted tnum'>${model.cache.toFixed(3)}</td>
                    <td className='py-3 pl-4 text-right font-mono text-muted'>{model.context}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setCompareOpen(false)}>
              {t('common.close')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  )
}

function Price(props: { label: string; value: number }) {
  return (
    <div>
      <p className='text-[9px] uppercase tracking-[0.08em] text-subtle'>{props.label}</p>
      <p className='mt-1 font-mono text-[12px] tnum'>${props.value.toFixed(props.value < 1 ? 3 : 2)}</p>
    </div>
  )
}

function HeroMetric(props: { label: string; value: string }) {
  return (
    <div>
      <p className='font-display text-[1.1rem] font-semibold leading-none text-gradient'>{props.value}</p>
      <p className='mt-1 text-[8px] uppercase tracking-[0.12em] text-subtle'>{props.label}</p>
    </div>
  )
}

function BandMetric(props: { label: string; value: string; hint: string }) {
  return (
    <div className='rounded-lg border border-line/60 bg-surface/40 p-4 backdrop-blur-xl'>
      <p className='text-[8px] uppercase tracking-[0.12em] text-subtle'>{props.label}</p>
      <p className='mt-2 font-display text-[1.5rem] font-semibold leading-none text-gradient'>{props.value}</p>
      <p className='mt-1 text-[8px] uppercase tracking-[0.1em] text-subtle'>{props.hint}</p>
    </div>
  )
}
