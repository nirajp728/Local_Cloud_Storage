import { API_PREFIX, config } from '../config/env.js'
import { log } from '../utils/logger.js'
import { PROVIDERS, authorizeUrl, fetchProfile } from '../services/oauth.service.js'
import * as tokens from '../services/token.service.js'
import * as users from '../services/user.service.js'

/**
 * OAuth 2.0 authorization-code flow, done by the backend:
 *   browser -> GET /auth/oauth/:provider -> provider login -> GET /auth/oauth/:provider/callback
 *           -> redirect to the web app at /auth/callback?token=<access token>  (refresh token goes in a cookie)
 * Problems send the browser to /login?error=<code> instead, where the web app shows a message.
 * Accounts created this way start as pending viewers: an admin still has to approve them.
 */
const toClient = (res, pathAndQuery) => res.redirect(`${config.clientUrl}${pathAndQuery}`)
const redirectUri = (provider) => `${config.publicApiUrl}${API_PREFIX}/auth/oauth/${provider}/callback`

export function start(req, res) {
  const { provider } = req.valid.params
  if (!config.oauth[provider]) return toClient(res, '/login?error=oauth_not_configured')
  const state = tokens.startOAuthState(res, provider)
  res.redirect(authorizeUrl(provider, config.oauth[provider].clientId, redirectUri(provider), state))
}

export async function callback(req, res) {
  const { provider } = req.valid.params
  const { code, state, error } = req.query
  if (!config.oauth[provider]) return toClient(res, '/login?error=oauth_not_configured')

  const stateOk = tokens.consumeOAuthState(req, res, provider, state)
  if (error || !stateOk || typeof code !== 'string') return toClient(res, '/login?error=oauth_failed')

  try {
    const profile = await fetchProfile(provider, config.oauth[provider], code, redirectUri(provider))

    let user = await users.findByOAuth(provider, profile.id)
    if (!user && profile.email && profile.emailVerified) {
      // only a provider-verified email may be attached to an existing account
      user = await users.findByEmail(profile.email)
      if (user) await users.linkOAuth(user.id, provider, profile.id)
    }
    if (!user) {
      if (!profile.email || !profile.emailVerified) return toClient(res, '/login?error=oauth_no_email')
      user = await users.create({
        name: profile.name || profile.email.split('@')[0],
        email: profile.email, role: 'viewer', status: 'pending', storageAccess: [],
        oauth: { [provider]: profile.id },
      })
    }

    if (user.status === 'pending') return toClient(res, '/login?error=pending')
    if (user.status !== 'active') return toClient(res, '/login?error=disabled')

    await users.touchLogin(user.id)
    tokens.setRefreshCookie(res, await tokens.issueRefreshToken(user, { req }))
    toClient(res, `/auth/callback?token=${encodeURIComponent(tokens.signAccessToken(user))}`)
  } catch (err) {
    log.warn(`OAuth ${provider} sign-in failed: ${err.message}`)
    toClient(res, '/login?error=oauth_failed')
  }
}

export const providers = (_req, res) => res.json(Object.keys(PROVIDERS).filter((p) => config.oauth[p]))
