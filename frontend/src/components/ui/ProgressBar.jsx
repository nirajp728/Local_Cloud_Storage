import { cn } from '@/utils/cn'
import { TONE_SOLID } from '@/utils/tones'

export default function ProgressBar({ value, tone = 'blue', label, className }) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={label}
      className={cn('h-4 border-2 border-ink bg-white', className)}
    >
      <div
        className={cn('bg-stripes h-full border-r-2 border-ink transition-[width] duration-300', TONE_SOLID[tone], pct === 0 && 'border-r-0')}
        style={{ width: `${pct}%` }}
      />
    </div>
  )
}
