import { CircleAlert } from 'lucide-react'
import { cn } from '@/utils/cn'
import { errorMessage } from '@/services/api'
import { Triangle } from './Shapes'
import Button from './Button'

export function EmptyState({ title, message, action, className }) {
  return (
    <div className={cn('flex flex-col items-center gap-4 border-2 border-dashed border-ink bg-white/60 px-6 py-12 text-center', className)}>
      <div className="flex items-end gap-2" aria-hidden="true">
        <span className="size-8 rounded-full border-2 border-ink bg-bau-yellow" />
        <span className="size-8 border-2 border-ink bg-bau-blue" />
        <Triangle className="h-8 w-8 bg-bau-red" />
      </div>
      <div>
        <h3 className="text-xl">{title}</h3>
        {message && <p className="mx-auto mt-2 max-w-md text-base text-ink/70">{message}</p>}
      </div>
      {action}
    </div>
  )
}

export function ErrorNotice({ error, onRetry, className }) {
  return (
    <div role="alert" className={cn('flex flex-wrap items-center gap-3 border-2 border-ink bg-bau-red px-4 py-3 text-white shadow-hard-sm', className)}>
      <CircleAlert className="size-5 shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm font-bold">{errorMessage(error)}</p>
      {onRetry && (
        <Button size="sm" variant="paper" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  )
}

export function FullPageLoader() {
  return (
    <div className="grid min-h-screen place-items-center bg-paper" role="status" aria-label="Loading">
      <div className="flex items-end gap-3" aria-hidden="true">
        <span className="size-8 animate-bounce rounded-full border-2 border-ink bg-bau-red" />
        <span className="size-8 animate-bounce border-2 border-ink bg-bau-blue [animation-delay:120ms]" />
        <span className="h-8 w-8 animate-bounce bg-bau-yellow [animation-delay:240ms]" style={{ clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }} />
      </div>
    </div>
  )
}

export function Skeleton({ className }) {
  return <div className={cn('animate-pulse border-2 border-ink/20 bg-ink/5', className)} aria-hidden="true" />
}
