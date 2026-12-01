import { CircleAlert, CircleCheck, Loader2, X } from 'lucide-react'
import ProgressBar from '@/components/ui/ProgressBar'
import { formatBytes } from '@/utils/format'

export default function UploadPanel({ uploads, onClear }) {
  if (uploads.length === 0) return null
  const active = uploads.filter((u) => u.status === 'uploading').length

  return (
    <aside aria-label="Uploads" className="animate-pop fixed bottom-4 left-4 z-40 w-[calc(100%-2rem)] max-w-sm border-2 border-ink bg-white shadow-hard lg:left-[17rem]">
      <div className="flex items-center justify-between border-b-2 border-ink bg-bau-blue px-3 py-2 text-white">
        <p className="text-xs font-bold uppercase tracking-widest">{active ? `Uploading ${active}...` : 'Uploads finished'}</p>
        {active === 0 && (
          <button type="button" onClick={onClear} aria-label="Clear upload list" className="grid size-7 cursor-pointer place-items-center hover:bg-white/20">
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
      <ul className="max-h-60 divide-y-2 divide-ink overflow-y-auto">
        {uploads.map((u) => (
          <li key={u.id} className="space-y-2 px-3 py-2.5">
            <div className="flex items-center gap-2">
              {u.status === 'uploading' && <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden="true" />}
              {u.status === 'done' && <CircleCheck className="size-4 shrink-0 text-bau-blue" aria-hidden="true" />}
              {u.status === 'error' && <CircleAlert className="size-4 shrink-0 text-bau-red" aria-hidden="true" />}
              <p className="min-w-0 flex-1 truncate text-sm font-bold">{u.name}</p>
              <span className="shrink-0 text-xs font-medium text-ink/60">{formatBytes(u.size)}</span>
            </div>
            {u.status === 'error' ? (
              <p className="text-xs font-bold text-bau-red">{u.error}</p>
            ) : (
              <ProgressBar value={u.progress * 100} tone={u.status === 'done' ? 'blue' : 'yellow'} label={`Upload progress for ${u.name}`} className="h-3" />
            )}
          </li>
        ))}
      </ul>
    </aside>
  )
}
