const KEY = 'ydrive.access'

// Access token lives in localStorage so a refresh keeps you signed in.
// When the real backend is ready, prefer an httpOnly refresh cookie for the
// long-lived token and keep only this short-lived access token here.
export const tokenStorage = {
  get() {
    try {
      return localStorage.getItem(KEY)
    } catch {
      return null
    }
  },
  set(token) {
    try {
      localStorage.setItem(KEY, token)
    } catch {
      /* storage unavailable */
    }
  },
  clear() {
    try {
      localStorage.removeItem(KEY)
    } catch {
      /* storage unavailable */
    }
  },
}
