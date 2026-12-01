import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/cn'

const RAISED =
  'border-ink shadow-hard-sm hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_0_#111] ' +
  'active:translate-x-[3px] active:translate-y-[3px] active:shadow-none'

const VARIANTS = {
  red: `bg-bau-red text-white ${RAISED}`,
  blue: `bg-bau-blue text-white ${RAISED}`,
  yellow: `bg-bau-yellow text-ink ${RAISED}`,
  ink: `bg-ink text-paper ${RAISED}`,
  paper: `bg-white text-ink ${RAISED}`,
  ghost: 'bg-transparent text-ink border-transparent hover:bg-ink/10',
}

const SIZES = {
  sm: 'h-9 px-3 text-xs',
  md: 'h-11 px-5 text-sm',
  lg: 'h-14 px-7 text-base',
  icon: 'size-10 p-0',
}

export default function Button({
  variant = 'paper',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled = false,
  type = 'button',
  className,
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex cursor-pointer select-none items-center justify-center gap-2 border-2 font-bold uppercase tracking-wider transition-all duration-100',
        'disabled:pointer-events-none disabled:opacity-50',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        Icon && <Icon className="size-4 shrink-0" aria-hidden="true" />
      )}
      {children}
    </button>
  )
}
