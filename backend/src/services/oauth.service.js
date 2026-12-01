/**
 * Minimal OAuth 2.0 clients for Google and GitHub using the built-in fetch.
 * Each returns { id, email, emailVerified, name } for the signed-in person.
 */
export const PROVIDERS = {
  google: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scope: 'openid email profile',
  },
  github: {
    authUrl: 'https://github.com/login/oauth/authorize',
    tokenUrl: 'https://github.com/login/oauth/access_token',
    scope: 'read:user user:email',
  },
}

export function authorizeUrl(provider, clientId, redirectUri, state) {
  const p = PROVIDERS[provider]
  const url = new URL(p.authUrl)
  url.search = new URLSearchParams({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code', scope: p.scope, state }).toString()
  return url.toString()
}

const getJson = async (url, init) => {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(10_000) })
  if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`)
  return res.json()
}

async function exchangeCode(provider, { clientId, clientSecret }, code, redirectUri) {
  const body = new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: redirectUri, grant_type: 'authorization_code' })
  const data = await getJson(PROVIDERS[provider].tokenUrl, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body,
  })
  if (!data.access_token) throw new Error(data.error_description ?? data.error ?? 'no access token returned')
  return data.access_token
}

export async function fetchProfile(provider, credentials, code, redirectUri) {
  const token = await exchangeCode(provider, credentials, code, redirectUri)
  const headers = { authorization: `Bearer ${token}`, accept: 'application/json', 'user-agent': 'ydrive-backend' }

  if (provider === 'google') {
    const u = await getJson('https://openidconnect.googleapis.com/v1/userinfo', { headers })
    return { id: String(u.sub), email: u.email?.toLowerCase() ?? null, emailVerified: u.email_verified === true, name: u.name ?? '' }
  }

  const [user, emails] = await Promise.all([getJson('https://api.github.com/user', { headers }), getJson('https://api.github.com/user/emails', { headers })])
  const primary = emails.find((e) => e.primary && e.verified) ?? emails.find((e) => e.verified)
  return { id: String(user.id), email: primary?.email.toLowerCase() ?? null, emailVerified: Boolean(primary), name: user.name || user.login || '' }
}
