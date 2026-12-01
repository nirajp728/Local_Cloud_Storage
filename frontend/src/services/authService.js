import { api } from './api'
import { API_URL, USE_MOCK } from '@/utils/constants'

export const authService = {
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  logout: () => api.post('/auth/logout').then((r) => r.data),
  changePassword: (payload) => api.post('/auth/password', payload).then((r) => r.data),

  /**
   * OAuth. With a real backend the browser is sent to the provider through the
   * backend, which finally redirects to /auth/callback?token=<accessToken>.
   * In mock mode it signs in as the demo admin straight away.
   */
  async oauth(provider) {
    if (USE_MOCK) return api.post(`/auth/oauth/${provider}`).then((r) => r.data)
    window.location.assign(`${API_URL}/auth/oauth/${provider}`)
    return null
  },
}
