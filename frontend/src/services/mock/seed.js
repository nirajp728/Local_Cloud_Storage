// Demo data for the in-browser mock backend.
const KB = 1e3
const MB = 1e6
const GB = 1e9
const TB = 1e12

const daysAgo = (d) => new Date(Date.now() - d * 86400e3 - Math.random() * 3600e3).toISOString()

const MIME = {
  jpg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf', md: 'text/markdown',
  mp4: 'video/mp4', mkv: 'video/x-matroska', mp3: 'audio/mpeg', flac: 'audio/flac',
  zip: 'application/zip', json: 'application/json', yml: 'text/yaml', yaml: 'text/yaml',
  txt: 'text/plain', csv: 'text/csv', lock: 'text/plain', img: 'application/octet-stream',
  js: 'text/javascript',
}
const mimeFor = (name) => MIME[name.split('.').pop().toLowerCase()] ?? 'application/octet-stream'

export function seedDb() {
  let seq = 0
  const nextId = () => `f_${++seq}`

  const build = (storageId, nodes, parentId = null, out = []) => {
    for (const n of nodes) {
      const id = nextId()
      const isDir = Boolean(n.children)
      out.push({
        id,
        storageId,
        parentId,
        name: n.name,
        type: isDir ? 'folder' : 'file',
        size: isDir ? 0 : n.size,
        mime: isDir ? null : mimeFor(n.name),
        modifiedAt: daysAgo(n.d ?? 2),
        owner: n.owner ?? 'Admin',
      })
      if (isDir) build(storageId, n.children, id, out)
    }
    return out
  }

  const files = [
    ...build('nvme-1', [
      { name: 'Projects', children: [
        { name: 'ydrive-frontend', children: [
          { name: 'package.json', size: 1.4 * KB, d: 0.2 },
          { name: 'README.md', size: 3.2 * KB, d: 0.4 },
        ] },
        { name: 'beagley-docker', children: [
          { name: 'docker-compose.yml', size: 2.1 * KB, d: 3 },
          { name: 'Dockerfile', size: 900, d: 3 },
        ] },
        { name: 'thesis-draft.pdf', size: 4.8 * MB, d: 2 },
      ] },
      { name: 'Photos', children: [
        { name: 'IMG_2041.jpg', size: 3.9 * MB, d: 5 },
        { name: 'IMG_2042.jpg', size: 4.2 * MB, d: 5 },
        { name: 'monsoon-balcony.png', size: 6.1 * MB, d: 9 },
        { name: 'desk-setup.jpg', size: 2.7 * MB, d: 12 },
      ] },
      { name: 'Documents', children: [
        { name: 'Resume.pdf', size: 210 * KB, d: 6 },
        { name: 'Invoices-2026.zip', size: 38 * MB, d: 20 },
        { name: 'budget.csv', size: 18 * KB, d: 4 },
      ] },
      { name: 'notes.md', size: 5.4 * KB, d: 0.1 },
    ]),
    ...build('nvme-2', [
      { name: 'Datasets', children: [
        { name: 'gestures-train.csv', size: 612 * MB, d: 8 },
        { name: 'gestures-test.csv', size: 144 * MB, d: 8 },
      ] },
      { name: 'Models', children: [
        { name: 'cnn-1d.json', size: 22 * MB, d: 7 },
        { name: 'ensemble.zip', size: 310 * MB, d: 7 },
      ] },
      { name: 'Lecture-recordings', children: [
        { name: 'image-processing-m2.mp4', size: 1.2 * GB, d: 15 },
        { name: 'image-processing-m3.mp4', size: 980 * MB, d: 11 },
      ] },
    ]),
    ...build('nvme-3', [
      { name: 'Backups', children: [
        { name: 'laptop-2026-11.zip', size: 48 * GB, d: 14 },
        { name: 'phone-2026-10.zip', size: 22 * GB, d: 40 },
      ] },
    ]),
    ...build('hdd-1', [
      { name: 'Archive', children: [
        { name: 'holiday-2025.mp4', size: 3.4 * GB, d: 180 },
        { name: 'family-videos.zip', size: 18 * GB, d: 220 },
      ] },
      { name: 'Software', children: [
        { name: 'debian-12-arm64.img', size: 1.9 * GB, d: 60 },
      ] },
    ]),
    ...build('hdd-2', [
      { name: 'Music', children: [
        { name: 'focus-playlist-01.mp3', size: 9.1 * MB, d: 30 },
        { name: 'focus-playlist-02.mp3', size: 8.4 * MB, d: 30 },
        { name: 'rain-sounds.flac', size: 54 * MB, d: 45 },
      ] },
      { name: 'Textbooks', children: [
        { name: 'digital-image-processing.pdf', size: 31 * MB, d: 90 },
      ] },
    ]),
    ...build('sd-1', [
      { name: 'boot', children: [
        { name: 'extlinux.conf', size: 700, d: 70 },
        { name: 'config.yaml', size: 1.2 * KB, d: 21 },
      ] },
      { name: 'ydrive-backend', children: [
        { name: 'package.json', size: 1.1 * KB, d: 1 },
        { name: 'env.example', size: 420, d: 1 },
      ] },
    ]),
    ...build('ram-1', [
      { name: 'upload-cache', children: [
        { name: 'chunk-0001.tmp', size: 8 * MB, d: 0 },
      ] },
      { name: 'session.lock', size: 12, d: 0 },
    ]),
  ]

  const joined = new Date(Date.now() - 90 * 86400e3).toISOString()

  return {
    seq,
    session: null,
    users: [
      { id: 'u1', name: 'Admin', email: 'admin@ydrive.local', password: 'admin123', role: 'admin', status: 'active', storageAccess: ['*'], createdAt: joined, lastLogin: daysAgo(0.1) },
      { id: 'u2', name: 'Edith Editor', email: 'editor@ydrive.local', password: 'editor123', role: 'editor', status: 'active', storageAccess: ['nvme-1', 'nvme-2', 'hdd-1'], createdAt: joined, lastLogin: daysAgo(1) },
      { id: 'u3', name: 'Vera Viewer', email: 'viewer@ydrive.local', password: 'viewer123', role: 'viewer', status: 'active', storageAccess: ['hdd-1', 'hdd-2', 'sd-1'], createdAt: joined, lastLogin: daysAgo(4) },
      { id: 'u4', name: 'Pat Pending', email: 'pat@example.com', password: 'pending123', role: 'viewer', status: 'pending', storageAccess: [], createdAt: daysAgo(1), lastLogin: null },
    ],
    storages: [
      { id: 'nvme-1', type: 'nvme', label: 'NVMe 1', model: 'M.2 2280 SSD, 1 TB', bay: 'Bay N1', mount: '/mnt/nvme1', link: 'USB 3.0 bridge', capacityBytes: 1 * TB, usedBytes: 412 * GB, status: 'online', tempC: 41, readMBps: 392, writeMBps: 351 },
      { id: 'nvme-2', type: 'nvme', label: 'NVMe 2', model: 'M.2 2280 SSD, 512 GB', bay: 'Bay N2', mount: '/mnt/nvme2', link: 'USB 3.0 bridge', capacityBytes: 512 * GB, usedBytes: 188 * GB, status: 'online', tempC: 38, readMBps: 388, writeMBps: 340 },
      { id: 'nvme-3', type: 'nvme', label: 'NVMe 3', model: 'M.2 2280 SSD, 2 TB', bay: 'Bay N3', mount: '/mnt/nvme3', link: 'USB 3.0 bridge', capacityBytes: 2 * TB, usedBytes: 1.1 * TB, status: 'offline', tempC: 0, readMBps: 0, writeMBps: 0 },
      { id: 'hdd-1', type: 'hdd', label: 'HDD 1', model: '2.5" HDD, 2 TB', bay: 'Bay H1', mount: '/mnt/hdd1', link: 'USB-SATA bridge', capacityBytes: 2 * TB, usedBytes: 1.34 * TB, status: 'standby', tempC: 33, readMBps: 98, writeMBps: 90 },
      { id: 'hdd-2', type: 'hdd', label: 'HDD 2', model: '2.5" HDD, 1 TB', bay: 'Bay H2', mount: '/mnt/hdd2', link: 'USB-SATA bridge', capacityBytes: 1 * TB, usedBytes: 310 * GB, status: 'online', tempC: 36, readMBps: 102, writeMBps: 94 },
      { id: 'sd-1', type: 'sd', label: 'SD card', model: 'microSD, 32 GB (system)', bay: 'On board', mount: '/', link: 'SDIO', capacityBytes: 32 * GB, usedBytes: 11.8 * GB, status: 'online', tempC: 35, readMBps: 62, writeMBps: 28 },
      { id: 'ram-1', type: 'ram', label: 'RAM disk', model: 'tmpfs, 2 GB of 4 GB RAM', bay: 'On board', mount: '/dev/shm', link: 'LPDDR4', capacityBytes: 2 * GB, usedBytes: 0.4 * GB, status: 'online', tempC: 0, readMBps: 4200, writeMBps: 3800 },
    ],
    files,
  }
}
