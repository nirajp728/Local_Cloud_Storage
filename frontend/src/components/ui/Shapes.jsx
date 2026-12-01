import { cn } from '@/utils/cn'
import { APP_NAME } from '@/utils/constants'

/** Solid triangle (clip-path, so it has no border). */
export function Triangle({ className }) {
  return <div className={cn('bg-ink', className)} style={{ clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }} aria-hidden="true" />
}

/** Circle + square + triangle: the logo mark. */
export function BrandMark({ size = 'md' }) {
  const s = size === 'lg' ? 'size-8' : 'size-5'
  return (
    <span className="inline-flex items-end gap-1" aria-hidden="true">
      <span className={cn(s, 'rounded-full border-2 border-ink bg-bau-red')} />
      <span className={cn(s, 'border-2 border-ink bg-bau-blue')} />
      <span className={cn(s, 'bg-bau-yellow')} style={{ clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }} />
    </span>
  )
}

export function BrandName({ className }) {
  return <span className={cn('text-xl font-extrabold tracking-[0.18em]', className)}>{APP_NAME}</span>
}

/** Decorative composition used on the login screen and hero cards. */
export function HeroArt({ className }) {
  return (
    <div className={cn('relative overflow-hidden border-2 border-ink bg-paper-deep', className)} aria-hidden="true">
      <div className="absolute -left-12 -top-12 size-72 rounded-full border-2 border-ink bg-bau-blue" />
      <div className="absolute right-[12%] top-[14%] size-40 rotate-12 border-2 border-ink bg-bau-red" />
      <div className="absolute bottom-[18%] left-[28%] h-28 w-56 rounded-t-full border-2 border-b-0 border-ink bg-bau-yellow" />
      <Triangle className="absolute bottom-[10%] right-[8%] h-40 w-44" />
      <div className="absolute left-[8%] top-[56%] h-3 w-2/3 -rotate-12 bg-ink" />
      <div className="absolute left-[18%] top-[62%] h-3 w-1/2 -rotate-12 bg-ink" />
      <div className="absolute bottom-0 left-0 h-6 w-full bg-ink" />
      <div className="absolute bottom-0 left-0 h-6 w-1/3 bg-bau-red" />
    </div>
  )
}
