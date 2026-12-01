import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { config } from '../config/env.js'
import { ApiError, badRequest } from '../utils/ApiError.js'
import { log } from '../utils/logger.js'
import { describeVolume, listVolumes } from './storage/registry.js'

const run = promisify(execFile)

/**
 * Switching a drive bay on or off needs hardware (a MOSFET or load switch on the custom PCB,
 * driven from a GPIO). That hardware does not exist yet, so this stays a plug point:
 * set BAY_POWER_SCRIPT to an executable that receives "<storage id> on|off" and switches the bay.
 * See scripts/bay-power.example.sh.
 */
export async function setBayPower(volume, on) {
  if (!['nvme', 'hdd'].includes(volume.type)) throw badRequest(`${volume.label} cannot be powered off`)

  const script = config.storage.bayPowerScript
  if (!script) {
    throw new ApiError(501, 'Bay power control needs the custom PCB, which is not set up yet. Point BAY_POWER_SCRIPT at a script that switches the bay.')
  }

  try {
    await run(script, [volume.id, on ? 'on' : 'off'], { timeout: 30_000 })
  } catch (err) {
    log.error(`Bay power script failed for ${volume.id}`, err.message)
    throw new ApiError(502, `The bay power script failed: ${err.code ?? err.message}`)
  }

  const fresh = (await listVolumes({ force: true })).find((v) => v.id === volume.id) ?? volume
  return describeVolume(fresh)
}
