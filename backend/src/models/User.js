import mongoose from 'mongoose'
import { ROLE_IDS, USER_STATUSES } from '../config/rbac.js'

/**
 * Account, role and storage scope. This is the only data kept in MongoDB:
 * files and folders live on the drives themselves.
 */
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    // Never returned by default; ask for it with .select('+passwordHash'). Empty for OAuth-only accounts.
    passwordHash: { type: String, select: false, default: null },
    role: { type: String, enum: ROLE_IDS, default: 'viewer' },
    status: { type: String, enum: USER_STATUSES, default: 'pending' },
    // ['*'] = every drive, otherwise storage ids such as 'sd-1', 'nvme-2'
    storageAccess: { type: [String], default: [] },
    oauth: {
      google: { type: String },
      github: { type: String },
    },
    lastLoginAt: { type: Date, default: null },
  },
  { timestamps: true },
)

// One account per provider identity (only enforced when the field exists)
userSchema.index({ 'oauth.google': 1 }, { unique: true, partialFilterExpression: { 'oauth.google': { $type: 'string' } } })
userSchema.index({ 'oauth.github': 1 }, { unique: true, partialFilterExpression: { 'oauth.github': { $type: 'string' } } })

export const User = mongoose.models.User ?? mongoose.model('User', userSchema)
