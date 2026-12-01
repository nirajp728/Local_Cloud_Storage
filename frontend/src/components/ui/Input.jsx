import { useId } from 'react'
import { cn } from '@/utils/cn'

const FIELD =
  'w-full border-2 border-ink bg-white px-3 text-base font-medium outline-none transition-colors ' +
  'placeholder:text-ink/40 focus:bg-bau-yellow/25 disabled:opacity-50'

export function Field({ label, error, hint, htmlFor, children }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={htmlFor} className="block text-xs font-bold uppercase tracking-widest">
          {label}
        </label>
      )}
      {children}
      {hint && !error && <p className="text-xs text-ink/60">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-bold text-bau-red">
          {error}
        </p>
      )}
    </div>
  )
}

export default function Input({ label, error, hint, icon: Icon, className, id, ...rest }) {
  const auto = useId()
  const inputId = id ?? auto
  return (
    <Field label={label} error={error} hint={hint} htmlFor={inputId}>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2" aria-hidden="true" />}
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          className={cn(FIELD, 'h-11', Icon && 'pl-10', error && 'border-bau-red', className)}
          {...rest}
        />
      </div>
    </Field>
  )
}

export function Select({ label, error, hint, id, className, children, ...rest }) {
  const auto = useId()
  const selectId = id ?? auto
  return (
    <Field label={label} error={error} hint={hint} htmlFor={selectId}>
      <select id={selectId} className={cn(FIELD, 'h-11 cursor-pointer', className)} {...rest}>
        {children}
      </select>
    </Field>
  )
}
