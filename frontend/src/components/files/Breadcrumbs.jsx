import { ChevronRight } from 'lucide-react'
import { cn } from '@/utils/cn'

export default function Breadcrumbs({ root, path, onOpen }) {
  const crumbs = [{ id: null, name: root }, ...path]
  return (
    <nav aria-label="Folder path" className="flex flex-wrap items-center gap-1 text-sm font-bold uppercase tracking-wide">
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1
        return (
          <span key={c.id ?? 'root'} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-4" aria-hidden="true" />}
            <button
              type="button"
              disabled={last}
              aria-current={last ? 'page' : undefined}
              onClick={() => onOpen(c.id)}
              className={cn('cursor-pointer border-2 px-2 py-1', last ? 'border-ink bg-bau-yellow' : 'border-transparent hover:border-ink hover:bg-white')}
            >
              {c.name}
            </button>
          </span>
        )
      })}
    </nav>
  )
}
