import { badRequest, notFound } from '../utils/ApiError.js'
import * as tokens from '../services/token.service.js'
import * as users from '../services/user.service.js'
import { userView } from '../views/user.view.js'

const normalizeAccess = (list) => (list.includes('*') ? ['*'] : [...new Set(list)])

/** Never leave the device without an active admin. */
async function assertAdminRemains(target, { role = target.role, status = target.status, removed = false } = {}) {
  const wasAdmin = target.role === 'admin' && target.status === 'active'
  const stillAdmin = !removed && role === 'admin' && status === 'active'
  if (wasAdmin && !stillAdmin && (await users.countActiveAdmins()) <= 1) throw badRequest('At least one active admin must remain')
}

export async function list(_req, res) {
  res.json((await users.list()).map(userView))
}

export async function create(req, res) {
  const { name, email, password, role, storageAccess } = req.valid.body
  const user = await users.create({
    name, email, role, status: 'active',
    passwordHash: await users.hashPassword(password),
    storageAccess: normalizeAccess(storageAccess),
  })
  res.status(201).json(userView(user))
}

export async function update(req, res) {
  const target = await users.findById(req.valid.params.id)
  if (!target) throw notFound('User not found')
  const { name, role, status, storageAccess } = req.valid.body

  if (target.id === req.user.id && ((role && role !== target.role) || (status && status !== 'active'))) {
    throw badRequest('You cannot demote or disable your own account')
  }
  await assertAdminRemains(target, { role: role ?? target.role, status: status ?? target.status })

  const patch = {}
  if (name !== undefined) patch.name = name
  if (role !== undefined) patch.role = role
  if (status !== undefined) patch.status = status
  if (storageAccess !== undefined) patch.storageAccess = normalizeAccess(storageAccess)

  const updated = await users.update(target.id, patch)
  if (status && status !== 'active') await tokens.revokeAllForUser(target.id)
  res.json(userView(updated))
}

export async function remove(req, res) {
  const target = await users.findById(req.valid.params.id)
  if (!target) throw notFound('User not found')
  if (target.id === req.user.id) throw badRequest('You cannot delete your own account')
  await assertAdminRemains(target, { removed: true })

  await users.remove(target.id)
  await tokens.revokeAllForUser(target.id)
  res.json({ ok: true })
}
