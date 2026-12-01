import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'
import { API_PREFIX, config } from '../config/env.js'
import { RefreshToken } from '../models/RefreshToken.js'
import { unauthorized } from '../utils/ApiError.js'
import { findById } from './user.service.js'

const ISSUER = 'ydrive'
const ACCESS_AUDIENCE = 'ydrive:access'
const STATE_AUDIENCE = 'ydrive:oauth-state'
const REFRESH_COOKIE = 'ydrive_rt'
const OAUTH_COOKIE = 'ydrive_oauth'
const REUSE_GRACE_MS = 10_000 // two tabs refreshing at once must not look like theft

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex')

/* ------------------------------- access JWT ------------------------------- */
export const signAccessToken = (user) =>
  jwt.sign({ role: user.role }, config.auth.jwtSecret, {
    algorithm: 'HS256',
    subject: user.id,
    issuer: ISSUER,
    audience: ACCESS_AUDIENCE,
    expiresIn: config.auth.accessTtl,
  })

export function verifyAccessToken(token) {
  try {
    return jwt.verify(token, config.auth.jwtSecret, { algorithms: ['HS256'], issuer: ISSUER, audience: ACCESS_AUDIENCE })
  } catch (err) {
    throw unauthorized(err.name === 'TokenExpiredError' ? 'Token expired' : 'Sign in to continue')
  }
}

/* ------------------------------ refresh tokens ------------------------------ */
const refreshExpiry = () => new Date(Date.now() + config.auth.refreshTtlDays * 86_400_000)

export async function issueRefreshToken(user, { family = crypto.randomUUID(), req } = {}) {
  const raw = crypto.randomBytes(48).toString('base64url')
  await RefreshToken.create({
    user: user.id,
    tokenHash: sha256(raw),
    family,
    expiresAt: refreshExpiry(),
    userAgent: req?.get?.('user-agent')?.slice(0, 300),
    ip: req?.ip,
  })
  return raw
}

/** Swaps a refresh token for a new one. Reusing an old token revokes the whole login. */
export async function rotateRefreshToken(raw, req) {
  const record = await RefreshToken.findOne({ tokenHash: sha256(raw) })
  if (!record || record.expiresAt < new Date()) throw unauthorized('Session expired')

  if (record.revokedAt) {
    if (Date.now() - record.revokedAt.getTime() > REUSE_GRACE_MS) {
      await RefreshToken.updateMany({ family: record.family, revokedAt: null }, { $set: { revokedAt: new Date() } })
    }
    throw unauthorized('Session expired')
  }

  const user = await findById(String(record.user))
  if (!user || user.status !== 'active') throw unauthorized('Account unavailable')

  record.revokedAt = new Date()
  await record.save()
  return { user, raw: await issueRefreshToken(user, { family: record.family, req }) }
}

export const revokeRefreshToken = (raw) =>
  RefreshToken.updateOne({ tokenHash: sha256(raw), revokedAt: null }, { $set: { revokedAt: new Date() } })

export const revokeAllForUser = (userId) =>
  RefreshToken.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: new Date() } })

/* --------------------------------- cookies --------------------------------- */
const cookieBase = () => ({ httpOnly: true, sameSite: 'lax', secure: config.auth.cookieSecure })

export const setRefreshCookie = (res, raw) =>
  res.cookie(REFRESH_COOKIE, raw, { ...cookieBase(), path: `${API_PREFIX}/auth`, maxAge: config.auth.refreshTtlDays * 86_400_000 })

export const clearRefreshCookie = (res) => res.clearCookie(REFRESH_COOKIE, { ...cookieBase(), path: `${API_PREFIX}/auth` })

export const readRefreshCookie = (req) => req.cookies?.[REFRESH_COOKIE]

/* ----------------------------- OAuth state cookie ----------------------------- */
export function startOAuthState(res, provider) {
  const nonce = crypto.randomBytes(16).toString('hex')
  const signed = jwt.sign({ provider, nonce }, config.auth.jwtSecret, { algorithm: 'HS256', audience: STATE_AUDIENCE, expiresIn: '10m' })
  res.cookie(OAUTH_COOKIE, signed, { ...cookieBase(), path: `${API_PREFIX}/auth/oauth`, maxAge: 10 * 60_000 })
  return nonce
}

export function consumeOAuthState(req, res, provider, state) {
  res.clearCookie(OAUTH_COOKIE, { ...cookieBase(), path: `${API_PREFIX}/auth/oauth` })
  try {
    const payload = jwt.verify(req.cookies?.[OAUTH_COOKIE] ?? '', config.auth.jwtSecret, { algorithms: ['HS256'], audience: STATE_AUDIENCE })
    return payload.provider === provider && typeof state === 'string' && payload.nonce === state
  } catch {
    return false
  }
}
