import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import multer from 'multer'
import { config } from '../config/env.js'
import { badRequest } from '../utils/ApiError.js'
import { openVolume } from '../services/storage/registry.js'
import { tempDirFor } from '../services/storage/files.service.js'

/**
 * Uploads stream straight to disk (never into RAM, the Beagle only has 4 GB) inside the
 * target drive's own hidden temp folder, so the final move is an instant rename and the SD card
 * is not worn by files that are headed for another drive.
 *
 * The form fields `storageId` (and `parentId`) must come BEFORE the files, as the web app sends them.
 */
const storage = multer.diskStorage({
  async destination(req, _file, cb) {
    try {
      if (!req.body?.storageId) throw badRequest('Send storageId before the files in the upload form')
      const volume = await openVolume(req.user, String(req.body.storageId))
      const dir = tempDirFor(volume)
      await fs.mkdir(dir, { recursive: true })
      cb(null, dir)
    } catch (err) {
      cb(err)
    }
  },
  filename: (_req, _file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}.part`),
})

const limits = { files: 50, fields: 10, ...(config.storage.maxUploadBytes ? { fileSize: config.storage.maxUploadBytes } : {}) }

export const receiveFiles = multer({ storage, limits, defParamCharset: 'utf8' }).array('files')
