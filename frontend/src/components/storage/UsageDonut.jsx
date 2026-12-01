import { TONE_HEX } from '@/utils/tones'
import { formatPercent } from '@/utils/format'

/** Thick square-capped donut: used space vs. capacity. */
export default function UsageDonut({ used, total, tone = 'blue', size = 112, dim = false }) {
  const stroke = 16
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = formatPercent(used, total)
  const dash = (pct / 100) * c

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${pct}% used`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#e6dcc4" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={dim ? '#11111155' : TONE_HEX[tone]}
          strokeWidth={stroke}
          strokeDasharray={`${dash} ${c - dash}`}
          strokeLinecap="butt"
        />
        <circle cx={size / 2} cy={size / 2} r={r + stroke / 2} fill="none" stroke="#111" strokeWidth="2" />
        <circle cx={size / 2} cy={size / 2} r={r - stroke / 2} fill="none" stroke="#111" strokeWidth="2" />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xl font-extrabold">{pct}%</span>
    </div>
  )
}
