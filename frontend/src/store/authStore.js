import { create } from 'zustand'
import { authService } from '@/services/authService'
import { tokenStorage } from '@/services/tokenStorage'

// status: 'idle' (not checked yet) | 'authenticated' | 'anonymous'
export const useAuthStore = create((set) => ({
  user: null,
  status: 'idle',

  /** Called once on app start: restore the session if a token exists. */
  async bootstrap() {
    if (!tokenStorage.get()) {
      set({ user: null, status: 'anonymous' })
      return
    }
    try {
      const user = await authService.me()
      set({ user, status: 'authenticated' })
    } catch {
      tokenStorage.clear()
      set({ user: null, status: 'anonymous' })
    }
  },

  async login(credentials) {
    const { accessToken, user } = await authService.login(credentials)
    tokenStorage.set(accessToken)
    set({ user, status: 'authenticated' })
  },

  async oauth(provider) {
    const result = await authService.oauth(provider)
    if (result) {
      tokenStorage.set(result.accessToken)
      set({ user: result.user, status: 'authenticated' })
    }
  },

  /** Used by /auth/callback after the backend redirects back with a token. */
  async loginWithToken(token) {
    tokenStorage.set(token)
    const user = await authService.me()
    set({ user, status: 'authenticated' })
  },

  async logout() {
    try {
      await authService.logout()
    } catch {
      /* already signed out server-side */
    }
    tokenStorage.clear()
    set({ user: null, status: 'anonymous' })
  },

  /** Token could not be refreshed: drop the session without a server call. */
  expire() {
    tokenStorage.clear()
    set({ user: null, status: 'anonymous' })
  },
}))
