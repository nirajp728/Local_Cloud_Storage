import { useEffect, useId } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/utils/cn'

export default function Modal({ open, title, onClose, children, footer, tone = 'yellow', wide = false }) {
  const titleId = useId()

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null

  const bg = { yellow: 'bg-bau-yellow text-ink', red: 'bg-bau-red text-white', blue: 'bg-bau-blue text-white' }[tone]

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/60 p-0 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn('animate-pop flex max-h-[92vh] w-full flex-col border-2 border-ink bg-paper shadow-hard-lg', wide ? 'sm:max-w-2xl' : 'sm:max-w-md')}
      >
        <div className={cn('flex items-center justify-between border-b-2 border-ink px-5 py-4', bg)}>
          <h2 id={titleId} className="text-lg">
            {title}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="grid size-8 cursor-pointer place-items-center border-2 border-ink bg-white text-ink hover:bg-paper">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-3 border-t-2 border-ink bg-white px-5 py-4">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
