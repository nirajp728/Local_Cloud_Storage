import { can } from '../config/rbac.js'
import { forbidden } from '../utils/ApiError.js'

/** Allows the request only if the user's role has every listed permission. Use after authenticate. */
export const authorize =
  (...permissions) =>
  (req, _res, next) => {
    if (!permissions.every((p) => can(req.user.role, p))) throw forbidden()
    next()
  }
