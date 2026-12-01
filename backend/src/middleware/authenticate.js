import { verifyAccessToken } from '../services/token.service.js'
import { getActiveUser } from '../services/user.service.js'
import { unauthorized } from '../utils/ApiError.js'

/** Requires "Authorization: Bearer <access token>" and loads the user into req.user. */
export async function authenticate(req, _res, next) {
  const header = req.get('authorization') ?? ''
  const match = header.match(/^Bearer\s+(.+)$/i)
  if (!match) throw unauthorized()
  const payload = verifyAccessToken(match[1])
  const user = await getActiveUser(payload.sub)
  if (!user) throw unauthorized('Account unavailable')
  req.user = user
  next()
}
