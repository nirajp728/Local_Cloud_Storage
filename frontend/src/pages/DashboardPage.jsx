import { Link } from 'react-router-dom'
import { BatteryCharging, Clock, Cpu, Network, Plug, Thermometer } from 'lucide-react'
import Card, { CardHeader } from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import PageHeader from '@/components/ui/PageHeader'
import ProgressBar from '@/components/ui/ProgressBar'
import StatTile from '@/components/ui/StatTile'
import { ErrorNotice, Skeleton } from '@/components/ui/Feedback'
import { Triangle } from '@/components/ui/Shapes'
import UsageDonut from '@/components/storage/UsageDonut'
import { STORAGE_ICONS, statusMeta, typeMeta } from '@/components/storage/storageMeta'
import FileIcon from '@/components/files/FileIcon'
import { useAsync } from '@/hooks/useAsync'
import { useInterval } from '@/hooks/useInterval'
import { fileService } from '@/services/fileService'
import { storageService, systemService } from '@/services/storageService'
import { useAuthStore } from '@/store/authStore'
import { cn } from '@/utils/cn'
import { formatBytes, formatPercent, formatRate, formatRelative, formatUptime } from '@/utils/format'

function VolumeCard({ s }) {
  const type = typeMeta(s.type)
  const status = statusMeta(s.status)
  const Icon = STORAGE_ICONS[s.type]
  const offline = s.status === 'offline'

  const body = (
    <div className={cn('flex items-center gap-4 border-2 border-ink bg-white p-4 shadow-hard-sm transition-all', offline ? 'opacity-70' : 'hover:-translate-x-px hover:-translate-y-px hover:shadow-hard')}>
      <UsageDonut used={s.usedBytes} total={s.capacityBytes} tone={type.tone} size={92} dim={offline} />
      <div className="min-w-0 space-y-1.5">
        <p className="flex items-center gap-2 text-lg font-extrabold uppercase leading-none">
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{s.label}</span>
        </p>
        <p className="text-sm font-medium text-ink/70">
          {formatBytes(s.usedBytes)} of {formatBytes(s.capacityBytes)}
        </p>
        <Badge tone={status.tone}>{status.label}</Badge>
      </div>
    </div>
  )

  return offline ? <div>{body}</div> : <Link to={`/files?storage=${s.id}`}>{body}</Link>
}

function Meter({ label, value, display, tone }) {
  return (
    <div>
      <div className="mb-1.5 flex justify-between text-xs font-bold uppercase tracking-widest">
        <span>{label}</span>
        <span>{display}</span>
      </div>
      <ProgressBar value={value} tone={tone} label={label} />
    </div>
  )
}

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const storages = useAsync(() => storageService.list(), [])
  const vitals = useAsync(() => systemService.vitals(), [])
  const info = useAsync(() => systemService.info(), [])
  const recent = useAsync(() => fileService.recent(), [])

  useInterval(() => vitals.reload(), 5000)

  const list = storages.data ?? []
  const disks = list.filter((s) => s.type !== 'ram')
  const used = disks.reduce((n, s) => n + s.usedBytes, 0)
  const total = disks.reduce((n, s) => n + s.capacityBytes, 0)
  const online = list.filter((s) => s.status !== 'offline').length
  const v = vitals.data

  return (
    <>
      <PageHeader title="Overview" subtitle={`Hello ${user?.name?.split(' ')[0] ?? ''}. Here is how your cloud is doing.`} />

      {/* hero */}
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <Card tone="yellow" className="relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-10 -top-10 size-52 rounded-full border-2 border-ink bg-bau-red" aria-hidden="true" />
          <div className="pointer-events-none absolute bottom-6 right-24 size-16 rotate-12 border-2 border-ink bg-bau-blue" aria-hidden="true" />
          <Triangle className="pointer-events-none absolute bottom-6 right-6 h-16 w-16" />
          <p className="text-xs font-bold uppercase tracking-widest">Total stored</p>
          <p className="mt-3 text-6xl font-extrabold leading-none tracking-tight sm:text-7xl">{storages.loading && !storages.data ? '...' : formatBytes(used)}</p>
          <p className="mt-3 max-w-sm text-base font-bold">
            across {disks.length} {disks.length === 1 ? 'drive' : 'drives'}, {formatPercent(used, total)}% of {formatBytes(total)}
          </p>
          <div className="mt-6 max-w-sm">
            <ProgressBar value={formatPercent(used, total)} tone="ink" label="Total storage used" />
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-6 lg:grid-cols-1">
          <StatTile tone="blue" label="Volumes online" value={`${online}/${list.length}`} hint="NVMe, HDD, SD and RAM" icon={Plug} />
          <StatTile tone="white" label="CPU temperature" value={v ? (v.cpuTempC == null ? '--' : `${v.cpuTempC}°C`) : '...'} hint={v ? `Load ${v.load[0].toFixed(2)}` : ''} icon={Thermometer} />
        </div>
      </div>

      {/* volumes */}
      <section className="mt-10" aria-labelledby="volumes-title">
        <h2 id="volumes-title" className="mb-4 flex items-center gap-3 text-2xl">
          <span className="size-4 rounded-full bg-bau-red" aria-hidden="true" />
          Volumes
        </h2>
        {storages.error && <ErrorNotice error={storages.error} onRetry={storages.reload} />}
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {storages.loading && !storages.data
            ? Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-32" />)
            : list.map((s) => <VolumeCard key={s.id} s={s} />)}
        </div>
      </section>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        {/* vitals */}
        <Card>
          <CardHeader title="System vitals" tone="ink" icon={Cpu} actions={<Badge tone="yellow">Live</Badge>} />
          <div className="space-y-5 p-5">
            {!v ? (
              <Skeleton className="h-40" />
            ) : (
              <>
                <Meter label="CPU" value={v.cpuPercent} display={`${v.cpuPercent}%`} tone="blue" />
                <Meter label="Memory" value={formatPercent(v.ramUsedBytes, v.ramTotalBytes)} display={`${formatBytes(v.ramUsedBytes)} / ${formatBytes(v.ramTotalBytes)}`} tone="red" />
                {v.power.batteryPercent != null && <Meter label="Battery" value={v.power.batteryPercent} display={`${v.power.batteryPercent}%`} tone="yellow" />}
                <dl className="grid grid-cols-3 gap-3 border-t-2 border-ink pt-4 text-sm">
                  <div>
                    <dt className="flex items-center gap-1 text-xs font-bold uppercase tracking-widest"><Clock className="size-3.5" aria-hidden="true" />Uptime</dt>
                    <dd className="mt-1 text-xl font-extrabold">{formatUptime(v.uptimeSec)}</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-xs font-bold uppercase tracking-widest"><Plug className="size-3.5" aria-hidden="true" />Power</dt>
                    <dd className="mt-1 text-xl font-extrabold capitalize">{v.power.source}</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-xs font-bold uppercase tracking-widest"><BatteryCharging className="size-3.5" aria-hidden="true" />Draw</dt>
                    <dd className="mt-1 text-xl font-extrabold">{v.power.watts == null ? '--' : `${v.power.watts} W`}</dd>
                  </div>
                </dl>
              </>
            )}
          </div>
        </Card>

        {/* recent files */}
        <Card>
          <CardHeader title="Recent files" tone="blue" actions={<Link to="/files" className="text-xs font-bold uppercase tracking-widest underline underline-offset-4">Open files</Link>} />
          <ul className="divide-y-2 divide-ink">
            {recent.loading && !recent.data && Array.from({ length: 4 }, (_, i) => <li key={i} className="p-4"><Skeleton className="h-10" /></li>)}
            {recent.error && <li className="p-4"><ErrorNotice error={recent.error} onRetry={recent.reload} /></li>}
            {(recent.data ?? []).map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-4 py-3">
                <FileIcon item={f} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{f.name}</p>
                  <p className="text-xs font-medium text-ink/60">{f.storageLabel} · {formatBytes(f.size)}</p>
                </div>
                <span className="shrink-0 text-xs font-bold uppercase tracking-wide text-ink/60">{formatRelative(f.modifiedAt)}</span>
              </li>
            ))}
            {recent.data?.length === 0 && <li className="p-6 text-center font-medium text-ink/60">Nothing yet. Upload something!</li>}
          </ul>
        </Card>
      </div>
      {/* device details: static facts plus the extra live readings */}
      <Card className="mt-6">
        <CardHeader title="Device details" tone="yellow" icon={Network} actions={<Badge tone="paper">{info.data?.hostname ?? '...'}</Badge>} />
        {!v || !info.data ? (
          <div className="p-5"><Skeleton className="h-32" /></div>
        ) : (
          <dl className="grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Board', info.data.board],
              ['System', `${info.data.os} (kernel ${info.data.kernel})`],
              ['Processor', `${v.cpu.cores} cores${v.cpu.mhz ? `, ${v.cpu.mhz} MHz` : ''}`],
              ['Load 1 / 5 / 15 min', v.load.map((n) => n.toFixed(2)).join(' / ')],
              ['Memory in use', `${formatBytes(v.memory.usedBytes)} of ${formatBytes(v.memory.totalBytes)}`],
              ['Swap', v.memory.swapTotalBytes ? `${formatBytes(v.memory.swapUsedBytes)} of ${formatBytes(v.memory.swapTotalBytes)}` : 'none'],
              ['Network', `↓ ${formatRate(v.network.rxBps)}   ↑ ${formatRate(v.network.txBps)}`],
              ['Address', info.data.addresses.find((a) => a.family === 'IPv4')?.address ?? '--'],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-bold uppercase tracking-widest text-ink/60">{label}</dt>
                <dd className="mt-1 break-words text-base font-extrabold">{value}</dd>
              </div>
            ))}
            {v.temperatures.length > 0 && (
              <div className="sm:col-span-2 lg:col-span-4">
                <dt className="text-xs font-bold uppercase tracking-widest text-ink/60">Temperatures</dt>
                <dd className="mt-2 flex flex-wrap gap-2">
                  {v.temperatures.map((t) => <Badge key={t.name} tone="paper">{t.name} {t.c}°C</Badge>)}
                </dd>
              </div>
            )}
          </dl>
        )}
      </Card>
    </>
  )
}
