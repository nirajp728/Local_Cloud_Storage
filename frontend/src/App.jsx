import { useEffect } from 'react'
import { BrowserRouter } from 'react-router-dom'
import AppRoutes from '@/routes/AppRoutes'
import ToastHost from '@/components/ui/ToastHost'
import { setUnauthorizedHandler } from '@/services/api'
import { useAuthStore } from '@/store/authStore'

export default function App() {
  const bootstrap = useAuthStore((s) => s.bootstrap)

  useEffect(() => {
    // When a request is rejected and a token refresh fails, drop the session.
    setUnauthorizedHandler(() => useAuthStore.getState().expire())
    bootstrap()
  }, [bootstrap])

  return (
    <BrowserRouter>
      <AppRoutes />
      <ToastHost />
    </BrowserRouter>
  )
}
