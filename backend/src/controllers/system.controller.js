import { getInfo, getVitals } from '../services/system.service.js'

export const vitals = async (_req, res) => res.json(await getVitals())
export const info = async (_req, res) => res.json(await getInfo())
