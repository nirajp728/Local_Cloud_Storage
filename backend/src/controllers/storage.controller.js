import { setBayPower } from '../services/power.service.js'
import { describeVolume, getVolumeFor, listFor } from '../services/storage/registry.js'

export async function list(req, res) {
  res.json(await listFor(req.user))
}

export async function power(req, res) {
  const volume = await getVolumeFor(req.user, req.valid.params.id)
  res.json(await setBayPower(volume, req.valid.body.on))
}

export async function show(req, res) {
  res.json(await describeVolume(await getVolumeFor(req.user, req.valid.params.id)))
}
