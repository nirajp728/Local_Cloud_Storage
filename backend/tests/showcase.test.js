import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { after, before, describe, it } from 'node:test'
import { client, startTestServer } from './helpers/setup.js'

/** SHOWCASE flags on, with explicit mount folders standing in for real drives. */
let t
let nvme1
let hdd1

before(async () => {
  const base = await fs.mkdtemp(path.join((await import('node:os')).tmpdir(), 'ydrive-drives-'))
  nvme1 = path.join(base, 'nvme1')
  hdd1 = path.join(base, 'hdd1')
  await fs.mkdir(nvme1)
  await fs.mkdir(hdd1)
  t = await startTestServer({
    SHOWCASE_NVME: 'true',
    SHOWCASE_HDD: 'true',
    NVME_PATHS: `${nvme1},${path.join(base, 'missing')}`,
    HDD_PATHS: hdd1,
    SD_RESERVE_MB: '100000000', // pretend the SD card has no room beyond what the OS needs
    ADMIN_EMAIL: 'admin@test.local',
    ADMIN_PASSWORD: 'admin-password',
  })
  await t.users.ensureAdmin()
})
after(() => t.close())

describe('NVMe and HDD showcase', () => {
  it('lists the configured drives, and marks a missing mount as offline', async () => {
    const a = client(t.base)
    await a.login('admin@test.local', 'admin-password')
    const list = (await a.get('/storages')).body
    assert.deepEqual(list.map((s) => s.id).sort(), ['hdd-1', 'nvme-1', 'nvme-2', 'ram-1', 'sd-1'])
    assert.equal(list.find((s) => s.id === 'nvme-1').status, 'online')
    const missing = list.find((s) => s.id === 'nvme-2')
    assert.equal(missing.status, 'offline')
    assert.match(missing.note, /does not exist/)
    assert.equal((await a.get('/files?storageId=nvme-2')).status, 409)
  })

  it('stores files on the drive itself, with the temp file on the same drive', async () => {
    const a = client(t.base)
    await a.login('admin@test.local', 'admin-password')
    const form = new FormData()
    form.append('storageId', 'nvme-1')
    form.append('files', new Blob(['on the nvme']), 'big.bin')
    assert.equal((await a.upload('/files/upload', form)).status, 201)
    assert.equal(await fs.readFile(path.join(nvme1, 'big.bin'), 'utf8'), 'on the nvme')
    assert.deepEqual(await fs.readdir(path.join(nvme1, '.ydrive', 'tmp')), [])
  })

  it('refuses an upload that would eat into the space reserved for the operating system', async () => {
    const a = client(t.base)
    await a.login('admin@test.local', 'admin-password')
    const form = new FormData()
    form.append('storageId', 'sd-1')
    form.append('files', new Blob(['x']), 'too-much.txt')
    const res = await a.upload('/files/upload', form)
    assert.equal(res.status, 413)
    assert.match(res.body.message, /Not enough free space/)
    assert.deepEqual(await fs.readdir(path.join(t.config.storage.sdRoot, '.ydrive', 'tmp')), [])
  })
})
