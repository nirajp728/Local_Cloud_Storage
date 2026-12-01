const UNITS = ['B', 'kB', 'MB', 'GB', 'TB', 'PB']

// Drive makers use powers of 1000, so 1 TB shows as "1 TB".
export function formatBytes(bytes, decimals = 1) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1000)), UNITS.length - 1)
  const value = bytes / 1000 ** i
  const fixed = i === 0 || value >= 100 ? 0 : decimals
  return `${value.toFixed(fixed).replace(/\.0+$/, '')} ${UNITS[i]}`
}

export function formatPercent(part, total) {
  if (!total) return 0
  return Math.min(100, Math.round((part / total) * 100))
}

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' })

export function formatRelative(iso) {
  const diff = new Date(iso).getTime() - Date.now()
  const abs = Math.abs(diff)
  const steps = [
    ['year', 365 * 86400e3],
    ['month', 30 * 86400e3],
    ['day', 86400e3],
    ['hour', 3600e3],
    ['minute', 60e3],
  ]
  for (const [unit, ms] of steps) {
    if (abs >= ms) return rtf.format(Math.round(diff / ms), unit)
  }
  return 'just now'
}

export function formatDate(iso) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${h}h`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

export function initials(name = '') {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || '?'
  )
}

/** Bytes per second as "1.2 MB/s". */
export const formatRate = (bps) => `${formatBytes(bps || 0)}/s`
