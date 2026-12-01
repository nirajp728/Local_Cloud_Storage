import fs from 'node:fs/promises'
import path from 'node:path'
import mime from 'mime-types'
import { badRequest } from './ApiError.js'

/** Folder inside every storage root that holds the app's own temp files. Never shown or reachable. */
export const INTERNAL_DIR = '.ydrive'

export const mimeFor = (name) => mime.lookup(name) || 'application/octet-stream'

/** Validates a single file or folder name typed by a user or sent by a browser. */
export function cleanName(value) {
  const name = String(value ?? '').normalize('NFC').trim()
  if (!name) throw badRequest('Name is required')
  if (/[\\/\0]/.test(name)) throw badRequest('Names cannot contain slashes')
  if (name === '.' || name === '..') throw badRequest('That name is not allowed')
  if (Buffer.byteLength(name) > 255) throw badRequest('Name is too long')
  if (name.toLowerCase().startsWith(INTERNAL_DIR)) throw badRequest('That name is reserved')
  return name
}

/** "report.pdf" -> "report (1).pdf" -> "report (2).pdf" until the name is free in `dir`. */
export async function uniqueName(dir, name) {
  const ext = path.extname(name)
  const base = ext ? name.slice(0, -ext.length) : name
  for (let n = 0; n < 1000; n += 1) {
    const candidate = n === 0 ? name : `${base} (${n})${ext}`
    try {
      await fs.lstat(path.join(dir, candidate))
    } catch (err) {
      if (err.code === 'ENOENT') return candidate
      throw err
    }
  }
  return `${Date.now().toString(36)}-${name}`
}

/** Runs `fn` over `items` with at most `limit` in flight. */
export async function mapLimit(items, limit, fn) {
  const queue = [...items]
  await Promise.all(
    Array.from({ length: Math.min(limit, queue.length) }, async () => {
      while (queue.length) await fn(queue.shift())
    }),
  )
}
