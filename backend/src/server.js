import { createApp } from './app.js'
import { connectDb, disconnectDb } from './config/db.js'
import { API_PREFIX, config } from './config/env.js'
import { prepareVolumes, describeVolume } from './services/storage/registry.js'
import { startSampler, stopSampler } from './services/system.service.js'
import { log } from './utils/logger.js'

const gb = (n) => `${(n / 1e9).toFixed(1)} GB`

async function reportStorage() {
  const volumes = await prepareVolumes()
  log.info('Storages:')
  for (const v of volumes) {
    const d = await describeVolume(v)
    const state = d.status === 'online' ? `${gb(d.usedBytes)} used of ${gb(d.capacityBytes)}` : `offline: ${d.note}`
    log.info(`  ${v.id.padEnd(7)} ${v.label.padEnd(9)} ${String(d.mount).padEnd(36)} ${state}`)
  }
  if (!config.storage.showcaseNvme) log.info('  NVMe: not looked for (SHOWCASE_NVME=false)')
  if (!config.storage.showcaseHdd) log.info('  HDD:  not looked for (SHOWCASE_HDD=false)')
}

async function main() {
  startSampler()
  await reportStorage()

  const server = createApp().listen(config.port, config.host, () => {
    log.info(`YDRIVE backend listening on http://${config.host}:${config.port}${API_PREFIX}`)
  })

  connectDb() // retries in the background until MongoDB answers

  const shutdown = async (signal) => {
    log.info(`${signal} received, shutting down`)
    stopSampler()
    server.close()
    server.closeAllConnections?.()
    await disconnectDb().catch(() => {})
    process.exit(0)
  }
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('SIGTERM', () => shutdown('SIGTERM'))
}

main().catch((err) => {
  log.error('Failed to start', err)
  process.exit(1)
})
