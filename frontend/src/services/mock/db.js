import { seedDb } from './seed'

const KEY = 'ydrive.mock.db.v1'
let db = null

export function getDb() {
  if (db) return db
  try {
    const raw = localStorage.getItem(KEY)
    db = raw ? JSON.parse(raw) : seedDb()
  } catch {
    db = seedDb()
  }
  return db
}

export function saveDb() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    /* quota exceeded or storage disabled: keep working in memory */
  }
}

export function newId(prefix = 'f') {
  const d = getDb()
  d.seq += 1
  return `${prefix}_${d.seq}`
}

/** Handy in the browser console: __ydriveResetMock() */
export function resetDb() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
  db = null
  getDb()
}

if (typeof window !== 'undefined') window.__ydriveResetMock = resetDb
