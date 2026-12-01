import { useAuthStore } from '@/store/authStore'

/** True when the signed-in user holds the given permission. */
export function useCan(permission) {
  return useAuthStore((s) => s.user?.permissions?.includes(permission) ?? false)
}
