import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { User } from '../src/models/User.js'
import { RefreshToken } from '../src/models/RefreshToken.js'

// Schema rules checked with the real Mongoose models (no database connection needed)
describe('User model', () => {
  it('applies safe defaults', async () => {
    const u = new User({ name: 'A', email: 'A@Example.COM' })
    await u.validate()
    assert.equal(u.email, 'a@example.com')
    assert.equal(u.role, 'viewer')
    assert.equal(u.status, 'pending')
    assert.deepEqual([...u.storageAccess], [])
    assert.equal(u.passwordHash, null)
  })

  it('rejects unknown roles and statuses', async () => {
    await assert.rejects(new User({ name: 'A', email: 'a@b.c', role: 'root' }).validate())
    await assert.rejects(new User({ name: 'A', email: 'a@b.c', status: 'banned' }).validate())
    await assert.rejects(new User({ email: 'a@b.c' }).validate()) // name required
  })

  it('never selects the password hash by default', () => {
    assert.equal(User.schema.path('passwordHash').options.select, false)
  })

  it('has unique indexes on email and on OAuth identities', () => {
    const keys = User.schema.indexes().map(([fields]) => Object.keys(fields)[0])
    assert.ok(keys.includes('email') || User.schema.path('email').options.unique)
    assert.ok(keys.includes('oauth.google') && keys.includes('oauth.github'))
  })
})

describe('RefreshToken model', () => {
  it('expires automatically and stores only a hash', () => {
    const ttl = RefreshToken.schema.indexes().find(([f]) => f.expiresAt)
    assert.equal(ttl[1].expireAfterSeconds, 0)
    assert.ok(RefreshToken.schema.path('tokenHash'))
    assert.equal(RefreshToken.schema.path('token'), undefined)
  })
})
