'use client'

import { Command } from 'cmdk'
import { ArrowRight, Moon, Search, Sun } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useTheme } from '@/components/theme-provider'

import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { consoleNav } from '@/config/console-nav'
import { localePath, type Locale } from '@/i18n/config'
import { useI18n } from '@/i18n/provider'
import { isAdmin, isSuperAdmin, useAuthStore } from '@/stores/auth'

export function CommandMenu(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  locale: Locale
}) {
  const { t } = useI18n()
  const router = useRouter()
  const user = useAuthStore((state) => state.user)
  const { theme, setTheme } = useTheme()
  const admin = isAdmin(user)
  const superAdmin = isSuperAdmin(user)

  function go(href: string) {
    props.onOpenChange(false)
    router.push(localePath(props.locale, href))
  }

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className='max-w-xl overflow-hidden p-0' showClose={false}>
        <DialogTitle className='sr-only'>Command menu</DialogTitle>
        <Command
          loop
          className='[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[9px] [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.16em] [&_[cmdk-group-heading]]:text-subtle'
        >
          <div className='flex items-center gap-2 border-b border-line px-3.5'>
            <Search className='size-4 text-subtle' />
            <Command.Input
              autoFocus
              placeholder='Search pages and actions…'
              className='h-12 w-full bg-transparent text-[13px] outline-none placeholder:text-subtle'
            />
            <kbd className='rounded-[4px] border border-line px-1.5 py-0.5 font-mono text-[9px] text-subtle'>
              ESC
            </kbd>
          </div>
          <Command.List className='max-h-[360px] overflow-y-auto p-2'>
            <Command.Empty className='px-3 py-8 text-center text-[12px] text-muted'>
              No results.
            </Command.Empty>
            {consoleNav.map((group) => {
              const items = group.items.filter((item) => {
                if (item.superAdminOnly) return superAdmin
                if (item.adminOnly) return admin
                return true
              })
              if (!items.length) return null
              return (
                <Command.Group key={group.key} heading={t(group.key)}>
                  {items.map((item) => {
                    const Icon = item.icon
                    return (
                      <Command.Item
                        key={item.href}
                        value={`${t(item.key)} ${item.href}`}
                        onSelect={() => go(item.href)}
                        className='flex cursor-pointer items-center gap-2.5 rounded-[6px] px-3 py-2 text-[12.5px] text-ink data-[selected=true]:bg-accent-soft data-[selected=true]:text-accent-strong'
                      >
                        <Icon className='size-4 text-subtle' />
                        {t(item.key)}
                        <ArrowRight className='ml-auto size-3 text-subtle' />
                      </Command.Item>
                    )
                  })}
                </Command.Group>
              )
            })}
            <Command.Separator className='my-2 h-px bg-line' />
            <Command.Group heading='Appearance'>
              <Command.Item
                onSelect={() => {
                  setTheme(theme === 'dark' ? 'light' : 'dark')
                  props.onOpenChange(false)
                }}
                className='flex cursor-pointer items-center gap-2.5 rounded-[6px] px-3 py-2 text-[12.5px] data-[selected=true]:bg-ink/[0.05]'
              >
                {theme === 'dark' ? <Sun className='size-4 text-subtle' /> : <Moon className='size-4 text-subtle' />}
                Toggle theme
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
