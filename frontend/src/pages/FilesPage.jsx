import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FolderPlus, LayoutGrid, List, Search, Upload } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Button from '@/components/ui/Button'
import Badge from '@/components/ui/Badge'
import { EmptyState, ErrorNotice, Skeleton } from '@/components/ui/Feedback'
import Breadcrumbs from '@/components/files/Breadcrumbs'
import { FileGrid, FileTable } from '@/components/files/FileList'
import UploadPanel from '@/components/files/UploadPanel'
import { ConfirmDialog, NameDialog } from '@/components/files/Dialogs'
import { STORAGE_ICONS, typeMeta } from '@/components/storage/storageMeta'
import { useAsync } from '@/hooks/useAsync'
import { useCan } from '@/hooks/useCan'
import { useDebounced } from '@/hooks/useDebounced'
import { errorMessage } from '@/services/api'
import { fileService } from '@/services/fileService'
import { storageService } from '@/services/storageService'
import { useUiStore } from '@/store/uiStore'
import { PERMISSIONS } from '@/utils/constants'
import { cn } from '@/utils/cn'
import { uid } from '@/utils/files'
import { formatBytes } from '@/utils/format'
import { TONE_BG } from '@/utils/tones'

export default function FilesPage() {
  const [params, setParams] = useSearchParams()
  const canWrite = useCan(PERMISSIONS.FILES_WRITE)
  const canDelete = useCan(PERMISSIONS.FILES_DELETE)
  const viewMode = useUiStore((s) => s.viewMode)
  const setViewMode = useUiStore((s) => s.setViewMode)
  const toast = useUiStore((s) => s.pushToast)

  const storages = useAsync(() => storageService.list(), [])
  const volumes = storages.data ?? []
  const storageId = params.get('storage') || volumes.find((s) => s.status !== 'offline')?.id || null
  const folderId = params.get('folder') || null
  const current = volumes.find((s) => s.id === storageId)

  const [query, setQuery] = useState('')
  const q = useDebounced(query.trim(), 300)

  const listing = useAsync(
    () => (storageId ? fileService.list({ storageId, parentId: folderId, q: q || undefined }) : Promise.resolve(null)),
    [storageId, folderId, q],
  )
  const items = listing.data?.items ?? []
  const path = listing.data?.path ?? []

  const [uploads, setUploads] = useState([])
  const [dragging, setDragging] = useState(false)
  const [dialog, setDialog] = useState(null) // { type: 'folder' } | { type: 'rename' | 'delete', item }
  const fileInput = useRef(null)

  const go = (next) => {
    const merged = new URLSearchParams(params)
    Object.entries(next).forEach(([k, v]) => (v ? merged.set(k, v) : merged.delete(k)))
    setParams(merged)
  }

  const pickStorage = (id) => {
    setQuery('')
    setParams(id ? { storage: id } : {})
  }

  const patchUpload = (id, changes) => setUploads((list) => list.map((u) => (u.id === id ? { ...u, ...changes } : u)))

  const upload = async (fileList) => {
    const files = Array.from(fileList ?? [])
    if (!files.length || !storageId || !canWrite) return
    const entries = files.map((f) => ({ id: uid(), name: f.name, size: f.size, progress: 0, status: 'uploading' }))
    setUploads((u) => [...entries, ...u])

    for (const [i, file] of files.entries()) {
      const id = entries[i].id
      try {
        await fileService.upload(file, { storageId, parentId: folderId, onProgress: (p) => patchUpload(id, { progress: p }) })
        patchUpload(id, { progress: 1, status: 'done' })
      } catch (err) {
        patchUpload(id, { status: 'error', error: errorMessage(err) })
      }
    }
    listing.reload()
    storages.reload()
  }

  const download = async (item) => {
    try {
      await fileService.download(item)
    } catch (err) {
      toast({ tone: 'red', title: 'Download failed', message: errorMessage(err) })
    }
  }

  const onDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    upload(e.dataTransfer.files)
  }

  const actions = { canWrite, canDelete, onDownload: download, onRename: (item) => setDialog({ type: 'rename', item }), onDelete: (item) => setDialog({ type: 'delete', item }) }
  const offline = listing.error?.response?.status === 409
  const searching = Boolean(q)

  return (
    <>
      <PageHeader
        title="Files"
        subtitle="Browse and manage everything on your drives."
        actions={
          canWrite && (
            <>
              <Button icon={FolderPlus} onClick={() => setDialog({ type: 'folder' })} disabled={!storageId || offline}>
                New folder
              </Button>
              <Button variant="red" icon={Upload} onClick={() => fileInput.current?.click()} disabled={!storageId || offline}>
                Upload
              </Button>
              <input ref={fileInput} type="file" multiple hidden onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
            </>
          )
        }
      />

      {/* storage selector */}
      <div role="tablist" aria-label="Storage" className="mb-6 flex flex-wrap gap-3">
        {storages.loading && !storages.data && Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-11 w-28" />)}
        {volumes.map((s) => {
          const Icon = STORAGE_ICONS[s.type]
          const active = s.id === storageId
          const off = s.status === 'offline'
          return (
            <button
              key={s.id}
              role="tab"
              aria-selected={active}
              disabled={off}
              onClick={() => pickStorage(s.id)}
              title={off ? 'Powered off' : `${formatBytes(s.usedBytes)} of ${formatBytes(s.capacityBytes)} used`}
              className={cn(
                'flex h-11 cursor-pointer items-center gap-2 border-2 border-ink px-4 text-sm font-bold uppercase tracking-wider transition-all',
                active ? `${TONE_BG[typeMeta(s.type).tone]} shadow-hard-sm` : 'bg-white hover:bg-paper-deep',
                off && 'cursor-not-allowed opacity-50 line-through',
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {s.label}
            </button>
          )
        })}
      </div>

      {/* toolbar */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        {searching ? (
          <p className="text-sm font-bold uppercase tracking-wide">Search results in {current?.label}</p>
        ) : (
          <Breadcrumbs root={current?.label ?? 'Storage'} path={path} onOpen={(id) => go({ folder: id })} />
        )}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search this drive"
              aria-label="Search this drive"
              className="h-11 w-56 border-2 border-ink bg-white pl-9 pr-3 text-base font-medium outline-none placeholder:text-ink/40 focus:bg-bau-yellow/25"
            />
          </div>
          <div className="flex" role="group" aria-label="View mode">
            {[['list', List, 'List view'], ['grid', LayoutGrid, 'Grid view']].map(([mode, Icon, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                aria-label={label}
                aria-pressed={viewMode === mode}
                className={cn('grid size-11 cursor-pointer place-items-center border-2 border-ink first:border-r-0', viewMode === mode ? 'bg-ink text-paper' : 'bg-white hover:bg-paper-deep')}
              >
                <Icon className="size-4" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* drop zone + listing */}
      <div
        onDragOver={(e) => { if (canWrite && storageId && !offline) { e.preventDefault(); setDragging(true) } }}
        onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget) || setDragging(false)}
        onDrop={onDrop}
        className={cn('relative min-h-64 transition-colors', dragging && 'outline-4 outline-dashed outline-offset-8 outline-bau-red')}
      >
        {dragging && (
          <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-bau-yellow/80">
            <p className="border-2 border-ink bg-white px-5 py-3 text-xl font-extrabold uppercase shadow-hard">Drop to upload to {current?.label}</p>
          </div>
        )}

        {listing.loading && !listing.data && !listing.error && (
          <div className="space-y-3">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
        )}

        {offline && (
          <EmptyState title="This drive is powered off" message="The bay has no power right now. An admin can switch it on from the Storage page." />
        )}
        {listing.error && !offline && <ErrorNotice error={listing.error} onRetry={listing.reload} />}

        {!listing.error && listing.data && items.length === 0 && (
          <EmptyState
            title={searching ? 'No matches' : 'This folder is empty'}
            message={searching ? `Nothing on ${current?.label} matches "${q}".` : canWrite ? 'Drag files here or press Upload.' : 'There is nothing here yet.'}
            action={!searching && canWrite && <Button variant="red" icon={Upload} onClick={() => fileInput.current?.click()}>Upload files</Button>}
          />
        )}

        {!listing.error && items.length > 0 && (
          <>
            {viewMode === 'grid' ? (
              <FileGrid items={items} onOpen={(item) => go({ folder: item.id })} {...actions} />
            ) : (
              <FileTable items={items} onOpen={(item) => go({ folder: item.id })} {...actions} />
            )}
            <p className="mt-4 text-xs font-bold uppercase tracking-widest text-ink/60">
              {items.length} {items.length === 1 ? 'item' : 'items'}
              {current && <Badge tone="paper" className="ml-3">{formatBytes(current.capacityBytes - current.usedBytes)} free</Badge>}
            </p>
          </>
        )}
      </div>

      <UploadPanel uploads={uploads} onClear={() => setUploads([])} />

      {dialog?.type === 'folder' && (
        <NameDialog
          open
          title="New folder"
          label="Folder name"
          submitLabel="Create"
          onClose={() => setDialog(null)}
          onSubmit={async (name) => {
            await fileService.createFolder({ storageId, parentId: folderId, name })
            setDialog(null)
            toast({ tone: 'blue', title: 'Folder created', message: name })
            listing.reload()
          }}
        />
      )}

      {dialog?.type === 'rename' && (
        <NameDialog
          open
          key={dialog.item.id}
          title="Rename"
          initial={dialog.item.name}
          submitLabel="Save"
          onClose={() => setDialog(null)}
          onSubmit={async (name) => {
            await fileService.rename(dialog.item.id, name)
            setDialog(null)
            toast({ tone: 'blue', title: 'Renamed', message: name })
            listing.reload()
          }}
        />
      )}

      {dialog?.type === 'delete' && (
        <ConfirmDialog
          open
          title="Delete"
          confirmLabel="Delete"
          message={`Delete "${dialog.item.name}"${dialog.item.type === 'folder' ? ' and everything inside it' : ''}? This cannot be undone.`}
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            await fileService.remove(dialog.item.id)
            setDialog(null)
            toast({ tone: 'yellow', title: 'Deleted', message: dialog.item.name })
            listing.reload()
            storages.reload()
          }}
        />
      )}
    </>
  )
}
