# YDRIVE backend

Node.js + Express API for the BeagleY-AI cloud storage box. It serves files from the drives themselves,
keeps accounts and roles in MongoDB, and reports live device specs.

- Users, roles and sessions: MongoDB (Atlas or local)
- Files and folders: the SD card today, NVMe and HDD later. Nothing about files is stored in the database
- Auth: JWT access token (15 min) + rotating refresh token in an httpOnly cookie, optional Google and GitHub OAuth
- RBAC: `admin`, `editor`, `viewer` plus a per-user list of storages they may use
- Live specs: CPU, memory, temperatures, network, disk throughput, power

## Quick start

Needs Node.js 20.19 or newer.

```bash
unzip ydrive-backend.zip
cd ydrive-backend
npm install
npm run setup          # creates .env with a random JWT_SECRET
```

Open `.env` and set two things:

```
MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
ADMIN_PASSWORD=choose-a-long-password
```

Then:

```bash
npm run dev            # nodemon: restarts when you change code or .env
```

The first start creates the admin account (`ADMIN_EMAIL`, default `admin@ydrive.local`) and the SD card root folder.
You should see something like:

```
INFO  Storages:
INFO    sd-1    SD card   /home/debian/ydrive-backend/storage/sd-card   9.1 GB used of 29.1 GB
INFO    ram-1   RAM disk  /dev/shm/ydrive                               0.0 GB used of 2.0 GB
INFO    NVMe: not looked for (SHOWCASE_NVME=false)
INFO    HDD:  not looked for (SHOWCASE_HDD=false)
INFO  YDRIVE backend listening on http://0.0.0.0:4000/api/v1
INFO  MongoDB connected
```

### MongoDB Atlas in 3 steps

1. Create a free cluster, then **Database Access** → add a database user.
2. **Network Access** → add the IP address of the machine that runs the backend (for the BeagleY-AI, its public IP, or `0.0.0.0/0` while testing).
3. **Connect** → Drivers → copy the connection string into `MONGODB_URI`.

If MongoDB cannot be reached, the server still starts and keeps retrying every 5 s. `GET /api/v1/health` shows `"database": "connecting"`.

### Run the frontend against it

In the frontend folder:

```bash
npm run dev:api
```

It proxies `/api/v1` to `http://localhost:4000`. If the backend runs on the BeagleY-AI, set `VITE_PROXY_TARGET=http://<beagle-ip>:4000` in the frontend's `.env.backend`.

Alternative, one address for everything: build the frontend (`npm run build`) and set
`FRONTEND_DIST=../cloud-desk-frontend/dist` in `.env`. The backend then serves the web app too, at `http://<beagle-ip>:4000`.

## Storage

| Id | What | When it appears |
| --- | --- | --- |
| `sd-1` | The SD card | Always. Root folder = `SD_ROOT` (default `./storage/sd-card`), created if missing |
| `ram-1` | A folder in RAM (tmpfs, `/dev/shm/ydrive`) | `RAM_DISK=true` (default). Emptied on reboot |
| `nvme-1` … `nvme-3` | NVMe or any SSD | Only when `SHOWCASE_NVME=true` |
| `hdd-1`, `hdd-2` | Hard drives | Only when `SHOWCASE_HDD=true` |

**What you see is what is on disk.** Create a folder in the app and it appears in `storage/sd-card`; copy a file into
that folder over SSH and it appears in the app. Open the folder with `ls storage/sd-card`.

The root folder also contains a hidden `.ydrive/` folder used for upload temp files. The app never shows it.

Things to know about the SD card volume:

- Capacity and "used" describe the whole SD card filesystem, operating system included, like `df` does.
- `SD_RESERVE_MB` (default 512) is kept free for the OS. Uploads that would eat into it are refused with a clear error.
- The root folder lives on the SD card, so heavy writing wears it. That is what NVMe and HDD are for.
- Uploads stream to disk in the target drive's own `.ydrive/tmp`, never into RAM.

### SHOWCASE_NVME and SHOWCASE_HDD

While a flag is `false` the backend does not even look for that kind of drive. Nothing is detected, nothing is shown.
Set it to `true` once the hardware exists.

### Adding NVMe and HDD later (when the PCB exists)

I cannot know how your PCB will connect them, but a Linux drive always ends up as a block device, whichever way it is wired:

- NVMe on PCIe: `/dev/nvme0n1`
- NVMe or HDD behind a USB or SATA bridge: `/dev/sda`, `/dev/sdb`, ...

The backend needs the drive to be **formatted and mounted**; it then serves the mount folder. Once a drive shows up:

```bash
lsblk -o NAME,SIZE,MODEL,TRAN,ROTA,FSTYPE,MOUNTPOINT     # find it
sudo mkfs.ext4 -L ydrive-nvme1 /dev/nvme0n1               # only for a NEW, empty drive: erases it!
sudo mkdir -p /mnt/nvme1
echo 'LABEL=ydrive-nvme1 /mnt/nvme1 ext4 defaults,nofail 0 2' | sudo tee -a /etc/fstab
sudo mount -a
sudo chown $USER: /mnt/nvme1                              # the backend user must be able to write
```

Then set `SHOWCASE_NVME=true` in `.env` (and `SHOWCASE_HDD=true` for hard drives). Detection works like this:

- Rotational disks (`ROTA=1`) are HDDs. Non-rotational disks (NVMe, or an SSD behind USB) are NVMe volumes.
- The disk that holds `/` and the SD card are never offered as data drives.
- A detected but unmounted drive is listed as offline with a hint, instead of failing.
- The first time a drive is seen it gets the lowest free slot (`nvme-1`, `nvme-2`, ...) which is remembered by serial number in `storage/slots.json`.
  A drive keeps its id, and so its users' access rights, when you re-plug or re-order drives.
- Max 3 NVMe and 2 HDD (`MAX_NVME`, `MAX_HDD`).

If auto-detection does not suit your wiring, name the mount folders yourself:

```
NVME_PATHS=/mnt/nvme1,/mnt/nvme2,/mnt/nvme3
HDD_PATHS=/mnt/hdd1,/mnt/hdd2
```

**Power on/off of a bay** (`POST /storages/:id/power`) needs PCB hardware that does not exist yet, so it answers `501` for now.
When the board is ready, point `BAY_POWER_SCRIPT` at an executable that receives `<storage id> on|off` (see `scripts/bay-power.example.sh`).

## Live device specs

`GET /api/v1/system/vitals` (any signed-in user with `storage.view`). A background sampler measures every 2 s, so percentages
and rates are real measurements.

```jsonc
{
  "cpuPercent": 12, "cpuTempC": 51,
  "ramTotalBytes": 4000000000, "ramUsedBytes": 1600000000,
  "uptimeSec": 86400, "load": [0.2, 0.3, 0.3],
  "power": { "source": "mains", "battery": false, "batteryPercent": null, "charging": false, "watts": null },
  "cpu": { "model": "...", "cores": 4, "percent": 12, "perCore": [..], "mhz": 1400, "maxMhz": 1400 },
  "memory": { "totalBytes": .., "usedBytes": .., "availableBytes": .., "cachedBytes": .., "swapTotalBytes": .., "swapUsedBytes": .. },
  "temperatures": [{ "name": "main0_thermal", "c": 51.2 }],
  "network": { "rxBps": 1200, "txBps": 300, "interfaces": [{ "name": "wlan0", "rxBps": 1200, "txBps": 300 }] },
  "process": { "pid": 123, "uptimeSec": 3600, "rssBytes": 90000000, "heapUsedBytes": 40000000, "node": "v22.x" }
}
```

`GET /api/v1/system/info` has the static facts: hostname, board (from the device tree), OS, kernel, CPU, addresses.
Each storage in `GET /storages` also has `capacityBytes`, `usedBytes`, `freeBytes`, `tempC`, `readMBps`, `writeMBps`.

Temperatures come from the kernel (`/sys/class/thermal`, plus drive sensors for NVMe/SATA). Battery data comes from
`/sys/class/power_supply`; until the battery and the ESP32 sentinel exist, `power.battery` is `false`.
On a computer without these sensors the fields are `null` or empty instead of failing.

## RBAC

| Permission | admin | editor | viewer |
| --- | :-: | :-: | :-: |
| `files.read` view and download | yes | yes | yes |
| `files.write` upload, new folder, rename | yes | yes | |
| `files.delete` | yes | yes | |
| `storage.view` storages and device specs | yes | yes | yes |
| `storage.manage` power bays | yes | | |
| `users.manage` | yes | | |

On top of the role, every user has `storageAccess`: `["*"]` (all drives) or a list like `["sd-1","nvme-2"]`.
Both are checked on every request. Rules enforced by the API: self-registered users start as `pending` viewers
until an admin approves them; you cannot demote, disable or delete yourself; at least one active admin always remains;
disabling a user signs them out immediately.

Roles live in `src/config/rbac.js` (keep in sync with the frontend's `src/utils/constants.js`).

## API

Base path `/api/v1`. Errors are always `{ "message": "..." }` with a fitting status (400, 401, 403, 404, 409, 413, 501...).
Authenticated calls send `Authorization: Bearer <accessToken>`.

| Method and path | Needs | Notes |
| --- | --- | --- |
| `GET /health` | public | `{ status, database, uptimeSec }` |
| `POST /auth/register` | public | `{name,email,password}` → pending viewer |
| `POST /auth/login` | public | `{email,password}` → `{accessToken,user}` + refresh cookie |
| `POST /auth/refresh` | cookie | rotates the cookie → `{accessToken}` |
| `POST /auth/logout` | cookie | revokes the session |
| `GET /auth/me` | token | the current user |
| `POST /auth/password` | token | `{current,next}`; other sessions are signed out |
| `GET /auth/oauth/providers` | public | enabled providers |
| `GET /auth/oauth/:provider` | public | `google` or `github`: starts the sign-in |
| `GET /storages`, `GET /storages/:id` | `storage.view` | only storages the user may use |
| `POST /storages/:id/power` | `storage.manage` | `{on}` (501 until the PCB exists) |
| `GET /system/vitals`, `GET /system/info` | `storage.view` | live and static specs |
| `GET /files?storageId&parentId&q` | `files.read` | `{items,path}`; `q` searches the whole storage |
| `GET /files/recent` | `files.read` | newest files across the user's storages |
| `POST /files/folder` | `files.write` | `{storageId,parentId,name}` |
| `POST /files/upload` | `files.write` | multipart: `storageId`, `parentId`, then `files` (fields **before** files) |
| `GET /files/:id/download` | `files.read` | supports Range requests (resume, video seeking) |
| `PATCH /files/:id` | `files.write` | `{name}` |
| `DELETE /files/:id` | `files.delete` | folders are deleted with their content |
| `GET/POST /users`, `PATCH/DELETE /users/:id` | `users.manage` | |

A file or folder `id` is `base64url("<storageId>:<path in the storage>")`, so it never needs a database and renaming gives a new id.
Paths are checked on every request: `..`, the hidden `.ydrive` folder and symlinks that point outside the drive are refused.

## OAuth (optional)

Leave the client ids empty to hide it. To enable a provider, create an OAuth app and register this callback URL:

- Google: `<PUBLIC_API_URL>/api/v1/auth/oauth/google/callback`
- GitHub: `<PUBLIC_API_URL>/api/v1/auth/oauth/github/callback`

Set `PUBLIC_API_URL` (for example `http://192.168.1.42:4000`), `GOOGLE_CLIENT_ID/SECRET` or `GITHUB_CLIENT_ID/SECRET`.
Providers usually require HTTPS or localhost callbacks, so this works best with a domain and a reverse proxy.
A new person signing in with OAuth becomes a pending viewer; an existing account is linked only through a provider-verified email.

## Project layout

```
src/
  server.js            boot: sampler, storage report, HTTP, background DB connect, shutdown
  app.js               Express app (helmet, cors, routes, optional frontend hosting)
  config/              env.js (validated settings), rbac.js (roles), db.js (Mongo connect with retry)
  models/              User, RefreshToken (Mongoose)
  routes/              URL -> middleware -> controller
  controllers/         thin request handlers
  views/               how a user is shown to clients
  middleware/          authenticate, authorize, validate, uploads, errors, rate limit
  validators/          zod schemas
  services/            token, user, oauth, power, system (live specs)
  services/storage/    registry (volumes), files, pathGuard, blockDevices (lsblk), slots, sysfs
scripts/               init-env.js, create-admin.js, bay-power.example.sh
deploy/                systemd unit for starting on boot
tests/                 node:test suites
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | start with nodemon |
| `npm start` | start without nodemon (production) |
| `npm run setup` | create `.env` with a random `JWT_SECRET` |
| `npm run create-admin -- --email a@b.c --password "..."` | create or reset an admin (prints a password if you give none) |
| `npm test` | run the test suites |

## Start on boot (BeagleY-AI)

Edit paths and user in `deploy/ydrive-backend.service`, then:

```bash
sudo cp deploy/ydrive-backend.service /etc/systemd/system/
sudo systemctl enable --now ydrive-backend
journalctl -u ydrive-backend -f
```

## Security notes

- Use a strong `ADMIN_PASSWORD`, and remove it from `.env` after the first start if you like (it is only used when no admin exists).
- On a home network plain HTTP is fine. For access from outside, put the box behind HTTPS (Caddy or nginx) and set `COOKIE_SECURE=true`, `TRUST_PROXY=true`.
- Passwords are hashed with bcrypt. Refresh tokens are stored hashed and rotate on every use; a replayed old token signs that login out.
- Login and register are rate limited (`AUTH_RATE_LIMIT_MAX`).
- Add the address you open the web app at to `CLIENT_ORIGINS`, for example `http://192.168.1.50:5173`.

## Tests

`npm test` starts the real app with an in-memory stand-in for MongoDB, so it runs anywhere with no database. It covers
login, sessions and token rotation, RBAC, user management, the SD card root folder, uploads (including non-English names),
search, download with Range, rename, delete, path escape attempts, drive showcase flags and live specs.
It cannot prove behaviour of real MongoDB (index creation, Atlas networking), so the first run against your cluster is the real check:
sign in, create a user, restart the server, sign in again.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `503 The user database is not connected yet` | Atlas Network Access does not allow this IP, or the connection string is wrong. Check the server log |
| Browser says CORS / origin not allowed | Add the web app's address to `CLIENT_ORIGINS` and restart |
| Signed out after 15 minutes | Open the web app through its dev proxy (`npm run dev:api`) or from the backend itself, so cookies are same-origin |
| Upload says `Send storageId before the files` | Custom clients must send the `storageId` field before the file parts |
| NVMe/HDD never appears | Is `SHOWCASE_*` `true`? Is the drive mounted? Check the startup log and `lsblk` |
| `EACCES` in the log | The user running the backend cannot write to the drive: `sudo chown -R $USER: /mnt/...` |
