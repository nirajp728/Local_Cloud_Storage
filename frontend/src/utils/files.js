import { File, FileCode, FileText, Film, Folder, Image, Music, Archive } from 'lucide-react'

const EXT = {
  image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'heic'],
  video: ['mp4', 'mkv', 'mov', 'avi', 'webm'],
  audio: ['mp3', 'wav', 'flac', 'm4a', 'ogg'],
  archive: ['zip', 'tar', 'gz', 'rar', '7z', 'img'],
  code: ['js', 'jsx', 'ts', 'py', 'json', 'yml', 'yaml', 'sh', 'html', 'css', 'dockerfile'],
  doc: ['pdf', 'md', 'txt', 'doc', 'docx', 'csv', 'xlsx', 'lock'],
}

export function fileKind(item) {
  if (item.type === 'folder') return 'folder'
  const ext = item.name.includes('.') ? item.name.split('.').pop().toLowerCase() : item.name.toLowerCase()
  return Object.keys(EXT).find((k) => EXT[k].includes(ext)) ?? 'other'
}

export const KIND_STYLE = {
  folder: { icon: Folder, tone: 'bg-bau-yellow text-ink' },
  image: { icon: Image, tone: 'bg-bau-red text-white' },
  video: { icon: Film, tone: 'bg-bau-blue text-white' },
  audio: { icon: Music, tone: 'bg-ink text-paper' },
  archive: { icon: Archive, tone: 'bg-paper-deep text-ink' },
  code: { icon: FileCode, tone: 'bg-bau-blue text-white' },
  doc: { icon: FileText, tone: 'bg-white text-ink' },
  other: { icon: File, tone: 'bg-white text-ink' },
}

export const uid = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
