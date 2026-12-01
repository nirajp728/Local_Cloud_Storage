import { cn } from '@/utils/cn'
import { TONE_BG } from '@/utils/tones'

export default function StatTile({ label, value, hint, tone = 'white', icon: Icon, className }) {
  return (
    <div className={cn('border-2 border-ink p-4 shadow-hard', TONE_BG[tone], className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-widest opacity-80">{label}</p>
        {Icon && <Icon className="size-5 shrink-0" aria-hidden="true" />}
      </div>
      <p className="mt-3 text-4xl font-extrabold leading-none tracking-tight">{value}</p>
      {hint && <p className="mt-2 text-sm font-medium opacity-80">{hint}</p>}
    </div>
  )
}
