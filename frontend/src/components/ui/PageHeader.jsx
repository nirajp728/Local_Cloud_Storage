import { cn } from '@/utils/cn'
import { Triangle } from './Shapes'

export default function PageHeader({ title, subtitle, actions, className }) {
  return (
    <header className={cn('mb-8 flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="flex items-end gap-4">
        <div className="hidden items-end gap-1.5 sm:flex" aria-hidden="true">
          <span className="size-6 rounded-full border-2 border-ink bg-bau-red" />
          <Triangle className="h-6 w-6 bg-bau-blue" />
        </div>
        <div>
          <h1 className="text-4xl sm:text-5xl">{title}</h1>
          {subtitle && <p className="mt-2 text-base font-medium text-ink/70">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  )
}
