// npm run setup: creates .env from .env.example with a fresh random JWT secret.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const target = path.join(root, '.env')

if (fs.existsSync(target)) {
  console.log('.env already exists, leaving it alone.')
  process.exit(0)
}

const secret = crypto.randomBytes(48).toString('base64url')
const text = fs.readFileSync(path.join(root, '.env.example'), 'utf8').replace(/^JWT_SECRET=.*$/m, `JWT_SECRET=${secret}`)
fs.writeFileSync(target, text, { mode: 0o600 })

console.log('Created .env with a random JWT_SECRET.\n')
console.log('Now open .env and set:')
console.log('  MONGODB_URI     your MongoDB connection string (Atlas or local)')
console.log('  ADMIN_PASSWORD  the password of your first admin account')
console.log('\nThen run: npm run dev')
