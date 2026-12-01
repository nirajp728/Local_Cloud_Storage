import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { z } from 'zod'

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')

dotenv.config({ path: path.join(ROOT_DIR, '.env'), quiet: true })

// An empty value in .env ("PORT=") means "not set".
const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== ''))

const flag = (fallback) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined ? fallback : ['1', 'true', 'yes', 'on'].includes(v.trim().toLowerCase())))

const int = (fallback, min = 0, max = Number.MAX_SAFE_INTEGER) => z.coerce.number().int().min(min).max(max).default(fallback)

const list = z
  .string()
  .optional()
  .transform((v) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean))

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: int(4000, 1, 65535),

  // MongoDB (users, roles, refresh tokens only; files never go in the database)
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  MONGODB_DB: z.string().optional(),

  // Auth
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters (run "npm run setup" to generate one)'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  REFRESH_TTL_DAYS: int(30, 1, 365),
  BCRYPT_ROUNDS: int(10, 4, 15),
  AUTH_RATE_LIMIT_MAX: int(20, 0), // attempts per 15 min per IP on login/register; 0 turns it off
  COOKIE_SECURE: flag(false),

  // Web
  CLIENT_ORIGINS: list,
  CLIENT_URL: z.string().optional(),
  PUBLIC_API_URL: z.string().optional(),
  TRUST_PROXY: flag(false),
  FRONTEND_DIST: z.string().optional(),

  // First admin
  ADMIN_EMAIL: z.string().optional(),
  ADMIN_NAME: z.string().default('Admin'),
  ADMIN_PASSWORD: z.string().optional(),

  // OAuth (a provider is enabled only when both values are set)
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GITHUB_CLIENT_ID: z.string().optional(),
  GITHUB_CLIENT_SECRET: z.string().optional(),

  // Storage
  STORAGE_BASE: z.string().optional(),
  SD_ROOT: z.string().optional(),
  RAM_DISK: flag(true),
  RAM_ROOT: z.string().default('/dev/shm/ydrive'),
  SHOWCASE_NVME: flag(false),
  SHOWCASE_HDD: flag(false),
  NVME_PATHS: list,
  HDD_PATHS: list,
  MAX_NVME: int(3, 0, 3),
  MAX_HDD: int(2, 0, 2),
  DISK_SCAN_TTL_MS: int(5000, 0),
  SD_RESERVE_MB: int(512, 0),
  MAX_UPLOAD_MB: int(0, 0),
  BAY_POWER_SCRIPT: z.string().optional(),
})

const parsed = schema.safeParse(raw)
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`)
  const message = `Invalid configuration:\n${lines.join('\n')}\n\nCreate your .env with "npm run setup", then fill in MONGODB_URI.`
  if (raw.NODE_ENV === 'test') throw new Error(message)
  console.error(`\n${message}\n`)
  process.exit(1)
}
const e = parsed.data

const abs = (p) => path.resolve(ROOT_DIR, p)
const storageBase = abs(e.STORAGE_BASE ?? 'storage')
const clientOrigins = e.CLIENT_ORIGINS.length ? e.CLIENT_ORIGINS : ['http://localhost:5173', 'http://127.0.0.1:5173']
const provider = (id, secret) => (id && secret ? { clientId: id, clientSecret: secret } : null)

export const API_PREFIX = '/api/v1'

export const config = {
  env: e.NODE_ENV,
  isProd: e.NODE_ENV === 'production',
  isTest: e.NODE_ENV === 'test',
  host: e.HOST,
  port: e.PORT,
  clientOrigins,
  clientUrl: (e.CLIENT_URL ?? clientOrigins[0]).replace(/\/$/, ''),
  publicApiUrl: (e.PUBLIC_API_URL ?? `http://localhost:${e.PORT}`).replace(/\/$/, ''),
  trustProxy: e.TRUST_PROXY,
  frontendDist: e.FRONTEND_DIST ? abs(e.FRONTEND_DIST) : null,

  mongo: { uri: e.MONGODB_URI, dbName: e.MONGODB_DB },

  auth: {
    jwtSecret: e.JWT_SECRET,
    accessTtl: e.JWT_ACCESS_TTL,
    refreshTtlDays: e.REFRESH_TTL_DAYS,
    bcryptRounds: e.BCRYPT_ROUNDS,
    rateLimitMax: e.AUTH_RATE_LIMIT_MAX,
    cookieSecure: e.COOKIE_SECURE,
  },

  admin: { email: e.ADMIN_EMAIL?.trim().toLowerCase(), name: e.ADMIN_NAME, password: e.ADMIN_PASSWORD },

  oauth: {
    google: provider(e.GOOGLE_CLIENT_ID, e.GOOGLE_CLIENT_SECRET),
    github: provider(e.GITHUB_CLIENT_ID, e.GITHUB_CLIENT_SECRET),
  },

  storage: {
    baseDir: storageBase,
    sdRoot: e.SD_ROOT ? abs(e.SD_ROOT) : path.join(storageBase, 'sd-card'),
    ramDisk: e.RAM_DISK,
    ramRoot: e.RAM_ROOT,
    showcaseNvme: e.SHOWCASE_NVME,
    showcaseHdd: e.SHOWCASE_HDD,
    nvmePaths: e.NVME_PATHS.map(abs),
    hddPaths: e.HDD_PATHS.map(abs),
    maxNvme: e.MAX_NVME,
    maxHdd: e.MAX_HDD,
    scanTtlMs: e.DISK_SCAN_TTL_MS,
    sdReserveBytes: e.SD_RESERVE_MB * 1024 * 1024,
    maxUploadBytes: e.MAX_UPLOAD_MB * 1024 * 1024,
    bayPowerScript: e.BAY_POWER_SCRIPT ? abs(e.BAY_POWER_SCRIPT) : null,
  },
}
