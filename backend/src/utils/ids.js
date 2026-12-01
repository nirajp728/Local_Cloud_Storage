import { notFound } from './ApiError.js'

/**
 * File and folder ids are stateless: base64url("<storageId>:<path inside the storage>").
 * The filesystem stays the single source of truth, so files you drop into the
 * folder by hand show up in the app without any database entry.
 */
export function encodeId(storageId, relPath) {
  return Buffer.from(`${storageId}:${relPath}`, 'utf8').toString('base64url')
}

export function decodeId(id) {
  if (typeof id !== 'string' || id.length === 0 || id.length > 4096 || !/^[A-Za-z0-9_-]+$/.test(id)) throw notFound('File not found')
  const text = Buffer.from(id, 'base64url').toString('utf8')
  const i = text.indexOf(':')
  if (i < 1) throw notFound('File not found')
  return { storageId: text.slice(0, i), rel: text.slice(i + 1) }
}
