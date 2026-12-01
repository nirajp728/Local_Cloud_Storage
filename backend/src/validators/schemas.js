import { z } from 'zod'
import { ROLE_IDS, USER_STATUSES } from '../config/rbac.js'

const email = z.string().trim().toLowerCase().pipe(z.email('must be a valid email address'))
const name = z.string().trim().min(1, 'is required').max(80, 'is too long')
// bcrypt only uses the first 72 bytes of a password
const newPassword = z.string().min(8, 'must be at least 8 characters').max(72, 'must be at most 72 characters')

export const storageId = z.string().regex(/^(sd|ram|nvme|hdd)-\d{1,2}$/, 'is not a valid storage id')
const access = z.union([z.literal('*'), storageId])
const storageAccess = z.array(access).max(20)
const fileId = z.string().min(1).max(4096)

export const auth = {
  login: { body: z.object({ email, password: z.string().min(1, 'is required').max(200) }) },
  register: { body: z.object({ name, email, password: newPassword }) },
  password: { body: z.object({ current: z.string().max(200).default(''), next: newPassword }) },
  oauth: { params: z.object({ provider: z.enum(['google', 'github']) }) },
}

export const users = {
  idParam: { params: z.object({ id: z.string().min(1).max(40) }) },
  create: { body: z.object({ name, email, password: newPassword, role: z.enum(ROLE_IDS), storageAccess: storageAccess.default([]) }) },
  update: {
    params: z.object({ id: z.string().min(1).max(40) }),
    body: z
      .object({ name: name.optional(), role: z.enum(ROLE_IDS).optional(), status: z.enum(USER_STATUSES).optional(), storageAccess: storageAccess.optional() })
      .refine((b) => Object.keys(b).length > 0, 'Nothing to change'),
  },
}

export const storages = {
  power: { params: z.object({ id: storageId }), body: z.object({ on: z.boolean() }) },
}

export const files = {
  list: { query: z.object({ storageId, parentId: fileId.optional(), q: z.string().trim().max(200).optional() }) },
  folder: { body: z.object({ storageId, parentId: fileId.nullish(), name: z.string().max(300) }) },
  rename: { params: z.object({ id: fileId }), body: z.object({ name: z.string().max(300) }) },
  byId: { params: z.object({ id: fileId }) },
}
