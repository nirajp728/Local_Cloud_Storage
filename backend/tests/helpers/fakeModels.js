import mongoose from 'mongoose'

/**
 * A tiny in-memory stand-in for the two Mongoose models, covering only the calls the
 * services make. It lets the whole API be tested with no MongoDB server. It does not
 * replace testing against real MongoDB (set TEST_MONGODB_URI, see tests/README.md).
 */
const get = (row, key) => key.split('.').reduce((o, k) => o?.[k], row)
const set = (row, key, value) => {
  const keys = key.split('.')
  const last = keys.pop()
  const target = keys.reduce((o, k) => (o[k] ??= {}), row)
  target[last] = value
}
const matches = (row, filter) => Object.entries(filter).every(([k, v]) => String(get(row, k) ?? null) === String(v ?? null))

class Query {
  constructor(run) {
    this.run = run
    this.withPassword = false
  }
  select(fields) {
    this.withPassword = String(fields).includes('+passwordHash')
    return this
  }
  sort() {
    return this
  }
  lean() {
    return this
  }
  then(resolve, reject) {
    return Promise.resolve().then(() => this.run(this)).then(resolve, reject)
  }
}

// structuredClone would flatten the ObjectId, so keep _id (and other ObjectIds) as they are
const clone = (row) => ({ ...structuredClone({ ...row, _id: undefined, user: undefined }), _id: row._id, ...(row.user ? { user: row.user } : {}) })

const present = (row, query) => {
  if (!row) return null
  const copy = clone(row)
  if (!query.withPassword) delete copy.passwordHash
  return copy
}

export function makeUserModel() {
  const rows = []
  const find = (id) => rows.find((r) => String(r._id) === String(id))
  return {
    rows,
    findById: (id) => new Query((q) => present(find(id), q)),
    findOne: (filter) => new Query((q) => present(rows.find((r) => matches(r, filter)), q)),
    find: () => new Query((q) => rows.map((r) => present(r, q))),
    async create(data) {
      if (rows.some((r) => r.email === String(data.email).toLowerCase())) throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 })
      const row = { _id: new mongoose.Types.ObjectId(), role: 'viewer', status: 'pending', storageAccess: [], passwordHash: null, lastLoginAt: null, createdAt: new Date(), updatedAt: new Date(), ...data, email: String(data.email).toLowerCase() }
      rows.push(row)
      return { toObject: () => clone(row) }
    },
    findByIdAndUpdate: (id, update) =>
      new Query((q) => {
        const row = find(id)
        if (row) Object.entries(update.$set).forEach(([k, v]) => set(row, k, v))
        return present(row, q)
      }),
    findByIdAndDelete: (id) =>
      new Query(() => {
        const row = find(id)
        if (row) rows.splice(rows.indexOf(row), 1)
        return row ?? null
      }),
    countDocuments: (filter) => Promise.resolve(rows.filter((r) => matches(r, filter)).length),
    exists: (filter) => Promise.resolve(rows.some((r) => matches(r, filter)) ? { _id: 1 } : null),
    async updateOne(filter, update) {
      const row = rows.find((r) => matches(r, filter._id ? { _id: filter._id } : filter))
      if (row) Object.entries(update.$set).forEach(([k, v]) => set(row, k, v))
    },
  }
}

export function makeRefreshTokenModel() {
  const rows = []
  return {
    rows,
    async create(data) {
      const row = { _id: new mongoose.Types.ObjectId(), revokedAt: null, createdAt: new Date(), ...data }
      rows.push(row)
      return row
    },
    findOne: async (filter) => {
      const row = rows.find((r) => matches(r, filter))
      if (!row) return null
      // a document whose .save() writes back to the stored row
      return new Proxy(row, { get: (t, k) => (k === 'save' ? async () => {} : t[k]), set: (t, k, v) => ((t[k] = v), true) })
    },
    async updateOne(filter, update) {
      const row = rows.find((r) => matches(r, filter))
      if (row) Object.assign(row, update.$set)
    },
    async updateMany(filter, update) {
      rows.filter((r) => matches(r, filter)).forEach((r) => Object.assign(r, update.$set))
    },
  }
}
