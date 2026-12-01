import bcrypt from 'bcryptjs'
import { config } from '../config/env.js'
import { ApiError, badRequest, forbidden, unauthorized } from '../utils/ApiError.js'
import * as tokens from '../services/token.service.js'
import * as users from '../services/user.service.js'
import { userView } from '../views/user.view.js'

// Compared against when the email is unknown, so response time does not reveal which emails exist
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', config.auth.bcryptRounds)

/** Access token in the body, refresh token in an httpOnly cookie. */
async function startSession(req, res, user) {
  tokens.setRefreshCookie(res, await tokens.issueRefreshToken(user, { req }))
  return tokens.signAccessToken(user)
}

export function assertCanSignIn(user) {
  if (user.status === 'pending') throw forbidden('Your account is waiting for admin approval')
  if (user.status !== 'active') throw forbidden('This account is disabled')
}

export async function register(req, res) {
  const { name, email, password } = req.valid.body
  await users.create({ name, email, passwordHash: await users.hashPassword(password), role: 'viewer', status: 'pending', storageAccess: [] })
  res.status(201).json({ message: 'Account created. An admin needs to approve it before you can sign in.' })
}

export async function login(req, res) {
  const { email, password } = req.valid.body
  const user = await users.findByEmail(email, { withPassword: true })
  const ok = await users.verifyPassword(password, user?.passwordHash ?? DUMMY_HASH)
  if (!user || !user.passwordHash || !ok) throw unauthorized('Wrong email or password')
  assertCanSignIn(user)

  await users.touchLogin(user.id)
  const accessToken = await startSession(req, res, user)
  res.json({ accessToken, user: userView({ ...user, lastLoginAt: new Date() }) })
}

export async function refresh(req, res) {
  const raw = tokens.readRefreshCookie(req)
  if (!raw) throw unauthorized('Session expired')
  try {
    const { user, raw: next } = await tokens.rotateRefreshToken(raw, req)
    tokens.setRefreshCookie(res, next)
    res.json({ accessToken: tokens.signAccessToken(user) })
  } catch (err) {
    if (err instanceof ApiError) tokens.clearRefreshCookie(res)
    throw err
  }
}

export async function logout(req, res) {
  const raw = tokens.readRefreshCookie(req)
  if (raw) await tokens.revokeRefreshToken(raw)
  tokens.clearRefreshCookie(res)
  res.json({ ok: true })
}

export const me = (req, res) => res.json(userView(req.user))

export async function changePassword(req, res) {
  const { current, next } = req.valid.body
  const user = await users.findByEmail(req.user.email, { withPassword: true })
  if (!user.passwordHash) throw badRequest('This account signs in with Google or GitHub and has no password to change')
  if (!(await users.verifyPassword(current, user.passwordHash))) throw badRequest('Current password is wrong')

  await users.setPasswordHash(user.id, await users.hashPassword(next))
  // every other device has to sign in again; this one keeps going with a fresh session
  await tokens.revokeAllForUser(user.id)
  tokens.setRefreshCookie(res, await tokens.issueRefreshToken(user, { req }))
  res.json({ ok: true })
}
