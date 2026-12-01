import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { readInt, readText } from './storage/sysfs.js'

/**
 * Live device vitals: CPU, memory, temperatures, network, disk throughput, power.
 * A sampler runs every two seconds so "percent" and "per second" values are real
 * measurements over an interval, not a single instant.
 */
const SAMPLE_MS = 2000
const SECTOR = 512

let prev = null
let rates = { cpu: { total: 0, cores: [] }, net: { rx: 0, tx: 0, interfaces: [] }, disks: new Map() }
let timer = null

const cpuTimes = () => os.cpus().map((c) => ({ idle: c.times.idle, total: Object.values(c.times).reduce((a, b) => a + b, 0) }))

async function readNet() {
  const text = await readText('/proc/net/dev')
  if (!text) return []
  return text
    .split('\n')
    .slice(2)
    .map((line) => {
      const [name, rest] = line.split(':')
      if (!rest) return null
      const f = rest.trim().split(/\s+/).map(Number)
      return { name: name.trim(), rx: f[0], tx: f[8] }
    })
    .filter((n) => n && n.name !== 'lo')
}

async function readDisks() {
  const text = await readText('/proc/diskstats')
  const map = new Map()
  for (const line of (text ?? '').split('\n')) {
    const f = line.trim().split(/\s+/)
    if (f.length >= 10) map.set(f[2], { read: Number(f[5]) * SECTOR, written: Number(f[9]) * SECTOR })
  }
  return map
}

async function sample() {
  const now = Date.now()
  const cur = { at: now, cpu: cpuTimes(), net: await readNet(), disks: await readDisks() }
  if (prev) {
    const dt = (now - prev.at) / 1000
    const pct = (a, b) => {
      const total = b.total - a.total
      return total > 0 ? Math.round((1 - (b.idle - a.idle) / total) * 1000) / 10 : 0
    }
    const cores = cur.cpu.map((c, i) => pct(prev.cpu[i] ?? c, c))
    const sum = (list) => list.reduce((acc, c) => ({ idle: acc.idle + c.idle, total: acc.total + c.total }), { idle: 0, total: 0 })

    const interfaces = cur.net.map((n) => {
      const before = prev.net.find((p) => p.name === n.name)
      return { name: n.name, rxBps: before ? Math.max(0, (n.rx - before.rx) / dt) : 0, txBps: before ? Math.max(0, (n.tx - before.tx) / dt) : 0 }
    })
    const disks = new Map()
    for (const [name, d] of cur.disks) {
      const before = prev.disks.get(name)
      if (before) disks.set(name, { readBps: Math.max(0, (d.read - before.read) / dt), writeBps: Math.max(0, (d.written - before.written) / dt) })
    }
    rates = {
      cpu: { total: pct(sum(prev.cpu), sum(cur.cpu)), cores },
      net: { rx: interfaces.reduce((a, i) => a + i.rxBps, 0), tx: interfaces.reduce((a, i) => a + i.txBps, 0), interfaces },
      disks,
    }
  }
  prev = cur
}

export function startSampler() {
  if (timer) return
  sample().catch(() => {})
  timer = setInterval(() => sample().catch(() => {}), SAMPLE_MS)
  timer.unref()
}

export function stopSampler() {
  clearInterval(timer)
  timer = null
}

/** Throughput of one block device (kernel name such as "mmcblk1" or "nvme0n1"), in bytes per second. */
export const getDiskRate = (disk) => rates.disks.get(disk) ?? { readBps: 0, writeBps: 0 }

/* ------------------------------ one-off readers ------------------------------ */

async function memory() {
  const text = await readText('/proc/meminfo')
  if (!text) {
    const total = os.totalmem()
    return { totalBytes: total, usedBytes: total - os.freemem(), availableBytes: os.freemem(), cachedBytes: 0, swapTotalBytes: 0, swapUsedBytes: 0 }
  }
  const kb = Object.fromEntries(text.split('\n').map((l) => l.split(':')).filter((p) => p[1]).map(([k, v]) => [k, parseInt(v, 10) * 1024]))
  const available = kb.MemAvailable ?? kb.MemFree
  return {
    totalBytes: kb.MemTotal,
    usedBytes: kb.MemTotal - available,
    availableBytes: available,
    cachedBytes: (kb.Cached ?? 0) + (kb.Buffers ?? 0),
    swapTotalBytes: kb.SwapTotal ?? 0,
    swapUsedBytes: (kb.SwapTotal ?? 0) - (kb.SwapFree ?? 0),
  }
}

async function temperatures() {
  const temps = []
  const zones = await fs.readdir('/sys/class/thermal').catch(() => [])
  for (const z of zones.filter((n) => n.startsWith('thermal_zone'))) {
    const milli = await readInt(`/sys/class/thermal/${z}/temp`)
    if (milli !== null) temps.push({ name: (await readText(`/sys/class/thermal/${z}/type`)) ?? z, c: Math.round(milli / 100) / 10 })
  }
  if (!temps.length) {
    const hw = await fs.readdir('/sys/class/hwmon').catch(() => [])
    for (const h of hw) {
      const milli = await readInt(`/sys/class/hwmon/${h}/temp1_input`)
      if (milli !== null) temps.push({ name: (await readText(`/sys/class/hwmon/${h}/name`)) ?? h, c: Math.round(milli / 100) / 10 })
    }
  }
  return temps
}

async function cpuFrequency() {
  const base = '/sys/devices/system/cpu/cpu0/cpufreq'
  const [cur, max] = await Promise.all([readInt(`${base}/scaling_cur_freq`), readInt(`${base}/cpuinfo_max_freq`)])
  return { mhz: cur === null ? null : Math.round(cur / 1000), maxMhz: max === null ? null : Math.round(max / 1000) }
}

/** Battery and mains state from the kernel's power_supply class. Without a battery (no PCB yet) the device reports mains only. */
async function power() {
  const base = '/sys/class/power_supply'
  const result = { source: 'mains', battery: false, batteryPercent: null, charging: false, watts: null }
  for (const name of await fs.readdir(base).catch(() => [])) {
    const type = await readText(path.join(base, name, 'type'))
    if (type === 'Battery') {
      const status = await readText(path.join(base, name, 'status'))
      result.battery = true
      result.batteryPercent = await readInt(path.join(base, name, 'capacity'))
      result.charging = status === 'Charging'
      const uw = await readInt(path.join(base, name, 'power_now'))
      if (uw !== null) result.watts = Math.round(uw / 1e5) / 10
      if (status === 'Discharging') result.source = 'battery'
    }
  }
  return result
}

/** Everything the dashboard needs in one call. The top-level fields keep the original shape of the API. */
export async function getVitals() {
  const [mem, temps, freq, pow] = await Promise.all([memory(), temperatures(), cpuFrequency(), power()])
  const cpuTemp = temps.length ? Math.round(Math.max(...temps.map((t) => t.c))) : null
  const mu = process.memoryUsage()

  return {
    cpuPercent: Math.round(rates.cpu.total),
    cpuTempC: cpuTemp,
    ramTotalBytes: mem.totalBytes,
    ramUsedBytes: mem.usedBytes,
    uptimeSec: Math.floor(os.uptime()),
    load: os.loadavg().map((n) => Math.round(n * 100) / 100),
    power: pow,

    cpu: {
      model: os.cpus()[0]?.model ?? 'unknown',
      cores: os.cpus().length,
      percent: rates.cpu.total,
      perCore: rates.cpu.cores,
      mhz: freq.mhz,
      maxMhz: freq.maxMhz,
    },
    memory: mem,
    temperatures: temps,
    network: {
      rxBps: Math.round(rates.net.rx),
      txBps: Math.round(rates.net.tx),
      interfaces: rates.net.interfaces.map((i) => ({ ...i, rxBps: Math.round(i.rxBps), txBps: Math.round(i.txBps) })),
    },
    process: { pid: process.pid, uptimeSec: Math.floor(process.uptime()), rssBytes: mu.rss, heapUsedBytes: mu.heapUsed, node: process.version },
    sampledAt: new Date().toISOString(),
  }
}

/** Facts that do not change while the device is running. */
export async function getInfo() {
  const [board, soc, osRelease] = await Promise.all([
    readText('/proc/device-tree/model'),
    readText('/proc/device-tree/compatible'),
    readText('/etc/os-release'),
  ])
  const prettyName = osRelease?.match(/^PRETTY_NAME="?([^"\n]+)"?/m)?.[1]
  const addresses = Object.entries(os.networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((a) => !a.internal).map((a) => ({ name, address: a.address, family: a.family, mac: a.mac })),
  )

  return {
    hostname: os.hostname(),
    board: board ?? `${os.type()} ${os.arch()}`,
    soc: soc ? soc.split('\n')[0] : null,
    os: prettyName ?? `${os.type()} ${os.release()}`,
    kernel: os.release(),
    arch: os.arch(),
    cpuModel: os.cpus()[0]?.model ?? 'unknown',
    cpuCores: os.cpus().length,
    totalMemoryBytes: os.totalmem(),
    node: process.version,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    bootedAt: new Date(Date.now() - os.uptime() * 1000).toISOString(),
    addresses,
  }
}
