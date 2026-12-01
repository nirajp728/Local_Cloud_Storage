// npm run create-admin -- --email you@example.com --name "Your Name" --password "a long password"
// Creates an admin, or promotes the account with that email. Without --password a random one is printed.
import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { config } from '../src/config/env.js'
import * as users from '../src/services/user.service.js'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []))
const email = (args.email ?? config.admin.email ?? '').toLowerCase()
if (!email) {
  console.error('Usage: npm run create-admin -- --email you@example.com [--name "Name"] [--password "secret"]')
  process.exit(1)
}
const generated = !args.password && !config.admin.password
const password = args.password ?? config.admin.password ?? crypto.randomBytes(9).toString('base64url')
if (password.length < 8 || password.length > 72) {
  console.error('The password must be 8 to 72 characters long.')
  process.exit(1)
}

await mongoose.connect(config.mongo.uri, { dbName: config.mongo.dbName, serverSelectionTimeoutMS: 10000 })
const existing = await users.findByEmail(email)
if (existing) {
  await users.update(existing.id, { role: 'admin', status: 'active', storageAccess: ['*'] })
  await users.setPasswordHash(existing.id, await users.hashPassword(password))
  console.log(`Updated ${email}: admin, active, password reset.`)
} else {
  await users.create({ name: args.name ?? config.admin.name, email, passwordHash: await users.hashPassword(password), role: 'admin', status: 'active', storageAccess: ['*'] })
  console.log(`Created admin ${email}.`)
}
if (generated) console.log(`Generated password (shown once): ${password}`)
await mongoose.disconnect()
