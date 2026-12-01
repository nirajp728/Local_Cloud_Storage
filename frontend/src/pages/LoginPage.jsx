import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, GitBranch, Lock, Mail } from 'lucide-react'
import AuthLayout from '@/components/layout/AuthLayout'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { useAuthStore } from '@/store/authStore'
import { errorMessage } from '@/services/api'
import { OAUTH_PROVIDERS, USE_MOCK } from '@/utils/constants'

const DEMO = [
  ['Admin', 'admin@ydrive.local', 'admin123'],
  ['Editor', 'editor@ydrive.local', 'editor123'],
  ['Viewer', 'viewer@ydrive.local', 'viewer123'],
]

// Codes the backend puts in /login?error=... after an OAuth attempt
const LOGIN_ERRORS = {
  pending: 'Your account was created and is waiting for admin approval.',
  disabled: 'This account is disabled.',
  oauth_failed: 'Signing in with that provider failed. Please try again.',
  oauth_not_configured: 'That sign-in method is not set up on this device yet.',
  oauth_no_email: 'The provider did not share a verified email address.',
}

function GoogleG() {
  return (
    <span className="grid size-5 place-items-center rounded-full border-2 border-ink text-[11px] font-extrabold leading-none" aria-hidden="true">
      G
    </span>
  )
}

export default function LoginPage() {
  const login = useAuthStore((s) => s.login)
  const oauth = useAuthStore((s) => s.oauth)
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ email: '', password: '' })
  const [error, setError] = useState(() => LOGIN_ERRORS[new URLSearchParams(location.search).get('error')] ?? '')
  const [busy, setBusy] = useState('')

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const goBack = () => navigate(location.state?.from ?? '/', { replace: true })

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy('password')
    try {
      await login(form)
      goBack()
    } catch (err) {
      setError(errorMessage(err))
      setBusy('')
    }
  }

  const oauthLogin = async (provider) => {
    setError('')
    setBusy(provider)
    try {
      await oauth(provider)
      goBack()
    } catch (err) {
      setError(errorMessage(err))
      setBusy('')
    }
  }

  return (
    <AuthLayout title="Sign in" subtitle="Welcome back. Your drives are waiting.">
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Input label="Email" type="email" autoComplete="email" icon={Mail} placeholder="you@example.com" value={form.email} onChange={set('email')} required />
        <Input label="Password" type="password" autoComplete="current-password" icon={Lock} placeholder="••••••••" value={form.password} onChange={set('password')} required />

        {error && (
          <p role="alert" className="border-2 border-ink bg-bau-red px-3 py-2 text-sm font-bold text-white">
            {error}
          </p>
        )}

        <Button type="submit" variant="red" size="lg" className="w-full" icon={ArrowRight} loading={busy === 'password'} disabled={!form.email || !form.password}>
          Sign in
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs font-bold uppercase tracking-widest">
        <span className="h-0.5 flex-1 bg-ink" />
        or continue with
        <span className="h-0.5 flex-1 bg-ink" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {OAUTH_PROVIDERS.map((p) => (
          <Button key={p.id} variant="paper" onClick={() => oauthLogin(p.id)} loading={busy === p.id} disabled={Boolean(busy)}>
            {p.id === 'google' ? <GoogleG /> : <GitBranch className="size-4" aria-hidden="true" />}
            {p.label}
          </Button>
        ))}
      </div>

      <p className="mt-8 text-sm font-medium">
        New here?{' '}
        <Link to="/register" className="font-extrabold uppercase tracking-wide underline decoration-4 underline-offset-4 decoration-bau-yellow hover:decoration-bau-red">
          Request an account
        </Link>
      </p>

      {USE_MOCK && (
        <div className="mt-8 border-2 border-dashed border-ink bg-white/70 p-4">
          <p className="text-xs font-bold uppercase tracking-widest">Demo mode: click to fill</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {DEMO.map(([role, email, password]) => (
              <button
                key={role}
                type="button"
                onClick={() => setForm({ email, password })}
                className="cursor-pointer border-2 border-ink bg-bau-yellow px-3 py-1 text-xs font-bold uppercase tracking-wider hover:bg-white"
              >
                {role}
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthLayout>
  )
}
