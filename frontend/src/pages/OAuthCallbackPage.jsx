import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { FullPageLoader } from '@/components/ui/Feedback'
import Button from '@/components/ui/Button'
import { useAuthStore } from '@/store/authStore'

/**
 * The backend finishes the OAuth dance and redirects here:
 *   /auth/callback?token=<accessToken>
 * We store the token, load the user and continue to the app.
 */
export default function OAuthCallbackPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const loginWithToken = useAuthStore((s) => s.loginWithToken)
  const [rejected, setRejected] = useState(false)
  const token = params.get('token')
  const failed = rejected || !token

  useEffect(() => {
    if (!token) return
    // remove the token from the address bar and history straight away
    window.history.replaceState(null, '', '/auth/callback')
    loginWithToken(token)
      .then(() => navigate('/', { replace: true }))
      .catch(() => setRejected(true))
  }, [token, loginWithToken, navigate])

  if (!failed) return <FullPageLoader />

  return (
    <div className="grid min-h-screen place-items-center bg-paper p-6">
      <div className="max-w-md space-y-5 border-2 border-ink bg-white p-8 shadow-hard">
        <h1 className="text-3xl">Sign-in failed</h1>
        <p className="text-base">The provider did not return a valid session. Please try again.</p>
        <Link to="/login">
          <Button variant="red">Back to sign in</Button>
        </Link>
      </div>
    </div>
  )
}
