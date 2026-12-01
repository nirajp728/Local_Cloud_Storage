import { HardDrive, MemoryStick, Save, Zap } from 'lucide-react'
import { STORAGE_STATUSES, STORAGE_TYPES } from '@/utils/constants'

export const STORAGE_ICONS = { nvme: Zap, hdd: HardDrive, sd: Save, ram: MemoryStick }

export const typeMeta = (type) => STORAGE_TYPES[type] ?? STORAGE_TYPES.sd
export const statusMeta = (status) => STORAGE_STATUSES[status] ?? STORAGE_STATUSES.offline
