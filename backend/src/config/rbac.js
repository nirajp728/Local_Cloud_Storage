/**
 * Role based access control.
 * Keep this table in sync with the frontend (src/utils/constants.js).
 * The backend is the source of truth: the UI only hides what a role cannot use.
 */
export const PERMISSIONS = Object.freeze({
  FILES_READ: 'files.read',
  FILES_WRITE: 'files.write',
  FILES_DELETE: 'files.delete',
  STORAGE_VIEW: 'storage.view',
  STORAGE_MANAGE: 'storage.manage',
  USERS_MANAGE: 'users.manage',
})

export const ROLES = Object.freeze({
  admin: Object.freeze(Object.values(PERMISSIONS)),
  editor: Object.freeze([PERMISSIONS.FILES_READ, PERMISSIONS.FILES_WRITE, PERMISSIONS.FILES_DELETE, PERMISSIONS.STORAGE_VIEW]),
  viewer: Object.freeze([PERMISSIONS.FILES_READ, PERMISSIONS.STORAGE_VIEW]),
})

export const ROLE_IDS = Object.keys(ROLES)
export const USER_STATUSES = ['active', 'pending', 'disabled']

export const permissionsOf = (role) => ROLES[role] ?? []
export const can = (role, permission) => permissionsOf(role).includes(permission)

/** Per-user storage scope: ['*'] means every drive, otherwise a list of storage ids. */
export const hasStorageAccess = (user, storageId) =>
  user.storageAccess?.includes('*') || user.storageAccess?.includes(storageId) || false
