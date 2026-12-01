import { api } from './api'

export const storageService = {
  list: () => api.get('/storages').then((r) => r.data),
  power: (id, on) => api.post(`/storages/${id}/power`, { on }).then((r) => r.data),
}

export const systemService = {
  vitals: () => api.get('/system/vitals').then((r) => r.data),
  info: () => api.get('/system/info').then((r) => r.data),
}
