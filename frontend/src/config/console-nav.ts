import {
  Activity,
  BellRing,
  BadgePercent,
  Box,
  Cable,
  ClipboardList,
  CreditCard,
  FlaskConical,
  Gauge,
  HardDrive,
  KeyRound,
  ListOrdered,
  LayoutDashboard,
  ListTodo,
  MessageSquare,
  PlugZap,
  Radio,
  ScrollText,
  SearchCheck,
  ServerCog,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  User,
  Users,
  Wallet,
  Wrench,
  Workflow,
} from 'lucide-react'

export type ConsoleNavItem = {
  key: string
  href: string
  icon: typeof Activity
  adminOnly?: boolean
  superAdminOnly?: boolean
  exact?: boolean
}

export type ConsoleNavGroup = {
  key: string
  items: ConsoleNavItem[]
}

export const consoleNav: ConsoleNavGroup[] = [
  {
    key: 'console.nav.chat',
    items: [
      { key: 'console.nav.playground', href: '/console/playground', icon: FlaskConical },
      { key: 'console.nav.chatPresets', href: '/console/chat', icon: MessageSquare },
    ],
  },
  {
    key: 'console.nav.general',
    items: [
      { key: 'console.nav.overview', href: '/console', icon: Activity, exact: true },
      { key: 'console.nav.dashboard', href: '/console/analytics', icon: LayoutDashboard },
      { key: 'console.nav.keys', href: '/console/keys', icon: KeyRound },
      { key: 'console.nav.logs', href: '/console/logs', icon: ScrollText },
      { key: 'console.nav.audit', href: '/console/logs/audit', icon: ClipboardList },
      { key: 'console.nav.tasks', href: '/console/logs/tasks', icon: ListTodo },
    ],
  },
  {
    key: 'console.nav.personal',
    items: [
      { key: 'console.nav.wallet', href: '/console/wallet', icon: Wallet },
      { key: 'console.nav.subscriptions', href: '/console/subscriptions', icon: CreditCard },
      { key: 'console.nav.profile', href: '/console/profile', icon: User },
      { key: 'console.nav.security', href: '/console/security', icon: ShieldCheck },
    ],
  },
  {
    key: 'console.nav.admin',
    items: [
      { key: 'console.nav.channels', href: '/console/channels', icon: Radio, adminOnly: true },
      { key: 'console.nav.models', href: '/console/models', icon: Box, adminOnly: true },
      { key: 'console.nav.users', href: '/console/users', icon: Users, adminOnly: true },
      { key: 'console.nav.redemption', href: '/console/redemption', icon: Ticket, adminOnly: true },
      { key: 'console.nav.systemInfo', href: '/console/system-info', icon: ServerCog, superAdminOnly: true },
      { key: 'console.nav.maintenance', href: '/console/maintenance', icon: Wrench, superAdminOnly: true },
      { key: 'console.nav.plugins', href: '/console/plugins', icon: PlugZap, superAdminOnly: true },
      { key: 'console.nav.requestProcessing', href: '/console/request-processing', icon: Workflow, superAdminOnly: true },
      { key: 'console.nav.errorRules', href: '/console/error-rules', icon: ShieldAlert, adminOnly: true },
      { key: 'console.nav.fileStorage', href: '/console/file-storage', icon: HardDrive, adminOnly: true },
      { key: 'console.nav.monitor', href: '/console/monitor', icon: Gauge, adminOnly: true },
      { key: 'console.nav.queue', href: '/console/queue', icon: ListOrdered, adminOnly: true },
      { key: 'console.nav.alerts', href: '/console/alerts', icon: BellRing, adminOnly: true },
      { key: 'console.nav.discounts', href: '/console/discounts', icon: BadgePercent, adminOnly: true },
      { key: 'console.nav.integration', href: '/console/integration', icon: Cable, adminOnly: true },
      { key: 'console.nav.seo', href: '/console/settings/seo', icon: SearchCheck, superAdminOnly: true },
      { key: 'console.nav.settings', href: '/console/settings', icon: Settings, superAdminOnly: true },
    ],
  },
]

export function findNavItem(pathname: string): { item: ConsoleNavItem; group: ConsoleNavGroup } | null {
  let best: { item: ConsoleNavItem; group: ConsoleNavGroup; length: number } | null = null
  for (const group of consoleNav) {
    for (const item of group.items) {
      const match = item.exact
        ? pathname === item.href
        : pathname === item.href || pathname.startsWith(`${item.href}/`)
      if (match && (!best || item.href.length > best.length)) {
        best = { item, group, length: item.href.length }
      }
    }
  }
  return best
}
