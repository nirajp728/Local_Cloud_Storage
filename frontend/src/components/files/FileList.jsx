import { Download, Pencil, Trash2 } from 'lucide-react'
import FileIcon from './FileIcon'
import { cn } from '@/utils/cn'
import { formatBytes, formatDate } from '@/utils/format'

function RowActions({ item, canWrite, canDelete, onDownload, onRename, onDelete }) {
  const btn = 'grid size-9 cursor-pointer place-items-center border-2 border-ink bg-white hover:bg-bau-yellow'
  return (
    <div className="flex shrink-0 gap-1.5" onClick={(e) => e.stopPropagation()}>
      {item.type === 'file' && (
        <button type="button" className={btn} onClick={() => onDownload(item)} aria-label={`Download ${item.name}`} title="Download">
          <Download className="size-4" aria-hidden="true" />
        </button>
      )}
      {canWrite && (
        <button type="button" className={btn} onClick={() => onRename(item)} aria-label={`Rename ${item.name}`} title="Rename">
          <Pencil className="size-4" aria-hidden="true" />
        </button>
      )}
      {canDelete && (
        <button type="button" className={cn(btn, 'hover:bg-bau-red hover:text-white')} onClick={() => onDelete(item)} aria-label={`Delete ${item.name}`} title="Delete">
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}

export function FileTable({ items, onOpen, ...actions }) {
  return (
    <div className="border-2 border-ink bg-white shadow-hard">
      <div className="hidden grid-cols-[1fr_100px_130px_150px] gap-4 border-b-2 border-ink bg-ink px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-paper sm:grid">
        <span>Name</span>
        <span>Size</span>
        <span>Modified</span>
        <span className="text-right">Actions</span>
      </div>
      <ul className="divide-y-2 divide-ink">
        {items.map((item) => (
          <li key={item.id} className="grid grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 hover:bg-bau-yellow/20 sm:grid-cols-[1fr_100px_130px_150px] sm:gap-4">
            <button
              type="button"
              onClick={() => item.type === 'folder' && onOpen(item)}
              className={cn('flex min-w-0 items-center gap-3 text-left', item.type === 'folder' ? 'cursor-pointer' : 'cursor-default')}
            >
              <FileIcon item={item} size="sm" />
              <span className="min-w-0">
                <span className="block truncate text-base font-bold">{item.name}</span>
                <span className="block text-xs font-medium text-ink/60 sm:hidden">
                  {item.type === 'file' ? `${formatBytes(item.size)} · ` : ''}
                  {formatDate(item.modifiedAt)}
                </span>
              </span>
            </button>
            <span className="hidden text-sm font-medium sm:block">{item.type === 'file' ? formatBytes(item.size) : '--'}</span>
            <span className="hidden text-sm font-medium sm:block">{formatDate(item.modifiedAt)}</span>
            <div className="flex justify-end">
              <RowActions item={item} {...actions} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function FileGrid({ items, onOpen, ...actions }) {
  return (
    <ul className="grid grid-cols-2 gap-5 md:grid-cols-3 xl:grid-cols-4">
      {items.map((item) => (
        <li key={item.id} className="flex flex-col border-2 border-ink bg-white shadow-hard-sm">
          <button
            type="button"
            onClick={() => item.type === 'folder' && onOpen(item)}
            className={cn('grid place-items-center border-b-2 border-ink bg-paper-deep/60 py-6', item.type === 'folder' ? 'cursor-pointer hover:bg-bau-yellow/40' : 'cursor-default')}
            aria-label={item.type === 'folder' ? `Open folder ${item.name}` : item.name}
          >
            <FileIcon item={item} size="lg" />
          </button>
          <div className="flex-1 space-y-1 p-3">
            <p className="truncate font-bold" title={item.name}>{item.name}</p>
            <p className="text-xs font-medium text-ink/60">
              {item.type === 'file' ? `${formatBytes(item.size)} · ` : ''}
              {formatDate(item.modifiedAt)}
            </p>
          </div>
          <div className="flex justify-end border-t-2 border-ink p-2">
            <RowActions item={item} {...actions} />
          </div>
        </li>
      ))}
    </ul>
  )
}
