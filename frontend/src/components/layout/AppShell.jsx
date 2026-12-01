import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import Sidebar from './Sidebar'
import { useUiStore } from '@/store/uiStore'
import { BrandMark, BrandName } from '@/components/ui/Shapes'

export default function AppShell() {
  const drawerOpen = useUiStore((s) => s.drawerOpen)
  const setDrawerOpen = useUiStore((s) => s.setDrawerOpen)
  const { pathname } = useLocation()

  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname, setDrawerOpen])

  return (
    <div className="min-h-screen lg:pl-64">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r-2 border-ink lg:block">
        <Sidebar />
      </aside>

      {/* mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b-2 border-ink bg-ink px-4 py-3 text-paper lg:hidden">
        <div className="flex items-center gap-3">
          <BrandMark />
          <BrandName className="text-lg" />
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open navigation"
          className="grid size-10 cursor-pointer place-items-center border-2 border-paper/60"
        >
          <Menu className="size-5" aria-hidden="true" />
        </button>
      </div>

      {/* mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-ink/60" onClick={() => setDrawerOpen(false)} />
          <aside className="animate-pop absolute inset-y-0 left-0 w-72 max-w-[85%] border-r-2 border-ink">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 z-10 grid size-9 cursor-pointer place-items-center border-2 border-paper/60 text-paper"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
            <Sidebar />
          </aside>
        </div>
      )}

      <main className="bg-dots mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-8 lg:py-10">
        <Outlet />
      </main>
    </div>
  )
}
