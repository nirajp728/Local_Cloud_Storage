import { api } from './api'

export const fileService = {
  list: ({ storageId, parentId, q }) =>
    api.get('/files', { params: { storageId, parentId: parentId ?? undefined, q } }).then((r) => r.data),

  recent: () => api.get('/files/recent').then((r) => r.data),

  createFolder: (payload) => api.post('/files/folder', payload).then((r) => r.data),

  rename: (id, name) => api.patch(`/files/${id}`, { name }).then((r) => r.data),

  remove: (id) => api.delete(`/files/${id}`).then((r) => r.data),

  upload(file, { storageId, parentId, onProgress }) {
    const form = new FormData()
    form.append('storageId', storageId)
    if (parentId) form.append('parentId', parentId)
    form.append('files', file)
    return api
      .post('/files/upload', form, {
        onUploadProgress: (e) => onProgress?.(e.total ? e.loaded / e.total : 0),
        timeout: 0, // big files on a home network can take a while
      })
      .then((r) => r.data)
  },

  async download(item) {
    const res = await api.get(`/files/${item.id}/download`, { responseType: 'blob', timeout: 0 })
    const url = URL.createObjectURL(res.data)
    const a = Object.assign(document.createElement('a'), { href: url, download: item.name })
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  },
}
