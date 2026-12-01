import crypto from 'node:crypto'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { config } from '../config/env.js'
import { User } from '../models/User.js'
import { conflict } from '../utils/ApiError.js'
import { log } from '../utils/logger.js'

/** Mongo documents are returned as plain objects with a string `id`. */
const plain = (doc) => (doc ? { ...doc, id: String(doc._id) } : null)
const validId = (id) => mongoose.isValidObjectId(id)

/* A short cache keeps the per-request user lookup off the (possibly remote) database. */
const CACHE_MS = 30_000
const cache = new Map()
export const invalidateUser = (id) => cache.delete(String(id))

/** The user behind an access token, or null when the account is missing or not active. */
export async function getActiveUser(id) {
  const hit = cache.get(id)
  if (hit && hit.exp > Date.now()) return hit.user
  if (!validId(id)) return null
  const user = plain(await User.findById(id).lean())
  if (!user || user.status !== 'active') {
    cache.delete(id)
    return null
  }
  cache.set(id, { user, exp: Date.now() + CACHE_MS })
  return user
}

export const findById = async (id) => (validId(id) ? plain(await User.findById(id).lean()) : null)

export const findByEmail = async (email, { withPassword = false } = {}) => {
  const query = User.findOne({ email: String(email).trim().toLowerCase() })
  if (withPassword) query.select('+passwordHash')
  return plain(await query.lean())
}

export const findByOAuth = async (provider, providerId) => plain(await User.findOne({ [`oauth.${provider}`]: providerId }).lean())

export async function create(data) {
  try {
    const doc = await User.create(data)
    return plain(doc.toObject())
  } catch (err) {
    if (err?.code === 11000) throw conflict('That email is already registered')
    throw err
  }
}

export const list = async () => (await User.find().sort({ createdAt: 1 }).lean()).map(plain)

export async function update(id, patch) {
  invalidateUser(id)
  if (!validId(id)) return null
  return plain(await User.findByIdAndUpdate(id, { $set: patch }, { returnDocument: 'after', runValidators: true }).lean())
}

export async function remove(id) {
  invalidateUser(id)
  if (!validId(id)) return false
  return Boolean(await User.findByIdAndDelete(id))
}

export const countActiveAdmins = () => User.countDocuments({ role: 'admin', status: 'active' })

export const touchLogin = (id) => User.updateOne({ _id: id }, { $set: { lastLoginAt: new Date() } })

export const setPasswordHash = async (id, passwordHash) => {
  invalidateUser(id)
  await User.updateOne({ _id: id }, { $set: { passwordHash } })
}

export const linkOAuth = async (id, provider, providerId) => {
  invalidateUser(id)
  await User.updateOne({ _id: id }, { $set: { [`oauth.${provider}`]: providerId } })
}

export const hashPassword = (password) => bcrypt.hash(password, config.auth.bcryptRounds)
export const verifyPassword = (password, hash) => bcrypt.compare(password, hash)

/** Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when no admin exists yet. */
export async function ensureAdmin() {
  if (await User.exists({ role: 'admin' })) return
  const { email, password, name } = config.admin
  if (!email || !password) {
    log.warn('No admin account exists yet. Set ADMIN_EMAIL and ADMIN_PASSWORD in .env, or run: npm run create-admin')
    return
  }
  if (password.length < 8) {
    log.warn('ADMIN_PASSWORD is shorter than 8 characters, so no admin was created.')
    return
  }
  const existing = await findByEmail(email)
  if (existing) {
    await update(existing.id, { role: 'admin', status: 'active', storageAccess: ['*'] })
    log.info(`Promoted ${email} to admin`)
    return
  }
  await create({ name, email, passwordHash: await hashPassword(password), role: 'admin', status: 'active', storageAccess: ['*'] })
  log.info(`Created the first admin account: ${email}`)
}

/** Used for accounts that sign in with OAuth only: a password nobody knows. */
export const randomSecret = () => crypto.randomBytes(32).toString('base64url')
