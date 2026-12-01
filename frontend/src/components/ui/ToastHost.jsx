import { X } from 'lucide-react'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'

const STRIP = { blue: 'bg-bau-blue', red: 'bg-bau-red', yellow: 'bg-bau-yellow' }

export default function ToastHost() {
  const toasts = useUiStore((s) => s.toasts)
  const dismiss = useUiStore((s) => s.dismissToast)

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-3" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} role="status" className="animate-pop pointer-events-auto flex border-2 border-ink bg-white shadow-hard">
          <div className={cn('w-3 shrink-0 border-r-2 border-ink', STRIP[t.tone] ?? STRIP.blue)} />
          <div className="min-w-0 flex-1 px-3 py-2.5">
            <p className="text-sm font-extrabold uppercase tracking-wide">{t.title}</p>
            {t.message && <p className="mt-0.5 break-words text-sm text-ink/80">{t.message}</p>}
          </div>
          <button type="button" onClick={() => dismiss(t.id)} aria-label="Dismiss notification" className="m-2 grid size-7 shrink-0 cursor-pointer place-items-center hover:bg-ink/10">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  )
}
