'use client'

import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  MoreHorizontal,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { ConsolePageHeader, StatCard } from '@/components/console/page-header'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input, Label, Textarea } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useQuotaPerUnit } from '@/features/console/analytics/analytics-hooks'
import { SecureVerificationDialog } from '@/features/auth/secure-verification'
import { SearchableCombobox } from '@/features/console/models/model-selectors'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'
import { formatCurrency, formatDate, initials } from '@/lib/utils'
import { useRemote } from '@/lib/use-remote'
import { isSuperAdmin, useAuthStore } from '@/stores/auth'

type UserRow = {
  id: number
  username: string
  display_name: string
  email: string
  role: number
  group: string
  quota: number
  used_quota: number
  status: number
  remark?: string
  created_at: number
  last_login_at?: number
}

type PageResponse = {
  items: UserRow[]
  total: number
  page: number
  page_size: number
}

const emptyPage: PageResponse = { items: [], total: 0, page: 1, page_size: 20 }

type FormState = {
  username: string
  password: string
  displayName: string
  group: string
  remark: string
  role: string
}

const emptyForm: FormState = {
  username: '',
  password: '',
  displayName: '',
  group: 'default',
  remark: '',
  role: '1',
}

export function UsersPage() {
  const { t, locale } = useI18n()
  const currentUser = useAuthStore((state) => state.user)
  const superAdmin = isSuperAdmin(currentUser)
  const quotaPerUnit = useQuotaPerUnit()

  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [applied, setApplied] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<UserRow | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [quotaTarget, setQuotaTarget] = useState<UserRow | null>(null)
  const [quotaMode, setQuotaMode] = useState<'add' | 'subtract' | 'override'>('add')
  const [quotaValue, setQuotaValue] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null)
  const [verify, setVerify] = useState<{
    scope: string
    context: Record<string, unknown>
    run: (proof: string) => void
  } | null>(null)

  const path = applied
    ? `/api/user/search?keyword=${encodeURIComponent(applied)}&p=${page}&page_size=20`
    : `/api/user/?p=${page}&page_size=20`
  const remote = useRemote<PageResponse>(path, emptyPage)
  const groupsRemote = useRemote<string[]>('/api/group/', [])
  const groupOptions = useMemo(() => {
    const groups = new Set<string>(['default'])
    for (const group of groupsRemote.data ?? []) {
      if (group) groups.add(group)
    }
    if (form.group.trim()) groups.add(form.group.trim())
    return [...groups].sort((left, right) => left.localeCompare(right))
  }, [form.group, groupsRemote.data])
  const rows = useMemo(() => remote.data.items ?? [], [remote.data.items])
  const total = remote.data.total ?? 0
  const pageSize = remote.data.page_size || 20
  const pages = Math.max(1, Math.ceil(total / pageSize))

  const stats = useMemo(() => {
    const enabled = rows.filter((user) => user.status === 1).length
    const usedQuota = rows.reduce((sum, user) => sum + (user.used_quota || 0), 0)
    return { enabled, usedQuota }
  }, [rows])

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setFormOpen(true)
  }

  function openEdit(user: UserRow) {
    setEditing(user)
    setForm({
      username: user.username,
      password: '',
      displayName: user.display_name ?? '',
      group: user.group ?? 'default',
      remark: user.remark ?? '',
      role: String(user.role),
    })
    setFormOpen(true)
  }

  async function saveUser(proofs: { create?: string; update?: string; manage?: string } = {}) {
    if (!form.username.trim()) return
    const creatingAdmin = !editing && Number(form.role) >= 10
    const resettingPassword = Boolean(editing && form.password)
    const roleAction =
      editing && superAdmin && editing.role < 100 && Number(form.role) !== editing.role
        ? Number(form.role) === 10
          ? 'promote'
          : 'demote'
        : null

    if (creatingAdmin && !proofs.create) {
      setVerify({
        scope: 'admin.user.create',
        context: { role: Number(form.role) },
        run: (token) => {
          void saveUser({ ...proofs, create: token })
        },
      })
      return
    }
    if (resettingPassword && !proofs.update) {
      setVerify({
        scope: 'admin.user.update',
        context: { user_id: editing?.id },
        run: (token) => {
          void saveUser({ ...proofs, update: token })
        },
      })
      return
    }
    if (roleAction && !proofs.manage) {
      setVerify({
        scope: 'admin.user.manage',
        context: { user_id: editing?.id, action: roleAction },
        run: (token) => {
          void saveUser({ ...proofs, manage: token })
        },
      })
      return
    }

    setSaving(true)
    try {
      if (editing) {
        const payload: Record<string, unknown> = {
          id: editing.id,
          username: form.username.trim(),
          display_name: form.displayName.trim() || form.username.trim(),
          group: form.group.trim() || 'default',
          remark: form.remark,
        }
        if (form.password) payload.password = form.password
        await api.put(
          '/api/user/',
          payload,
          proofs.update ? { headers: { 'X-Security-Proof': proofs.update } } : undefined
        )
        if (roleAction) {
          await api.post(
            '/api/user/manage',
            { id: editing.id, action: roleAction },
            proofs.manage ? { headers: { 'X-Security-Proof': proofs.manage } } : undefined
          )
        }
        toast.success(t('common.success'))
      } else {
        await api.post(
          '/api/user/',
          {
            username: form.username.trim(),
            password: form.password,
            display_name: form.displayName.trim() || form.username.trim(),
            group: form.group.trim() || 'default',
            role: Number(form.role),
          },
          proofs.create ? { headers: { 'X-Security-Proof': proofs.create } } : undefined
        )
        toast.success(t('common.success'))
      }
      setFormOpen(false)
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    } finally {
      setSaving(false)
    }
  }

  function requestManage(user: UserRow, action: 'enable' | 'disable' | 'delete') {
    const deleting = action === 'delete'
    setVerify({
      scope: deleting ? 'admin.user.delete' : 'admin.user.manage',
      context: deleting ? { user_id: user.id } : { user_id: user.id, action },
      run: (token) => {
        void manage(user, action, token)
      },
    })
  }

  async function manage(user: UserRow, action: 'enable' | 'disable' | 'delete', proof: string) {
    try {
      await api.post(
        '/api/user/manage',
        { id: user.id, action },
        { headers: { 'X-Security-Proof': proof } }
      )
      toast.success(t('common.success'))
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  async function adjustQuota() {
    if (!quotaTarget) return
    const value = Number(quotaValue)
    if (!Number.isFinite(value) || value < 0) return
    try {
      await api.post('/api/user/manage', {
        id: quotaTarget.id,
        action: 'add_quota',
        mode: quotaMode,
        value: Math.round(value),
      })
      toast.success(t('common.success'))
      setQuotaTarget(null)
      setQuotaValue('')
      remote.refresh()
    } catch (caught) {
      toast.error(caught instanceof Error ? caught.message : t('common.error'))
    }
  }

  function roleLabel(role: number) {
    if (role >= 100) return t('console.users.roleRoot')
    if (role >= 10) return t('console.users.roleAdmin')
    return t('console.users.roleUser')
  }

  return (
    <div>
      <ConsolePageHeader
        eyebrow={t('console.nav.admin')}
        title={t('console.users.title')}
        description={t('console.users.subtitle')}
        actions={
          <>
            <Button variant='outline' size='sm' onClick={remote.refresh} disabled={remote.loading}>
              <RefreshCw className={remote.loading ? 'size-3.5 animate-spin' : 'size-3.5'} />
              {t('common.refresh')}
            </Button>
            <Button size='sm' onClick={openCreate}>
              <UserPlus className='size-3.5' />
              {t('console.users.create')}
            </Button>
          </>
        }
      />

      <div className='grid gap-3 sm:grid-cols-3'>
        <StatCard
          label={t('console.users.totalUsers')}
          value={String(total)}
          icon={<Users className='size-4' />}
        />
        <StatCard
          label={t('common.active')}
          value={String(stats.enabled)}
          hint={t('console.users.currentPage')}
          icon={<ShieldCheck className='size-4' />}
        />
        <StatCard
          label={t('console.users.used')}
          value={formatCurrency(stats.usedQuota / quotaPerUnit, 'USD', locale)}
          hint={t('console.users.currentPage')}
          icon={<Wallet className='size-4' />}
        />
      </div>

      <div className='mt-4 flex flex-wrap items-center justify-between gap-3'>
        <form
          className='relative w-full max-w-[280px]'
          onSubmit={(event) => {
            event.preventDefault()
            setPage(1)
            setApplied(query.trim())
          }}
        >
          <Search className='absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-subtle' />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('console.users.searchPlaceholder')}
            className='h-9 pl-9 text-[12px]'
          />
        </form>
        {remote.error ? <span className='text-[11px] text-danger'>{remote.error}</span> : null}
      </div>

      <div className='mt-3 overflow-hidden rounded-md border border-line bg-surface/50 backdrop-blur-xl'>
        <Table>
          <TableHeader>
            <TableRow className='hover:bg-transparent'>
              <TableHead className='pl-5'>{t('console.users.title')}</TableHead>
              <TableHead className='hidden md:table-cell'>{t('common.role')}</TableHead>
              <TableHead className='hidden lg:table-cell'>{t('common.group')}</TableHead>
              <TableHead className='text-right'>{t('common.quota')}</TableHead>
              <TableHead className='hidden text-right md:table-cell'>{t('console.users.used')}</TableHead>
              <TableHead className='hidden lg:table-cell'>{t('common.createdAt')}</TableHead>
              <TableHead className='text-right'>{t('common.actions')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className='py-12 text-center text-[11px] text-subtle'>
                  {remote.loading ? t('common.loading') : t('console.users.empty')}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className='pl-5'>
                    <div className='flex items-center gap-2.5'>
                      <Avatar className='size-7'>
                        <AvatarFallback className='text-[9px]'>
                          {initials(user.display_name || user.username)}
                        </AvatarFallback>
                      </Avatar>
                      <div className='min-w-0'>
                        <p className='truncate text-[12px] font-medium'>{user.display_name || user.username}</p>
                        <p className='truncate text-[10px] text-subtle'>{user.username}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className='hidden md:table-cell'>
                    <Badge variant={user.role >= 100 ? 'accent' : user.role >= 10 ? 'warning' : 'outline'}>
                      {roleLabel(user.role)}
                    </Badge>
                  </TableCell>
                  <TableCell className='hidden text-[11px] text-muted lg:table-cell'>{user.group || 'default'}</TableCell>
                  <TableCell className='text-right font-mono text-[11px] tnum'>
                    {formatCurrency((user.quota || 0) / quotaPerUnit, 'USD', locale)}
                  </TableCell>
                  <TableCell className='hidden text-right font-mono text-[11px] tnum text-muted md:table-cell'>
                    {formatCurrency((user.used_quota || 0) / quotaPerUnit, 'USD', locale)}
                  </TableCell>
                  <TableCell className='hidden text-[10.5px] text-subtle lg:table-cell'>
                    {user.created_at ? formatDate(user.created_at * 1000, locale) : '—'}
                  </TableCell>
                  <TableCell className='text-right'>
                    <div className='flex items-center justify-end gap-2'>
                      <Badge variant={user.status === 1 ? 'success' : 'outline'}>
                        {user.status === 1 ? t('common.enabled') : t('common.disabled')}
                      </Badge>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant='ghost' size='sm' className='size-7 p-0'>
                            <MoreHorizontal className='size-3.5' />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align='end'>
                          <DropdownMenuItem onClick={() => openEdit(user)}>{t('common.edit')}</DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => {
                              setQuotaTarget(user)
                              setQuotaMode('add')
                              setQuotaValue('')
                            }}
                          >
                            {t('console.users.quotaAdjust')}
                          </DropdownMenuItem>
                          {user.status === 1 ? (
                            <DropdownMenuItem onClick={() => requestManage(user, 'disable')}>
                              {t('console.users.ban')}
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem onClick={() => requestManage(user, 'enable')}>
                              {t('console.users.unban')}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className='text-danger'
                            disabled={user.role >= 100}
                            onClick={() => setDeleteTarget(user)}
                          >
                            {t('common.delete')}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className='mt-3 flex items-center justify-between text-[11px] text-subtle'>
        <span>
          {t('common.page')} {page} / {pages}
        </span>
        <div className='flex gap-2'>
          <Button
            variant='outline'
            size='sm'
            disabled={page <= 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            <ChevronLeft className='size-3.5' />
            {t('common.previous')}
          </Button>
          <Button
            variant='outline'
            size='sm'
            disabled={page >= pages}
            onClick={() => setPage((value) => Math.min(pages, value + 1))}
          >
            {t('common.next')}
            <ChevronRight className='size-3.5' />
          </Button>
        </div>
      </div>

      <Dialog open={formOpen} onOpenChange={setFormOpen}>
        <DialogContent className='max-w-lg'>
          <DialogHeader>
            <DialogTitle>{editing ? t('console.users.editUser') : t('console.users.create')}</DialogTitle>
            <DialogDescription>{t('console.users.formHint')}</DialogDescription>
          </DialogHeader>
          <div className='space-y-3'>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div>
                <Label htmlFor='user-username'>{t('common.username')}</Label>
                <Input
                  id='user-username'
                  value={form.username}
                  onChange={(event) => setForm({ ...form, username: event.target.value })}
                />
              </div>
              <div>
                <Label htmlFor='user-display'>{t('console.profile.displayName')}</Label>
                <Input
                  id='user-display'
                  value={form.displayName}
                  onChange={(event) => setForm({ ...form, displayName: event.target.value })}
                />
              </div>
            </div>
            <div className='grid gap-3 sm:grid-cols-2'>
              <div>
                <Label htmlFor='user-password'>{editing ? t('console.users.newPassword') : t('common.password')}</Label>
                <Input
                  id='user-password'
                  type='password'
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                  placeholder={editing ? t('console.users.keepPassword') : undefined}
                  autoComplete='new-password'
                />
              </div>
              <div>
                <Label htmlFor='user-group'>{t('common.group')}</Label>
                <SearchableCombobox
                  id='user-group'
                  value={form.group}
                  options={groupOptions}
                  onChange={(value) => setForm({ ...form, group: value })}
                  placeholder={t('common.searchGroup')}
                  emptyText={t('common.noGroupOptions')}
                  strict
                  allowCustom={false}
                />
                <p className='mt-1 text-[10px] leading-4 text-subtle'>
                  {t('console.users.groupHint')}
                </p>
              </div>
            </div>
            {editing || superAdmin ? (
              <div>
                <Label htmlFor='user-role'>{t('common.role')}</Label>
                <Select
                  value={form.role}
                  onValueChange={(value) => setForm({ ...form, role: value })}
                  disabled={!superAdmin || Boolean(editing && editing.role >= 100)}
                >
                  <SelectTrigger id='user-role'>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value='1'>{t('console.users.roleUser')}</SelectItem>
                    <SelectItem value='10'>{t('console.users.roleAdmin')}</SelectItem>
                    {editing && editing.role >= 100 ? (
                      <SelectItem value='100'>{t('console.users.roleRoot')}</SelectItem>
                    ) : null}
                  </SelectContent>
                </Select>
                <p className='mt-1 text-[10px] leading-4 text-subtle'>
                  {editing && editing.role >= 100
                    ? t('console.users.roleRootHint')
                    : superAdmin
                      ? t('console.users.roleHint')
                      : t('console.users.roleAdminOnlyHint')}
                </p>
              </div>
            ) : null}
            <div>
              <Label htmlFor='user-remark'>{t('console.users.remark')}</Label>
              <Textarea
                id='user-remark'
                value={form.remark}
                onChange={(event) => setForm({ ...form, remark: event.target.value })}
                rows={2}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setFormOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={() => saveUser()} disabled={saving || !form.username.trim()}>
              {saving ? <Loader2 className='size-3.5 animate-spin' /> : null}
              {t('common.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(quotaTarget)} onOpenChange={(open) => !open && setQuotaTarget(null)}>
        <DialogContent className='max-w-sm'>
          <DialogHeader>
            <DialogTitle>{t('console.users.quotaAdjust')}</DialogTitle>
            <DialogDescription>{quotaTarget?.username}</DialogDescription>
          </DialogHeader>
          <div className='space-y-3'>
            <Select value={quotaMode} onValueChange={(value) => setQuotaMode(value as typeof quotaMode)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value='add'>{t('console.users.addQuota')}</SelectItem>
                <SelectItem value='subtract'>{t('console.users.subtractQuota')}</SelectItem>
                <SelectItem value='override'>{t('console.users.overrideQuota')}</SelectItem>
              </SelectContent>
            </Select>
            <Input
              type='number'
              min={0}
              value={quotaValue}
              onChange={(event) => setQuotaValue(event.target.value)}
              placeholder='0'
            />
          </div>
          <DialogFooter>
            <Button variant='outline' size='sm' onClick={() => setQuotaTarget(null)}>
              {t('common.cancel')}
            </Button>
            <Button size='sm' onClick={adjustQuota} disabled={!quotaValue}>
              {t('common.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={t('common.delete')}
        description={t('console.users.deleteConfirm')}
        danger
        confirmLabel={t('common.delete')}
        cancelLabel={t('common.cancel')}
        onConfirm={() => {
          if (deleteTarget) requestManage(deleteTarget, 'delete')
        }}
      />

      <SecureVerificationDialog
        open={Boolean(verify)}
        onOpenChange={(open) => !open && setVerify(null)}
        scope={verify?.scope ?? ''}
        context={verify?.context}
        onVerified={(proof) => verify?.run(proof)}
      />
    </div>
  )
}
