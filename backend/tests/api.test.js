import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { client, startTestServer } from './helpers/setup.js'

let t
let root // the SD card storage root on disk

before(async () => {
  t = await startTestServer({ ADMIN_EMAIL: 'admin@test.local', ADMIN_PASSWORD: 'admin-password' })
  await t.users.ensureAdmin()
  root = t.config.storage.sdRoot
})
after(() => t.close())

const admin = () => client(t.base)
const upload = (c, files, fields = { storageId: 'sd-1' }) => {
  const form = new FormData()
  for (const [k, v] of Object.entries(fields)) if (v) form.append(k, v)
  for (const [name, content] of files) form.append('files', new Blob([content]), name)
  return c.upload('/files/upload', form)
}

describe('auth and users', () => {
  it('health is public', async () => {
    const res = await client(t.base).get('/health')
    assert.equal(res.status, 200)
    assert.equal(res.body.status, 'ok')
  })

  it('rejects requests without a token', async () => {
    assert.equal((await client(t.base).get('/storages')).status, 401)
    assert.equal((await client(t.base).get('/files?storageId=sd-1')).status, 401)
  })

  it('register creates a pending viewer who cannot sign in until approved', async () => {
    const c = client(t.base)
    const reg = await c.post('/auth/register', { name: 'Vera Viewer', email: 'VERA@test.local', password: 'viewer-pass-1' })
    assert.equal(reg.status, 201)
    assert.equal((await c.post('/auth/register', { name: 'Vera', email: 'vera@test.local', password: 'viewer-pass-1' })).status, 409)
    const login = await c.login('vera@test.local', 'viewer-pass-1')
    assert.equal(login.status, 403)
    assert.match(login.body.message, /waiting for admin approval/)
  })

  it('validates input with readable messages', async () => {
    const res = await client(t.base).post('/auth/register', { name: 'X', email: 'nope', password: '123' })
    assert.equal(res.status, 400)
    assert.match(res.body.message, /email|password/)
  })

  it('login fails with the same message for bad password and unknown email', async () => {
    const c = client(t.base)
    const a = await c.login('admin@test.local', 'wrong-password')
    const b = await c.login('ghost@test.local', 'wrong-password')
    assert.equal(a.status, 401)
    assert.equal(b.status, 401)
    assert.equal(a.body.message, b.body.message)
  })

  it('admin signs in and gets all permissions', async () => {
    const c = admin()
    const res = await c.login('admin@test.local', 'admin-password')
    assert.equal(res.status, 200)
    assert.ok(res.body.accessToken)
    assert.equal(res.body.user.role, 'admin')
    assert.deepEqual(res.body.user.storageAccess, ['*'])
    assert.ok(res.body.user.permissions.includes('users.manage'))
    assert.equal(res.body.user.passwordHash, undefined)
    assert.match(c.cookie, /ydrive_rt=/)
    assert.equal((await c.get('/auth/me')).body.email, 'admin@test.local')
  })

  it('admin approves a pending user, who then only gets viewer powers', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')
    const pending = (await a.get('/users')).body.find((u) => u.email === 'vera@test.local')
    assert.equal(pending.status, 'pending')

    const approved = await a.patch(`/users/${pending.id}`, { status: 'active', storageAccess: ['sd-1'] })
    assert.equal(approved.status, 200)

    const v = client(t.base)
    assert.equal((await v.login('vera@test.local', 'viewer-pass-1')).status, 200)
    assert.equal((await v.get('/users')).status, 403)
    assert.equal((await v.post('/users', { name: 'x', email: 'x@test.local', password: 'password123', role: 'admin' })).status, 403)
    assert.equal((await v.post('/files/folder', { storageId: 'sd-1', name: 'nope' })).status, 403)
    assert.equal((await v.post('/storages/nvme-1/power', { on: false })).status, 403)
    assert.equal((await upload(v, [['a.txt', 'x']])).status, 403)
    assert.equal((await v.get('/storages')).status, 200)
  })

  it('creates users with a role and limits their storage', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')
    const res = await a.post('/users', { name: 'Edith', email: 'edith@test.local', password: 'editor-pass-1', role: 'editor', storageAccess: ['ram-1'] })
    assert.equal(res.status, 201)
    assert.equal(res.body.role, 'editor')

    const e = client(t.base)
    await e.login('edith@test.local', 'editor-pass-1')
    const list = (await e.get('/storages')).body
    assert.deepEqual(list.map((s) => s.id), ['ram-1'])
    assert.equal((await e.get('/files?storageId=sd-1')).status, 403) // no access to the SD card
    assert.equal((await e.post('/files/folder', { storageId: 'ram-1', name: 'ok' })).status, 201)
    assert.equal((await a.post('/users', { name: 'Dup', email: 'edith@test.local', password: 'editor-pass-1', role: 'viewer' })).status, 409)
    assert.equal((await a.post('/users', { name: 'Bad', email: 'bad@test.local', password: 'editor-pass-1', role: 'root' })).status, 400)
  })

  it('protects the last admin and the admin themself', async () => {
    const a = admin()
    const { body: me } = await a.login('admin@test.local', 'admin-password').then((r) => r)
    const id = me.user.id
    assert.equal((await a.patch(`/users/${id}`, { role: 'viewer' })).status, 400)
    assert.equal((await a.patch(`/users/${id}`, { status: 'disabled' })).status, 400)
    assert.equal((await a.delete(`/users/${id}`)).status, 400)
    assert.equal((await a.patch('/users/not-an-id', { name: 'x' })).status, 404)
  })

  it('disabling a user locks them out immediately', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')
    const e = client(t.base)
    await e.login('edith@test.local', 'editor-pass-1')
    assert.equal((await e.get('/storages')).status, 200)
    const edith = (await a.get('/users')).body.find((u) => u.email === 'edith@test.local')
    await a.patch(`/users/${edith.id}`, { status: 'disabled' })
    assert.equal((await e.get('/storages')).status, 401)
    assert.equal((await e.login('edith@test.local', 'editor-pass-1')).status, 403)
    await a.patch(`/users/${edith.id}`, { status: 'active' })
  })

  it('changes the password', async () => {
    const c = client(t.base)
    await c.login('vera@test.local', 'viewer-pass-1')
    assert.equal((await c.post('/auth/password', { current: 'nope-nope', next: 'brand-new-pass' })).status, 400)
    assert.equal((await c.post('/auth/password', { current: 'viewer-pass-1', next: 'brand-new-pass' })).status, 200)
    assert.equal((await client(t.base).login('vera@test.local', 'viewer-pass-1')).status, 401)
    assert.equal((await client(t.base).login('vera@test.local', 'brand-new-pass')).status, 200)
  })
})

describe('sessions', () => {
  it('refresh rotates the cookie and issues a working access token', async () => {
    const c = admin()
    await c.login('admin@test.local', 'admin-password')
    const before = c.cookie
    const res = await c.post('/auth/refresh', undefined)
    assert.equal(res.status, 200)
    assert.notEqual(c.cookie, before)
    c.setToken(res.body.accessToken)
    assert.equal((await c.get('/auth/me')).status, 200)
  })

  it('an old refresh token cannot be replayed after the grace period', async () => {
    const c = admin()
    await c.login('admin@test.local', 'admin-password')
    const stolen = c.cookie
    await c.post('/auth/refresh', undefined) // rotates: `stolen` is now revoked
    t.tokenRows.forEach((r) => r.revokedAt && (r.revokedAt = new Date(Date.now() - 60_000)))
    const thief = client(t.base)
    thief.cookie = stolen
    assert.equal((await thief.post('/auth/refresh', undefined)).status, 401)
    assert.equal((await c.post('/auth/refresh', undefined)).status, 401) // the whole login family was revoked
  })

  it('logout revokes the session', async () => {
    const c = admin()
    await c.login('admin@test.local', 'admin-password')
    const cookie = c.cookie
    assert.equal((await c.post('/auth/logout', undefined)).status, 200)
    const again = client(t.base)
    again.cookie = cookie
    assert.equal((await again.post('/auth/refresh', undefined)).status, 401)
  })

  it('refresh refuses a foreign origin', async () => {
    const c = admin()
    await c.login('admin@test.local', 'admin-password')
    const res = await c.post('/auth/refresh', undefined, { headers: { origin: 'https://evil.example' } })
    assert.equal(res.status, 403)
  })

  it('a tampered or expired token is rejected', async () => {
    const c = admin()
    c.setToken('eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIn0.')
    assert.equal((await c.get('/auth/me')).status, 401)
  })

  it('oauth without credentials sends the browser back to the login page', async () => {
    const res = await client(t.base).raw('GET', '/auth/oauth/google')
    assert.equal(res.status, 302)
    assert.match(res.headers.get('location'), /\/login\?error=oauth_not_configured$/)
  })
})

describe('storage list', () => {
  it('shows the SD card with the root folder and no NVMe or HDD while the showcase flags are false', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')
    const list = (await a.get('/storages')).body
    const ids = list.map((s) => s.id)
    assert.ok(ids.includes('sd-1'))
    assert.ok(!ids.some((id) => id.startsWith('nvme') || id.startsWith('hdd')))
    const sd = list.find((s) => s.id === 'sd-1')
    assert.equal(sd.type, 'sd')
    assert.equal(sd.status, 'online')
    assert.equal(sd.mount, root)
    assert.ok(sd.capacityBytes > 0 && sd.usedBytes > 0)
    assert.equal(typeof sd.tempC, 'number')
    assert.equal((await fs.stat(root)).isDirectory(), true) // the root folder was created at startup
  })

  it('bay power control is not available without the custom PCB', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')
    assert.equal((await a.post('/storages/sd-1/power', { on: false })).status, 400)
    assert.equal((await a.post('/storages/nvme-1/power', { on: false })).status, 404)
  })
})

describe('files on the SD card', () => {
  it('creates folders and uploads files that appear on disk', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')

    const folder = await a.post('/files/folder', { storageId: 'sd-1', parentId: null, name: 'Photos' })
    assert.equal(folder.status, 201)
    assert.equal(folder.body.type, 'folder')
    assert.equal((await fs.stat(path.join(root, 'Photos'))).isDirectory(), true)
    assert.equal((await a.post('/files/folder', { storageId: 'sd-1', name: 'Photos' })).status, 409)
    assert.equal((await a.post('/files/folder', { storageId: 'sd-1', name: 'a/b' })).status, 400)
    assert.equal((await a.post('/files/folder', { storageId: 'sd-1', name: '..' })).status, 400)

    const up = await upload(a, [['holiday ünï.txt', 'hello from the frontend']], { storageId: 'sd-1', parentId: folder.body.id })
    assert.equal(up.status, 201, JSON.stringify(up.body))
    assert.equal(up.body.files[0].name, 'holiday ünï.txt')
    assert.equal(await fs.readFile(path.join(root, 'Photos', 'holiday ünï.txt'), 'utf8'), 'hello from the frontend')

    // same name again gets a free name instead of overwriting
    const again = await upload(a, [['holiday ünï.txt', 'second']], { storageId: 'sd-1', parentId: folder.body.id })
    assert.equal(again.body.files[0].name, 'holiday ünï (1).txt')
    assert.deepEqual(await fs.readdir(path.join(root, '.ydrive', 'tmp')), []) // no temp leftovers
  })

  it('shows what is really in the folder, including files added by hand', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')
    await fs.writeFile(path.join(root, 'dropped-in-by-hand.md'), '# hi')
    await fs.mkdir(path.join(root, '.ydrive'), { recursive: true })

    const rootList = (await a.get('/files?storageId=sd-1')).body
    assert.deepEqual(rootList.path, [])
    const names = rootList.items.map((i) => i.name)
    assert.ok(names.includes('dropped-in-by-hand.md'))
    assert.ok(!names.includes('.ydrive'), 'internal folder must stay hidden')
    assert.equal(rootList.items[0].type, 'folder') // folders first
    assert.equal(rootList.items.find((i) => i.name === 'dropped-in-by-hand.md').mime, 'text/markdown')

    const photos = rootList.items.find((i) => i.name === 'Photos')
    const inside = (await a.get(`/files?storageId=sd-1&parentId=${photos.id}`)).body
    assert.deepEqual(inside.path.map((p) => p.name), ['Photos'])
    assert.equal(inside.items.length, 2)
    assert.equal(inside.items[0].parentId, photos.id)
  })

  it('searches, downloads, renames and deletes', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')

    const found = (await a.get('/files?storageId=sd-1&q=HOLIDAY')).body.items
    assert.equal(found.length, 2)

    const dl = await a.raw('GET', `/files/${found[0].id}/download`)
    assert.equal(dl.status, 200)
    assert.match(dl.headers.get('content-disposition'), /attachment/)
    assert.equal(dl.headers.get('x-content-type-options'), 'nosniff')
    assert.ok((await dl.text()).length > 0)

    const ranged = await a.raw('GET', `/files/${found[0].id}/download`, { headers: { range: 'bytes=0-4' } })
    assert.equal(ranged.status, 206)

    const renamed = await a.patch(`/files/${found[0].id}`, { name: 'renamed.txt' })
    assert.equal(renamed.status, 200)
    assert.equal(renamed.body.name, 'renamed.txt')
    await fs.stat(path.join(root, 'Photos', 'renamed.txt'))
    assert.equal((await a.patch(`/files/${renamed.body.id}`, { name: 'bad/name' })).status, 400)

    const recent = (await a.get('/files/recent')).body
    assert.ok(recent.length > 0 && recent[0].storageLabel === 'SD card')

    assert.equal((await a.delete(`/files/${renamed.body.id}`)).status, 200)
    await assert.rejects(fs.stat(path.join(root, 'Photos', 'renamed.txt')))
    const photos = (await a.get('/files?storageId=sd-1')).body.items.find((i) => i.name === 'Photos')
    assert.equal((await a.delete(`/files/${photos.id}`)).status, 200) // folders go with their content
    await assert.rejects(fs.stat(path.join(root, 'Photos')))
    assert.equal((await a.delete(`/files/${photos.id}`)).status, 404)
  })

  it('folders cannot be downloaded and missing ids give 404', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')
    const f = await a.post('/files/folder', { storageId: 'sd-1', name: 'dl-test' })
    assert.equal((await a.get(`/files/${f.body.id}/download`)).status, 400)
    assert.equal((await a.get('/files/not-valid!!/download')).status, 404)
    assert.equal((await a.get('/files?storageId=sd-1&parentId=Zm9v')).status, 404)
  })

  it('cannot escape the storage root', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')
    const id = (rel) => Buffer.from(`sd-1:${rel}`).toString('base64url')

    assert.equal((await a.get(`/files?storageId=sd-1&parentId=${id('../')}`)).status, 400)
    assert.equal((await a.get(`/files/${id('../../etc/passwd')}/download`)).status, 400)
    assert.equal((await a.get(`/files/${id('.ydrive/tmp')}/download`)).status, 404)
    assert.equal((await a.delete(`/files/${id('')}`)).status, 400) // the root itself

    // a symlink that points outside is hidden and cannot be followed
    await fs.symlink('/etc', path.join(root, 'escape'))
    const names = (await a.get('/files?storageId=sd-1')).body.items.map((i) => i.name)
    assert.ok(!names.includes('escape'))
    assert.equal((await a.get(`/files?storageId=sd-1&parentId=${id('escape')}`)).status, 403)
    assert.equal((await a.get(`/files/${id('escape/passwd')}/download`)).status, 403)
    // an id for another storage cannot be used with this one
    assert.equal((await a.get(`/files?storageId=sd-1&parentId=${Buffer.from('ram-1:x').toString('base64url')}`)).status, 404)
  })

  it('upload errors leave no temp files behind', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')
    assert.equal((await upload(a, [['x.txt', 'x']], { storageId: 'sd-1', parentId: Buffer.from('sd-1:does-not-exist').toString('base64url') })).status, 404)
    assert.equal((await upload(a, [['x.txt', 'x']], { storageId: '' })).status, 400)
    assert.deepEqual(await fs.readdir(path.join(root, '.ydrive', 'tmp')), [])
  })
})

describe('system vitals', () => {
  it('reports live specs', async () => {
    const a = admin()
    await a.login('admin@test.local', 'admin-password')
    await new Promise((r) => setTimeout(r, 2300)) // let the sampler take a second sample
    const { status, body: v } = await a.get('/system/vitals')
    assert.equal(status, 200)
    assert.equal(typeof v.cpuPercent, 'number')
    assert.ok(v.ramTotalBytes > 0 && v.ramUsedBytes > 0 && v.ramUsedBytes <= v.ramTotalBytes)
    assert.equal(v.load.length, 3)
    assert.ok(v.uptimeSec > 0)
    assert.equal(v.power.source, 'mains')
    assert.ok(v.cpu.cores >= 1 && Array.isArray(v.cpu.perCore))
    assert.ok(Array.isArray(v.temperatures) && Array.isArray(v.network.interfaces))
    assert.ok(v.process.pid > 0)

    const info = (await a.get('/system/info')).body
    assert.ok(info.hostname && info.os && info.kernel && info.cpuCores >= 1)
    assert.equal((await client(t.base).get('/system/vitals')).status, 401)
  })
})
