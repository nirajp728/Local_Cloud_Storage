export const APP_NAME = 'YDRIVE'

// Mock API is on unless explicitly disabled with VITE_USE_MOCK=false
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'
export const API_URL = import.meta.env.VITE_API_URL || '/api/v1'

/* ------------------------------ RBAC ------------------------------ */
export const PERMISSIONS = {
  FILES_READ: 'files.read',
  FILES_WRITE: 'files.write',
  FILES_DELETE: 'files.delete',
  STORAGE_VIEW: 'storage.view',
  STORAGE_MANAGE: 'storage.manage',
  USERS_MANAGE: 'users.manage',
}

export const PERMISSION_LABELS = {
  [PERMISSIONS.FILES_READ]: 'View and download files',
  [PERMISSIONS.FILES_WRITE]: 'Upload, create folders, rename',
  [PERMISSIONS.FILES_DELETE]: 'Delete files and folders',
  [PERMISSIONS.STORAGE_VIEW]: 'View storage devices',
  [PERMISSIONS.STORAGE_MANAGE]: 'Power drive bays on and off',
  [PERMISSIONS.USERS_MANAGE]: 'Manage users and roles',
}

// The backend is the source of truth (it sends `permissions` with the user).
// This table is used by the mock API and by the role matrix on the Users page.
export const ROLES = {
  admin: {
    label: 'Admin',
    tone: 'red',
    description: 'Full control of files, devices and users.',
    permissions: Object.values(PERMISSIONS),
  },
  editor: {
    label: 'Editor',
    tone: 'blue',
    description: 'Works with files on the storage assigned to them.',
    permissions: [
      PERMISSIONS.FILES_READ,
      PERMISSIONS.FILES_WRITE,
      PERMISSIONS.FILES_DELETE,
      PERMISSIONS.STORAGE_VIEW,
    ],
  },
  viewer: {
    label: 'Viewer',
    tone: 'yellow',
    description: 'Read-only access to the storage assigned to them.',
    permissions: [PERMISSIONS.FILES_READ, PERMISSIONS.STORAGE_VIEW],
  },
}

export const USER_STATUSES = {
  active: { label: 'Active', tone: 'blue' },
  pending: { label: 'Pending', tone: 'yellow' },
  disabled: { label: 'Disabled', tone: 'ink' },
}

/* ----------------------------- Storage ----------------------------- */
export const STORAGE_TYPES = {
  nvme: { label: 'NVMe SSD', tone: 'blue' },
  hdd: { label: 'Hard drive', tone: 'red' },
  sd: { label: 'SD card', tone: 'yellow' },
  ram: { label: 'RAM disk', tone: 'ink' },
}

export const STORAGE_STATUSES = {
  online: { label: 'Online', tone: 'blue' },
  standby: { label: 'Standby', tone: 'yellow' },
  offline: { label: 'Powered off', tone: 'ink' },
}

export const OAUTH_PROVIDERS = [
  { id: 'google', label: 'Google' },
  { id: 'github', label: 'GitHub' },
]
