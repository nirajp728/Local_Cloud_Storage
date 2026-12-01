import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { mock } from 'node:test'
import mongoose from 'mongoose'
import { makeRefreshTokenModel, makeUserModel } from './fakeModels.js'

const src = (file) => new URL(`../../src/${file}`, import.meta.url).href

/**
 * Starts the real app on a random port with a temp storage folder.
 * MongoDB is replaced by in-memory fakes (run node with --experimental-test-module-mocks, as "npm test" does).
 */
export async function startTestServer(env = {}) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ydrive-test-'))
  Object.assign(process.env, {
    NODE_ENV: 'test',
    MONGODB_URI: 'mongodb://fake/test',
    JWT_SECRET: 'test-secret-test-secret-test-secret-123456',
    BCRYPT_ROUNDS: '4',
    AUTH_RATE_LIMIT_MAX: '0',
    STORAGE_BASE: path.join(dir, 'storage'),
    RAM_ROOT: path.join(dir, 'ram'),
    ...env,
  })

  const User = makeUserModel()
  const RefreshToken = makeRefreshTokenModel()
  mock.module(src('models/User.js'), { namedExports: { User } })
  mock.module(src('models/RefreshToken.js'), { namedExports: { RefreshToken } })
  Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true })

  const { createApp } = await import(src('app.js'))
  const { config } = await import(src('config/env.js'))
  const users = await import(src('services/user.service.js'))
  const registry = await import(src('services/storage/registry.js'))
  const system = await import(src('services/system.service.js'))

  system.startSampler()
  await registry.prepareVolumes()
  const server = createApp().listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  const base = `http://127.0.0.1:${server.address().port}/api/v1`

  return {
    base, config, users, dir, userRows: User.rows, tokenRows: RefreshToken.rows,
    async close() {
      system.stopSampler()
      server.closeAllConnections()
      await new Promise((r) => server.close(r))
      await fs.rm(dir, { recursive: true, force: true })
    },
  }
}

/** A tiny HTTP client that keeps cookies, like a browser tab would. */
export function client(base) {
  let cookie = ''
  let token = null
  const call = async (method, url, { json, form, headers = {}, raw = false } = {}) => {
    const res = await fetch(base + url, {
      method,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(cookie ? { cookie } : {}), ...(json ? { 'content-type': 'application/json' } : {}), ...headers },
      body: json ? JSON.stringify(json) : form,
      redirect: 'manual',
    })
    const set = res.headers.getSetCookie?.() ?? []
    for (const c of set) {
      const [pair] = c.split(';')
      const [name, value] = pair.split('=')
      cookie = cookie.split('; ').filter((x) => x && !x.startsWith(`${name}=`)).concat(value ? [pair] : []).join('; ')
    }
    if (raw) return res
    const text = await res.text()
    let body
    try { body = JSON.parse(text) } catch { body = text }
    return { status: res.status, body, headers: res.headers }
  }
  return {
    get: (u, o) => call('GET', u, o),
    post: (u, json, o) => call('POST', u, { json, ...o }),
    patch: (u, json, o) => call('PATCH', u, { json, ...o }),
    delete: (u, o) => call('DELETE', u, o),
    upload: (u, form) => call('POST', u, { form }),
    raw: (method, u, o) => call(method, u, { ...o, raw: true }),
    setToken: (t) => { token = t },
    get cookie() { return cookie },
    set cookie(v) { cookie = v },
    async login(email, password) {
      const res = await call('POST', '/auth/login', { json: { email, password } })
      if (res.status === 200) token = res.body.accessToken
      return res
    },
  }
}
