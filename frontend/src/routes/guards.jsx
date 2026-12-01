import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { FullPageLoader } from '@/components/ui/Feedback'
import ForbiddenPage from '@/pages/ForbiddenPage'

/** Signed-in users only. */
export function ProtectedRoute() {
  const status = useAuthStore((s) => s.status)
  const location = useLocation()

  if (status === 'idle') return <FullPageLoader />
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

/** Sign-in / register: bounce away when already signed in. */
export function GuestRoute() {
  const status = useAuthStore((s) => s.status)
  if (status === 'idle') return <FullPageLoader />
  if (status === 'authenticated') return <Navigate to="/" replace />
  return <Outlet />
}

/** RBAC gate: render the page only when the user holds the permission. */
export function RequirePermission({ permission }) {
  const allowed = useAuthStore((s) => s.user?.permissions?.includes(permission) ?? false)
  return allowed ? <Outlet /> : <ForbiddenPage />
}
