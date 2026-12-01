import { permissionsOf } from '../config/rbac.js'

/** How a user is shown to clients. Never includes the password hash or token data. */
export const userView = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  status: u.status,
  permissions: permissionsOf(u.role),
  storageAccess: u.storageAccess ?? [],
  providers: Object.entries(u.oauth ?? {}).filter(([, id]) => id).map(([provider]) => provider),
  createdAt: u.createdAt,
  lastLogin: u.lastLoginAt ?? null,
})
