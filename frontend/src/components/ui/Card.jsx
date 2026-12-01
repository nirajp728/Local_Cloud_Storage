import { cn } from '@/utils/cn'
import { TONE_BG } from '@/utils/tones'

export default function Card({ as: Tag = 'section', tone = 'white', flat = false, className, children, ...rest }) {
  return (
    <Tag
      className={cn('border-2 border-ink', TONE_BG[tone], !flat && 'shadow-hard', className)}
      {...rest}
    >
      {children}
    </Tag>
  )
}

/** Coloured title strip used at the top of a card. */
export function CardHeader({ title, tone = 'ink', icon: Icon, actions, className }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 border-b-2 border-ink px-4 py-3', TONE_BG[tone], className)}>
      <h2 className="flex items-center gap-2 text-sm tracking-widest">
        {Icon && <Icon className="size-4" aria-hidden="true" />}
        {title}
      </h2>
      {actions}
    </div>
  )
}
