# YDRIVE frontend

React 19 + Vite + Tailwind CSS v4, plain JavaScript, Bauhaus design. Personal cloud UI for the BeagleY-AI storage box.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run lint
```

No backend needed yet: by default the app uses a built-in mock API (data kept in your browser's localStorage).

| Account | Password | Role |
| --- | --- | --- |
| admin@ydrive.local | admin123 | admin |
| editor@ydrive.local | editor123 | editor |
| viewer@ydrive.local | viewer123 | viewer |

`pat@example.com` is a pending self-registered account; approve it on the Users page.

## Using the real backend

Start the backend first (see the ydrive-backend README), then:

```bash
npm run dev:api
```

This runs the app with `.env.backend`: mock off, `/api/v1` proxied to `http://localhost:4000`.
If the backend runs on the BeagleY-AI, change `VITE_PROXY_TARGET` in `.env.backend` to `http://<beagle-ip>:4000`.
Keep the proxy (same origin): the login session uses an httpOnly cookie that browsers do not send across different sites.

Services in `src/services` are identical in mock and real mode: the mock is an axios adapter (`services/mock/`).

## Folder structure

```
src/
  components/  ui/ layout/ files/ storage/ users/
  hooks/       useAsync, useCan, useDebounced, useInterval
  pages/       Login, Register, OAuthCallback, Dashboard, Files, Storage, Users, Settings
  routes/      AppRoutes (lazy), guards (ProtectedRoute, GuestRoute, RequirePermission)
  services/    api.js (axios, JWT + refresh), auth/file/storage/user services, mock/
  store/       authStore, uiStore (zustand)
  utils/       constants, format, tones, files
```

## RBAC model

Roles: `admin`, `editor`, `viewer`. Permissions: `files.read`, `files.write`, `files.delete`, `storage.view`, `storage.manage`, `users.manage`.
Each user also has `storageAccess`: `["*"]` or a list of storage ids. The backend must send `permissions` with the user object and enforce everything itself; the UI only hides what you cannot use.
New self-registered users are `viewer` with status `pending` until an admin approves.

## Auth

Access token (JWT) is kept in localStorage and sent as `Authorization: Bearer`. On a 401 the client calls `POST /auth/refresh` once and retries.
OAuth: the button goes to `${VITE_API_URL}/auth/oauth/:provider`; the backend finishes the flow and redirects to `/auth/callback?token=<jwt>`.

## API contract for the backend

All paths are relative to `VITE_API_URL`. Errors: HTTP status + `{ "message": "..." }`.

| Method & path | Body / query | Returns |
| --- | --- | --- |
| POST /auth/login | `{email, password}` | `{token, user}` |
| POST /auth/register | `{name, email, password}` | `{message}` (user is pending) |
| POST /auth/refresh | cookie or token | `{token}` |
| POST /auth/logout | | `{ok}` |
| POST /auth/password | `{current, next}` | `{ok}` |
| GET /auth/oauth/:provider | | redirect to `/auth/callback?token=` |
| GET /auth/me | | `user` |
| GET /storages | | list of `{id, type: nvme/hdd/sd/ram, label, model, bay, link, mount, status: online/standby/offline, capacityBytes, usedBytes, tempC, readMBps, writeMBps}` (only those the user may access) |
| POST /storages/:id/power | `{on}` | storage |
| GET /system/vitals | | live CPU, memory, temperatures, load, network, power (see `services/mock/mockAdapter.js`) |
| GET /system/info | | board, OS, kernel, CPU, addresses |
| GET /files | `storageId, parentId, q` | `{items, path}` |
| GET /files/recent | | `items` |
| POST /files/folder | `{storageId, parentId, name}` | item |
| POST /files/upload | multipart: `storageId, parentId, files` | items |
| GET /files/:id/download | | file stream |
| PATCH /files/:id | `{name}` | item |
| DELETE /files/:id | | `{ok}` |
| GET /users, POST /users | admin only | users / user |
| PATCH /users/:id, DELETE /users/:id | `{name, role, status, storageAccess}` | user / `{ok}` |

`user` = `{id, name, email, role, status, permissions[], storageAccess[], lastLogin}`.
The mock in `src/services/mock/mockAdapter.js` is the executable spec for response shapes.
