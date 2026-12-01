import fs from 'node:fs/promises'
import path from 'node:path'
import { hasStorageAccess } from '../config/rbac.js'
import { badRequest, notFound } from '../utils/ApiError.js'
import { decodeId } from '../utils/ids.js'
import { listVolumes, openVolume } from '../services/storage/registry.js'
import * as files from '../services/storage/files.service.js'

/** Routes like /files/:id carry no storageId, so it is read from the id itself. */
const volumeOfId = (user, id) => openVolume(user, decodeId(id).storageId)

export async function list(req, res) {
  const { storageId, parentId, q } = req.valid.query
  const volume = await openVolume(req.user, storageId)
  if (q) return res.json(await files.searchFiles(volume, q))
  res.json(await files.listFolder(volume, parentId ? files.relFromId(volume, parentId) : ''))
}

export async function recent(req, res) {
  const usable = (await listVolumes()).filter((v) => !v.offline && hasStorageAccess(req.user, v.id))
  res.json(await files.recentFiles(usable))
}

export async function createFolder(req, res) {
  const { storageId, parentId, name } = req.valid.body
  const volume = await openVolume(req.user, storageId)
  const parentRel = parentId ? files.relFromId(volume, parentId) : ''
  res.status(201).json(await files.createFolder(volume, parentRel, name))
}

export async function upload(req, res) {
  const received = req.files ?? []
  try {
    const { storageId, parentId } = req.body ?? {}
    if (!storageId) throw badRequest('storageId is required')
    if (!received.length) throw badRequest('No files were sent')
    const volume = await openVolume(req.user, String(storageId))
    const parentRel = parentId ? files.relFromId(volume, String(parentId)) : ''
    res.status(201).json({ files: await files.saveUploads(volume, parentRel, received) })
  } finally {
    // anything not moved into place (errors, rejected requests) must not stay in the temp folder
    await Promise.allSettled(received.map((f) => fs.rm(f.path, { force: true })))
  }
}

export async function download(req, res) {
  const volume = await volumeOfId(req.user, req.valid.params.id)
  const { abs, stat } = await files.getNode(volume, req.valid.params.id)
  if (stat.isDirectory()) throw badRequest('Folders cannot be downloaded yet')
  if (!stat.isFile()) throw notFound('File not found')
  // sendFile handles Range requests (resume, video seeking) and conditional requests for us
  res.set('X-Content-Type-Options', 'nosniff')
  res.download(abs, path.basename(abs), { dotfiles: 'allow', acceptRanges: true })
}

export async function rename(req, res) {
  const volume = await volumeOfId(req.user, req.valid.params.id)
  res.json(await files.renameNode(volume, req.valid.params.id, req.valid.body.name))
}

export async function remove(req, res) {
  const volume = await volumeOfId(req.user, req.valid.params.id)
  await files.deleteNode(volume, req.valid.params.id)
  res.json({ ok: true })
}
