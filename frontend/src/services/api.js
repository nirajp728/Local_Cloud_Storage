import axios from 'axios'
import { API_URL, USE_MOCK } from '@/utils/constants'
import { tokenStorage } from './tokenStorage'
import { mockAdapter } from './mock/mockAdapter'

/**
 * One axios instance for the whole app.
 * - Attaches the JWT access token.
 * - On 401, tries POST /auth/refresh once, then replays the request.
 * - In mock mode the network is replaced by an in-browser adapter, so every
 *   service below is identical for the mock and for the real backend.
 */
export const api = axios.create({
  baseURL: API_URL,
  timeout: 30_000,
  withCredentials: !USE_MOCK, // lets the backend set an httpOnly refresh cookie
  ...(USE_MOCK ? { adapter: mockAdapter } : {}),
})

let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn
}

api.interceptors.request.use((config) => {
  const token = tokenStorage.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let refreshing = null

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const { response, config } = error
    const isAuthCall = config?.url?.startsWith('/auth/')

    if (response?.status === 401 && config && !config._retried && !isAuthCall) {
      config._retried = true
      try {
        refreshing ??= api.post('/auth/refresh').finally(() => {
          refreshing = null
        })
        const { data } = await refreshing
        tokenStorage.set(data.accessToken)
        config.headers.Authorization = `Bearer ${data.accessToken}`
        return api(config)
      } catch {
        tokenStorage.clear()
        onUnauthorized()
      }
    }
    return Promise.reject(error)
  },
)

export const errorMessage = (error) =>
  error?.response?.data?.message || error?.message || 'Something went wrong'
