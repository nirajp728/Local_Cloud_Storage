import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { uid } from '@/utils/files'

export const useUiStore = create(
  persist(
    (set, get) => ({
      // files page layout, remembered between visits
      viewMode: 'list',
      setViewMode: (viewMode) => set({ viewMode }),

      // mobile navigation drawer
      drawerOpen: false,
      setDrawerOpen: (drawerOpen) => set({ drawerOpen }),

      // toasts: { id, tone, title, message }
      toasts: [],
      pushToast(toast) {
        const id = uid()
        set((s) => ({ toasts: [...s.toasts, { tone: 'blue', ...toast, id }] }))
        setTimeout(() => get().dismissToast(id), toast.duration ?? 4500)
      },
      dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'ydrive.ui',
      partialize: (s) => ({ viewMode: s.viewMode }),
    },
  ),
)
