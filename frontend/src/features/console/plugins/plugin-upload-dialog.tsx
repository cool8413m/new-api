'use client'

import { Loader2, Upload } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { FieldError, FieldHint, Input, Label, Textarea } from '@/components/ui/input'
import { useI18n } from '@/i18n/provider'
import { api } from '@/lib/api'

const MAX_SOURCE_BYTES = 8 * 1024 * 1024
const MAX_ICON_BYTES = 512 * 1024

type IconMediaType = 'image/png' | 'image/svg+xml'

type UploadedPluginDetail = {
  plugin?: {
    active?: boolean
  }
}

function iconMediaType(fileName: string): IconMediaType | null {
  const lower = fileName.toLowerCase()
  if (lower.endsWith('.svg')) return 'image/svg+xml'
  if (lower.endsWith('.png')) return 'image/png'
  return null
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk))
  }
  return btoa(binary)
}

function sourceByteLength(source: string) {
  return new TextEncoder().encode(source).length
}

export function PluginUploadDialog(props: {
  onClose: () => void
  onUploaded: () => void
  pluginKey?: string
}) {
  const { t } = useI18n()
  const isUpdate = Boolean(props.pluginKey)
  const [source, setSource] = useState('')
  const [fileName, setFileName] = useState('')
  const [remark, setRemark] = useState('')
  const [icon, setIcon] = useState('')
  const [iconFileName, setIconFileName] = useState('')
  const [iconError, setIconError] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function selectSourceFile(file: File | undefined) {
    if (!file) return
    if (file.size > MAX_SOURCE_BYTES) {
      setError(t('console.plugins.sourceTooLarge'))
      return
    }
    setSource(await file.text())
    setFileName(file.name)
    setError('')
  }

  async function selectIconFile(file: File | undefined) {
    if (!file) return
    const mediaType = iconMediaType(file.name)
    if (!mediaType) {
      setIcon('')
      setIconFileName('')
      setIconError(t('console.plugins.iconInvalidType'))
      return
    }
    if (file.size > MAX_ICON_BYTES) {
      setIcon('')
      setIconFileName('')
      setIconError(t('console.plugins.iconTooLarge'))
      return
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      setIcon(`data:${mediaType};base64,${bytesToBase64(bytes)}`)
      setIconFileName(file.name)
      setIconError('')
    } catch {
      setIcon('')
      setIconFileName('')
      setIconError(t('common.error'))
    }
  }

  function close() {
    if (!saving) props.onClose()
  }

  async function submit() {
    if (saving) return
    if (!source.trim()) {
      setError(t('console.plugins.sourceRequired'))
      return
    }
    if (sourceByteLength(source) > MAX_SOURCE_BYTES) {
      setError(t('console.plugins.sourceTooLarge'))
      return
    }
    if (iconError) return
    setSaving(true)
    setError('')
    try {
      const payload = {
        source,
        remark: remark.trim(),
        icon: icon || undefined,
      }
      const detail = isUpdate
        ? await api.put<UploadedPluginDetail>('/api/plugin/task', payload)
        : await api.post<UploadedPluginDetail>('/api/plugin/task', payload)
      toast.success(
        detail?.plugin?.active === false
          ? t('console.plugins.uploadedNeedsActivation')
          : t('console.plugins.uploaded')
      )
      props.onUploaded()
      props.onClose()
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : t('common.error')
      setError(message)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const bytes = sourceByteLength(source)
  let submitLabel = isUpdate ? t('console.plugins.update') : t('console.plugins.upload')
  if (saving) submitLabel = t('console.plugins.uploading')

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <DialogContent className='max-h-[90vh] max-w-2xl overflow-y-auto'>
        <DialogHeader>
          <DialogTitle>
            {isUpdate ? t('console.plugins.updateTitle') : t('console.plugins.upload')}
          </DialogTitle>
          <DialogDescription>
            {isUpdate
              ? t('console.plugins.pluginKey', { key: props.pluginKey ?? '' })
              : t('console.plugins.uploadHint')}
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-4'>
          <div className='rounded-sm border border-warning/30 bg-warning-soft px-3 py-2 text-[11.5px] leading-5 text-warning'>
            {t('console.plugins.thirdPartyRisk')}
          </div>

          <div>
            <Label htmlFor='plugin-source-file'>{t('console.plugins.sourceFile')}</Label>
            <Input
              id='plugin-source-file'
              type='file'
              accept='.js,text/javascript,application/javascript'
              disabled={saving}
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                void selectSourceFile(file)
              }}
            />
            <FieldHint>
              {fileName ? `${fileName} · ` : ''}
              {t('console.plugins.sourceFileHint')}
            </FieldHint>
          </div>

          <div>
            <div className='flex items-center justify-between gap-2'>
              <Label htmlFor='plugin-source'>{t('console.plugins.pluginSource')}</Label>
              <span className='mb-1.5 font-mono text-[10px] text-subtle'>
                {t('console.plugins.sourceBytes', { bytes })}
              </span>
            </div>
            <Textarea
              id='plugin-source'
              rows={12}
              value={source}
              disabled={saving}
              placeholder={t('console.plugins.sourcePlaceholder')}
              className='font-mono text-[11px]'
              onChange={(event) => {
                setSource(event.target.value)
                setFileName('')
                setError('')
              }}
            />
          </div>

          <div>
            <Label htmlFor='plugin-icon-file'>{t('console.plugins.icon')}</Label>
            <div className='flex items-center gap-2'>
              <Input
                id='plugin-icon-file'
                type='file'
                accept='.svg,.png,image/svg+xml,image/png'
                disabled={saving}
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  void selectIconFile(file)
                }}
              />
              {icon ? (
                <Button
                  type='button'
                  variant='ghost'
                  size='sm'
                  disabled={saving}
                  onClick={() => {
                    setIcon('')
                    setIconFileName('')
                    setIconError('')
                  }}
                >
                  {t('console.plugins.removeIcon')}
                </Button>
              ) : null}
            </div>
            <FieldHint>
              {iconFileName ? `${iconFileName} · ` : ''}
              {t('console.plugins.iconHint')}
            </FieldHint>
            {iconError ? <FieldError>{iconError}</FieldError> : null}
          </div>

          <div>
            <Label htmlFor='plugin-remark'>{t('console.plugins.remark')}</Label>
            <Input
              id='plugin-remark'
              value={remark}
              disabled={saving}
              placeholder={t('console.plugins.remarkPlaceholder')}
              onChange={(event) => setRemark(event.target.value)}
            />
          </div>

          {error ? (
            <div
              role='alert'
              className='whitespace-pre-wrap rounded-sm border border-danger/30 bg-danger-soft px-3 py-2 text-[11.5px] leading-5 text-danger'
            >
              <p className='mb-1 font-medium'>{t('console.plugins.uploadFailed')}</p>
              {error}
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <Button type='button' variant='outline' size='sm' disabled={saving} onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button
            type='button'
            size='sm'
            disabled={!source.trim() || Boolean(iconError) || saving}
            onClick={() => void submit()}
          >
            {saving ? <Loader2 className='size-3.5 animate-spin' /> : <Upload className='size-3.5' />}
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
