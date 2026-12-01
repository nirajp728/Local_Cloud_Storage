import { AxiosError } from 'axios'
import { ROLES, PERMISSIONS } from '@/utils/constants'
import { getDb, saveDb, newId } from './db'

/**
 * An axios adapter that answers API calls inside the browser.
 * It follows the same contract the real backend will implement
 * (see README.md, "API contract"), so swapping it out later needs no
 * changes in services/ or in the UI.
 */

class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
const fail = (status, message) => {
  throw new HttpError(status, message)
}
const created = (data) => ({ __status: 201, data })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/* ------------------------------ helpers ------------------------------ */
const publicUser = (u) => {
  const copy = { ...u }
  delete copy.password
  return { ...copy, permissions: ROLES[u.role]?.permissions ?? [] }
}

const makeToken = (userId) => `mock.${userId}.${Date.now() + 15 * 60 * 1000}`

function authUser(config) {
  const raw = config.headers?.get?.('Authorization') ?? config.headers?.Authorization ?? ''
  const token = String(raw).replace(/^Bearer\s+/i, '')
  const [prefix, userId, exp] = token.split('.')
  if (prefix !== 'mock' || !userId) fail(401, 'Sign in to continue')
  if (Number(exp) < Date.now()) fail(401, 'Token expired')
  const user = getDb().users.find((u) => u.id === userId)
  if (!user || user.status !== 'active') fail(401, 'Account unavailable')
  return user
}

const requirePerm = (user, perm) => {
  if (!ROLES[user.role].permissions.includes(perm)) fail(403, 'Your role does not allow that')
}

const hasStorage = (user, id) => user.storageAccess.includes('*') || user.storageAccess.includes(id)

function getStorage(user, id) {
  const s = getDb().storages.find((x) => x.id === id)
  if (!s) fail(404, 'Storage not found')
  if (!hasStorage(user, id)) fail(403, 'You do not have access to this storage')
  return s
}

function openStorage(user, id) {
  const s = getStorage(user, id)
  if (s.status === 'offline') fail(409, `${s.label} is powered off. An admin can power the bay on.`)
  return s
}

function getFile(user, id) {
  const f = getDb().files.find((x) => x.id === id)
  if (!f) fail(404, 'File not found')
  openStorage(user, f.storageId)
  return f
}

const sortItems = (items) =>
  [...items].sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1))

function breadcrumbs(parentId) {
  const files = getDb().files
  const path = []
  let cur = files.find((f) => f.id === parentId)
  while (cur) {
    path.unshift({ id: cur.id, name: cur.name })
    cur = files.find((f) => f.id === cur.parentId)
  }
  return path
}

function descendants(id) {
  const files = getDb().files
  const out = []
  const walk = (pid) =>
    files.filter((f) => f.parentId === pid).forEach((f) => {
      out.push(f)
      walk(f.id)
    })
  walk(id)
  return out
}

const nameTaken = (storageId, parentId, name, ignoreId) =>
  getDb().files.some(
    (f) =>
      f.storageId === storageId &&
      (f.parentId ?? null) === (parentId ?? null) &&
      f.name.toLowerCase() === name.toLowerCase() &&
      f.id !== ignoreId,
  )

const cleanName = (value) => {
  const name = String(value ?? '').trim()
  if (!name) fail(400, 'Name is required')
  if (/[\\/]/.test(name)) fail(400, 'Names cannot contain slashes')
  return name
}

// small, believable jitter so the UI looks alive
function live(s, i) {
  if (s.status === 'offline') return { ...s, tempC: 0, readMBps: 0, writeMBps: 0 }
  const wobble = Math.sin(Date.now() / 45000 + i)
  return { ...s, tempC: s.tempC ? Math.round(s.tempC + wobble * 2) : 0 }
}

const BOOTED_AT = Date.now() - (3 * 86400 + 4 * 3600) * 1000

/* ------------------------------- routes ------------------------------- */
const routes = []
const on = (method, pattern, handler, { auth = true } = {}) =>
  routes.push({ method, re: new RegExp(`^${pattern}$`), handler, auth })

/* auth */
on('post', '/auth/login', ({ body }) => {
  const db = getDb()
  const u = db.users.find((x) => x.email.toLowerCase() === String(body?.email ?? '').toLowerCase())
  if (!u || u.password !== body?.password) fail(401, 'Wrong email or password')
  if (u.status === 'pending') fail(403, 'Your account is waiting for admin approval')
  if (u.status !== 'active') fail(403, 'This account is disabled')
  u.lastLogin = new Date().toISOString()
  db.session = u.id
  saveDb()
  return { accessToken: makeToken(u.id), user: publicUser(u) }
}, { auth: false })

on('post', '/auth/register', ({ body }) => {
  const db = getDb()
  const name = String(body?.name ?? '').trim()
  const email = String(body?.email ?? '').trim().toLowerCase()
  if (!name || !email || String(body?.password ?? '').length < 8) fail(400, 'Name, email and a password of 8+ characters are required')
  if (db.users.some((u) => u.email.toLowerCase() === email)) fail(409, 'That email is already registered')
  db.users.push({ id: newId('u'), name, email, password: body.password, role: 'viewer', status: 'pending', storageAccess: [], createdAt: new Date().toISOString(), lastLogin: null })
  saveDb()
  return created({ message: 'Account created. An admin needs to approve it before you can sign in.' })
}, { auth: false })

on('post', '/auth/refresh', () => {
  const db = getDb()
  const u = db.users.find((x) => x.id === db.session && x.status === 'active')
  if (!u) fail(401, 'Session expired')
  return { accessToken: makeToken(u.id) }
}, { auth: false })

on('post', '/auth/logout', () => {
  getDb().session = null
  saveDb()
  return { ok: true }
}, { auth: false })

on('post', '/auth/oauth/(\\w+)', () => {
  const db = getDb()
  const u = db.users[0]
  db.session = u.id
  saveDb()
  return { accessToken: makeToken(u.id), user: publicUser(u) }
}, { auth: false })

on('get', '/auth/me', ({ user }) => publicUser(user))

on('post', '/auth/password', ({ user, body }) => {
  if (user.password !== body?.current) fail(400, 'Current password is wrong')
  if (String(body?.next ?? '').length < 8) fail(400, 'New password needs 8+ characters')
  user.password = body.next
  saveDb()
  return { ok: true }
})

/* storages and system */
on('get', '/storages', ({ user }) => {
  requirePerm(user, PERMISSIONS.STORAGE_VIEW)
  return getDb().storages.map((s, i) => live(s, i)).filter((s) => hasStorage(user, s.id))
})

on('post', '/storages/([\\w-]+)/power', async ({ user, match, body }) => {
  requirePerm(user, PERMISSIONS.STORAGE_MANAGE)
  const s = getStorage(user, match[0])
  if (!['nvme', 'hdd'].includes(s.type)) fail(400, `${s.label} cannot be powered off`)
  await sleep(900) // bays take a moment to spin up
  s.status = body?.on ? 'online' : 'offline'
  saveDb()
  return live(s, 0)
})

on('get', '/system/vitals', () => {
  const t = Date.now() / 1000
  const cpu = Math.max(3, Math.round(18 + Math.sin(t / 7) * 9 + Math.sin(t / 2.3) * 4))
  const used = Math.round(1.7e9 + Math.sin(t / 13) * 0.2e9)
  const temp = Math.round(47 + cpu / 4 + Math.sin(t / 11) * 1.5)
  const load = [0.4 + cpu / 100, 0.35, 0.3]
  return {
    cpuPercent: cpu,
    cpuTempC: temp,
    ramTotalBytes: 4e9,
    ramUsedBytes: used,
    uptimeSec: Math.floor((Date.now() - BOOTED_AT) / 1000),
    load,
    power: { source: 'mains', battery: true, batteryPercent: 87, charging: false, watts: Math.round((7.8 + cpu / 12) * 10) / 10 },
    cpu: { model: 'ARM Cortex-A53', cores: 4, percent: cpu, perCore: [cpu, cpu - 2, cpu + 3, cpu - 5].map((n) => Math.max(0, n)), mhz: 1400, maxMhz: 1400 },
    memory: { totalBytes: 4e9, usedBytes: used, availableBytes: 4e9 - used, cachedBytes: 0.9e9, swapTotalBytes: 0, swapUsedBytes: 0 },
    temperatures: [{ name: 'main0_thermal', c: temp }, { name: 'main1_thermal', c: temp - 2 }],
    network: { rxBps: Math.round(40e3 + Math.abs(Math.sin(t / 3)) * 600e3), txBps: Math.round(12e3 + Math.abs(Math.sin(t / 5)) * 200e3), interfaces: [] },
    process: { pid: 1, uptimeSec: 3600, rssBytes: 90e6, heapUsedBytes: 40e6, node: 'v22' },
    sampledAt: new Date().toISOString(),
  }
})

on('get', '/system/info', () => ({
  hostname: 'beagley-ai',
  board: 'BeagleBoard.org BeagleY-AI',
  soc: 'ti,j722s',
  os: 'Debian GNU/Linux 12 (bookworm)',
  kernel: '6.6.58-ti-arm64',
  arch: 'arm64',
  cpuModel: 'ARM Cortex-A53',
  cpuCores: 4,
  totalMemoryBytes: 4e9,
  node: 'v22',
  timezone: 'Asia/Calcutta',
  bootedAt: new Date(BOOTED_AT).toISOString(),
  addresses: [{ name: 'wlan0', address: '192.168.1.42', family: 'IPv4', mac: '00:00:00:00:00:00' }],
}))

/* files */
on('get', '/files/recent', ({ user }) => {
  requirePerm(user, PERMISSIONS.FILES_READ)
  const db = getDb()
  const usable = new Set(db.storages.filter((s) => s.status !== 'offline' && hasStorage(user, s.id)).map((s) => s.id))
  return db.files
    .filter((f) => f.type === 'file' && usable.has(f.storageId))
    .sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt))
    .slice(0, 6)
    .map((f) => ({ ...f, storageLabel: db.storages.find((s) => s.id === f.storageId)?.label }))
})

on('get', '/files', ({ user, query }) => {
  requirePerm(user, PERMISSIONS.FILES_READ)
  openStorage(user, query.storageId)
  const all = getDb().files.filter((f) => f.storageId === query.storageId)
  const q = String(query.q ?? '').trim().toLowerCase()
  if (q) return { items: sortItems(all.filter((f) => f.name.toLowerCase().includes(q))), path: [] }
  const parentId = query.parentId ?? null
  if (parentId && !all.some((f) => f.id === parentId && f.type === 'folder')) fail(404, 'Folder not found')
  return { items: sortItems(all.filter((f) => (f.parentId ?? null) === parentId)), path: breadcrumbs(parentId) }
})

on('post', '/files/folder', ({ user, body }) => {
  requirePerm(user, PERMISSIONS.FILES_WRITE)
  openStorage(user, body?.storageId)
  const name = cleanName(body?.name)
  const parentId = body?.parentId ?? null
  if (nameTaken(body.storageId, parentId, name)) fail(409, 'Something with that name already exists here')
  const folder = { id: newId(), storageId: body.storageId, parentId, name, type: 'folder', size: 0, mime: null, modifiedAt: new Date().toISOString(), owner: user.name }
  getDb().files.push(folder)
  saveDb()
  return created(folder)
})

on('post', '/files/upload', async ({ user, body, config }) => {
  requirePerm(user, PERMISSIONS.FILES_WRITE)
  const storageId = body.get('storageId')
  const parentId = body.get('parentId') || null
  const storage = openStorage(user, storageId)
  const incoming = body.getAll('files')
  const total = incoming.reduce((n, f) => n + f.size, 0)
  if (storage.usedBytes + total > storage.capacityBytes) fail(413, `Not enough free space on ${storage.label}`)

  // pretend the bytes travel over the network
  for (let i = 1; i <= 8; i += 1) {
    await sleep(110)
    config.onUploadProgress?.({ loaded: (total * i) / 8, total: total || 1 })
  }

  const saved = incoming.map((f) => {
    let name = f.name
    if (nameTaken(storageId, parentId, name)) name = `${Date.now().toString(36)}-${name}`
    const rec = { id: newId(), storageId, parentId, name, type: 'file', size: f.size, mime: f.type || 'application/octet-stream', modifiedAt: new Date().toISOString(), owner: user.name }
    getDb().files.push(rec)
    return rec
  })
  storage.usedBytes += total
  saveDb()
  return created({ files: saved })
})

on('get', '/files/([\\w-]+)/download', ({ user, match }) => {
  requirePerm(user, PERMISSIONS.FILES_READ)
  const f = getFile(user, match[0])
  if (f.type === 'folder') fail(400, 'Folders cannot be downloaded yet')
  return new Blob([`Demo content for ${f.name}\nThis file is served by the mock API.\n`], { type: 'text/plain' })
})

on('patch', '/files/([\\w-]+)', ({ user, match, body }) => {
  requirePerm(user, PERMISSIONS.FILES_WRITE)
  const f = getFile(user, match[0])
  const name = cleanName(body?.name)
  if (nameTaken(f.storageId, f.parentId, name, f.id)) fail(409, 'Something with that name already exists here')
  f.name = name
  f.modifiedAt = new Date().toISOString()
  saveDb()
  return f
})

on('delete', '/files/([\\w-]+)', ({ user, match }) => {
  requirePerm(user, PERMISSIONS.FILES_DELETE)
  const db = getDb()
  const f = getFile(user, match[0])
  const doomed = [f, ...descendants(f.id)]
  const freed = doomed.reduce((n, x) => n + (x.type === 'file' ? x.size : 0), 0)
  const ids = new Set(doomed.map((x) => x.id))
  db.files = db.files.filter((x) => !ids.has(x.id))
  const s = db.storages.find((x) => x.id === f.storageId)
  s.usedBytes = Math.max(0, s.usedBytes - freed)
  saveDb()
  return { ok: true }
})

/* users (admin) */
const adminOnly = (user) => requirePerm(user, PERMISSIONS.USERS_MANAGE)
const knownAccess = (list) => {
  const ids = new Set(getDb().storages.map((s) => s.id))
  const arr = Array.isArray(list) ? list : []
  return arr.includes('*') ? ['*'] : arr.filter((id) => ids.has(id))
}

on('get', '/users', ({ user }) => {
  adminOnly(user)
  return getDb().users.map(publicUser)
})

on('post', '/users', ({ user, body }) => {
  adminOnly(user)
  const db = getDb()
  const email = String(body?.email ?? '').trim().toLowerCase()
  if (!String(body?.name ?? '').trim() || !email) fail(400, 'Name and email are required')
  if (String(body?.password ?? '').length < 8) fail(400, 'Password needs 8+ characters')
  if (!ROLES[body?.role]) fail(400, 'Unknown role')
  if (db.users.some((u) => u.email.toLowerCase() === email)) fail(409, 'That email is already registered')
  const rec = { id: newId('u'), name: body.name.trim(), email, password: body.password, role: body.role, status: 'active', storageAccess: knownAccess(body.storageAccess), createdAt: new Date().toISOString(), lastLogin: null }
  db.users.push(rec)
  saveDb()
  return created(publicUser(rec))
})

on('patch', '/users/([\\w-]+)', ({ user, match, body }) => {
  adminOnly(user)
  const u = getDb().users.find((x) => x.id === match[0])
  if (!u) fail(404, 'User not found')
  if (u.id === user.id && (body?.role && body.role !== u.role || body?.status && body.status !== 'active')) {
    fail(400, 'You cannot demote or disable your own account')
  }
  if (body?.name) u.name = String(body.name).trim()
  if (body?.role) {
    if (!ROLES[body.role]) fail(400, 'Unknown role')
    u.role = body.role
  }
  if (body?.status) u.status = body.status
  if (body?.storageAccess) u.storageAccess = knownAccess(body.storageAccess)
  saveDb()
  return publicUser(u)
})

on('delete', '/users/([\\w-]+)', ({ user, match }) => {
  adminOnly(user)
  const db = getDb()
  if (match[0] === user.id) fail(400, 'You cannot delete your own account')
  if (!db.users.some((u) => u.id === match[0])) fail(404, 'User not found')
  db.users = db.users.filter((u) => u.id !== match[0])
  saveDb()
  return { ok: true }
})

/* ------------------------------- adapter ------------------------------- */
export async function mockAdapter(config) {
  await sleep(180 + Math.random() * 180)

  const method = (config.method ?? 'get').toLowerCase()
  const path = (config.url ?? '').split('?')[0]
  const reply = (status, data) => ({ data, status, statusText: String(status), headers: {}, config, request: {} })

  try {
    const route = routes.find((r) => r.method === method && r.re.test(path))
    if (!route) fail(404, `No mock route for ${method.toUpperCase()} ${path}`)

    const user = route.auth ? authUser(config) : null
    let body = config.data
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body)
      } catch {
        /* leave as text */
      }
    }

    const out = await route.handler({
      user,
      match: path.match(route.re).slice(1),
      query: config.params ?? {},
      body,
      config,
    })
    return out?.__status ? reply(out.__status, out.data) : reply(200, out)
  } catch (e) {
    if (!(e instanceof HttpError)) throw e
    throw new AxiosError(
      e.message,
      e.status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST,
      config,
      {},
      reply(e.status, { message: e.message }),
    )
  }
}
