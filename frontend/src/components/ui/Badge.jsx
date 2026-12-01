import { cn } from '@/utils/cn'
import { TONE_BG } from '@/utils/tones'

export default function Badge({ tone = 'paper', className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap border-2 border-ink px-2 py-0.5 text-[11px] font-bold uppercase leading-tight tracking-wider',
        TONE_BG[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
