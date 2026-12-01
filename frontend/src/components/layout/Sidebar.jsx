import { NavLink } from 'react-router-dom'
import { FolderOpen, HardDrive, LayoutGrid, LogOut, Settings, Users } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { PERMISSIONS, ROLES } from '@/utils/constants'
import { initials } from '@/utils/format'
import { cn } from '@/utils/cn'
import { TONE_BG } from '@/utils/tones'
import { BrandMark, BrandName } from '@/components/ui/Shapes'

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/files', label: 'Files', icon: FolderOpen, permission: PERMISSIONS.FILES_READ },
  { to: '/storage', label: 'Storage', icon: HardDrive, permission: PERMISSIONS.STORAGE_VIEW },
  { to: '/users', label: 'Users & roles', icon: Users, permission: PERMISSIONS.USERS_MANAGE },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const NO_PERMISSIONS = []

export default function Sidebar() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const closeDrawer = useUiStore((s) => s.setDrawerOpen)
  const permissions = user?.permissions ?? NO_PERMISSIONS
  const role = ROLES[user?.role]

  return (
    <div className="flex h-full flex-col bg-ink text-paper">
      <div className="flex items-center gap-3 border-b-2 border-paper/20 px-5 py-5">
        <BrandMark size="lg" />
        <BrandName className="text-paper" />
      </div>

      <nav aria-label="Main" className="flex-1 space-y-2 px-3 py-5">
        {NAV.filter((i) => !i.permission || permissions.includes(i.permission)).map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => closeDrawer(false)}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 border-2 px-3 py-3 text-sm font-bold uppercase tracking-widest transition-colors',
                isActive
                  ? 'border-bau-yellow bg-bau-yellow text-ink'
                  : 'border-transparent text-paper hover:border-paper/40 hover:bg-paper/10',
              )
            }
          >
            <Icon className="size-5 shrink-0" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="space-y-3 border-t-2 border-paper/20 p-4">
        <div className="flex items-center gap-3">
          <span className={cn('grid size-11 shrink-0 place-items-center border-2 border-paper text-base font-extrabold', TONE_BG[role?.tone ?? 'yellow'])}>
            {initials(user?.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{user?.name}</p>
            <p className="truncate text-xs uppercase tracking-widest text-paper/60">{role?.label}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex w-full cursor-pointer items-center justify-center gap-2 border-2 border-paper/40 px-3 py-2.5 text-xs font-bold uppercase tracking-widest text-paper hover:bg-bau-red hover:border-bau-red"
        >
          <LogOut className="size-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  )
}
