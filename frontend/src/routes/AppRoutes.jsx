import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import AppShell from '@/components/layout/AppShell'
import { FullPageLoader } from '@/components/ui/Feedback'
import { PERMISSIONS } from '@/utils/constants'
import { GuestRoute, ProtectedRoute, RequirePermission } from './guards'

// Code-split every page so the first load stays small (good for a Pi-class server).
const LoginPage = lazy(() => import('@/pages/LoginPage'))
const RegisterPage = lazy(() => import('@/pages/RegisterPage'))
const OAuthCallbackPage = lazy(() => import('@/pages/OAuthCallbackPage'))
const DashboardPage = lazy(() => import('@/pages/DashboardPage'))
const FilesPage = lazy(() => import('@/pages/FilesPage'))
const StoragePage = lazy(() => import('@/pages/StoragePage'))
const UsersPage = lazy(() => import('@/pages/UsersPage'))
const SettingsPage = lazy(() => import('@/pages/SettingsPage'))
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'))

export default function AppRoutes() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route path="/auth/callback" element={<OAuthCallbackPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route index element={<DashboardPage />} />

            <Route element={<RequirePermission permission={PERMISSIONS.FILES_READ} />}>
              <Route path="files" element={<FilesPage />} />
            </Route>

            <Route element={<RequirePermission permission={PERMISSIONS.STORAGE_VIEW} />}>
              <Route path="storage" element={<StoragePage />} />
            </Route>

            <Route element={<RequirePermission permission={PERMISSIONS.USERS_MANAGE} />}>
              <Route path="users" element={<UsersPage />} />
            </Route>

            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage standalone />} />
      </Routes>
    </Suspense>
  )
}
