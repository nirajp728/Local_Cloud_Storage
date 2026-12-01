import { useState } from 'react'
import { Gauge, Power, RefreshCw, Thermometer } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Card, { CardHeader } from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { ErrorNotice, Skeleton } from '@/components/ui/Feedback'
import { ConfirmDialog } from '@/components/files/Dialogs'
import UsageDonut from '@/components/storage/UsageDonut'
import { STORAGE_ICONS, statusMeta, typeMeta } from '@/components/storage/storageMeta'
import { useAsync } from '@/hooks/useAsync'
import { useCan } from '@/hooks/useCan'
import { useInterval } from '@/hooks/useInterval'
import { errorMessage } from '@/services/api'
import { storageService } from '@/services/storageService'
import { useUiStore } from '@/store/uiStore'
import { PERMISSIONS } from '@/utils/constants'
import { cn } from '@/utils/cn'
import { formatBytes } from '@/utils/format'
import { TONE_BG } from '@/utils/tones'

/** Front view of the enclosure: one tile per bay, coloured by device type. */
function BayMap({ volumes }) {
  const byId = Object.fromEntries(volumes.map((v) => [v.id, v]))
  const slot = (id, label, className) => {
    const v = byId[id]
    if (!v) {
      return (
        <div key={id} className={cn('grid place-items-center border-2 border-dashed border-ink/50 text-xs font-bold uppercase tracking-widest text-ink/40', className)}>
          {label} · not connected
        </div>
      )
    }
    const tone = typeMeta(v.type).tone
    const off = v.status === 'offline'
    return (
      <a
        key={id}
        href={`#vol-${id}`}
        className={cn(
          'flex flex-col justify-between border-2 border-ink p-3 transition-transform hover:-translate-y-0.5',
          off ? 'bg-paper-deep text-ink' : TONE_BG[tone],
          off && 'bg-hatch',
          v.status === 'standby' && 'opacity-80',
          className,
        )}
        title={`${v.label}: ${statusMeta(v.status).label}`}
      >
        <span className="text-xs font-bold uppercase tracking-widest">{label}</span>
        <span className="text-sm font-extrabold uppercase">{off ? 'Off' : formatBytes(v.capacityBytes, 0)}</span>
      </a>
    )
  }

  return (
    <Card>
      <CardHeader title="Enclosure, front view" tone="yellow" />
      <div className="grid gap-4 bg-dots p-5 sm:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {slot('nvme-1', 'N1', 'h-24')}
            {slot('nvme-2', 'N2', 'h-24')}
            {slot('nvme-3', 'N3', 'h-24')}
          </div>
          <div className="grid grid-cols-2 gap-4">
            {slot('hdd-1', 'H1', 'h-28')}
            {slot('hdd-2', 'H2', 'h-28')}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-1">
          {slot('sd-1', 'SD', 'h-24 sm:h-full')}
          {slot('ram-1', 'RAM', 'h-24 sm:h-full')}
        </div>
      </div>
    </Card>
  )
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div>
      <dt className="flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-ink/60">
        <Icon className="size-3.5" aria-hidden="true" />
        {label}
      </dt>
      <dd className="mt-1 text-lg font-extrabold">{value}</dd>
    </div>
  )
}

function VolumeDetail({ s, canManage, busy, onPower }) {
  const type = typeMeta(s.type)
  const status = statusMeta(s.status)
  const Icon = STORAGE_ICONS[s.type]
  const off = s.status === 'offline'
  const switchable = canManage && ['nvme', 'hdd'].includes(s.type)

  return (
    <Card id={`vol-${s.id}`} className="scroll-mt-6">
      <CardHeader
        title={s.label}
        icon={Icon}
        tone={type.tone}
        actions={<Badge tone="paper">{status.label}</Badge>}
      />
      <div className="flex gap-5 p-5">
        <UsageDonut used={s.usedBytes} total={s.capacityBytes} tone={type.tone} size={104} dim={off} />
        <div className="min-w-0 flex-1 space-y-1 text-sm">
          <p className="font-extrabold uppercase">{type.label}</p>
          <p className="font-medium">{s.model}</p>
          <p className="text-ink/60">{s.bay} · {s.link}</p>
          <p className="font-mono text-xs text-ink/60">{s.mount}</p>
          <p className="pt-1 font-bold">{formatBytes(s.usedBytes)} used · {formatBytes(s.capacityBytes - s.usedBytes)} free</p>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-3 border-t-2 border-ink px-5 py-4">
        <Stat icon={Thermometer} label="Temp" value={off || !s.tempC ? '--' : `${s.tempC}°C`} />
        <Stat icon={Gauge} label="Read" value={off ? '--' : `${s.readMBps} MB/s`} />
        <Stat icon={Gauge} label="Write" value={off ? '--' : `${s.writeMBps} MB/s`} />
      </dl>
      {switchable && (
        <div className="border-t-2 border-ink bg-paper-deep/60 px-5 py-3">
          <Button size="sm" variant={off ? 'blue' : 'paper'} icon={Power} loading={busy} onClick={() => onPower(s)}>
            {off ? 'Power bay on' : 'Power bay off'}
          </Button>
        </div>
      )}
    </Card>
  )
}

export default function StoragePage() {
  const canManage = useCan(PERMISSIONS.STORAGE_MANAGE)
  const toast = useUiStore((s) => s.pushToast)
  const storages = useAsync(() => storageService.list(), [])
  const [busyId, setBusyId] = useState(null)
  const [confirm, setConfirm] = useState(null)

  useInterval(() => storages.reload(), 10000)

  const volumes = storages.data ?? []

  const setPower = async (s, on) => {
    setBusyId(s.id)
    try {
      await storageService.power(s.id, on)
      toast({ tone: on ? 'blue' : 'yellow', title: `${s.label} ${on ? 'powered on' : 'powered off'}` })
      await storages.reload()
    } catch (err) {
      toast({ tone: 'red', title: 'Could not change power', message: errorMessage(err) })
    } finally {
      setBusyId(null)
    }
  }

  const onPower = (s) => (s.status === 'offline' ? setPower(s, true) : setConfirm(s))

  return (
    <>
      <PageHeader
        title="Storage"
        subtitle="Every drive connected to the box, at a glance."
        actions={<Button icon={RefreshCw} onClick={storages.reload} loading={storages.loading && Boolean(storages.data)}>Refresh</Button>}
      />

      {storages.error && <ErrorNotice error={storages.error} onRetry={storages.reload} className="mb-6" />}

      {storages.loading && !storages.data ? (
        <div className="grid gap-6 md:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>
      ) : (
        <>
          <BayMap volumes={volumes} />
          <div className="mt-8 grid gap-6 md:grid-cols-2 2xl:grid-cols-3">
            {volumes.map((s) => (
              <VolumeDetail key={s.id} s={s} canManage={canManage} busy={busyId === s.id} onPower={onPower} />
            ))}
          </div>
        </>
      )}

      {confirm && (
        <ConfirmDialog
          open
          tone="red"
          title={`Power off ${confirm.label}?`}
          confirmLabel="Power off"
          message="Files on this drive become unavailable until it is powered on again. Make sure nobody is uploading."
          onClose={() => setConfirm(null)}
          onConfirm={async () => {
            const s = confirm
            setConfirm(null)
            await setPower(s, false)
          }}
        />
      )}
    </>
  )
}
