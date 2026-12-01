import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleCheck, Lock, Mail, UserRound } from 'lucide-react'
import AuthLayout from '@/components/layout/AuthLayout'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { authService } from '@/services/authService'
import { errorMessage } from '@/services/api'

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState('')

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const tooShort = form.password.length > 0 && form.password.length < 8

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const res = await authService.register(form)
      setDone(res.message)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <AuthLayout title="Request sent">
        <div className="space-y-6 border-2 border-ink bg-white p-6 shadow-hard">
          <CircleCheck className="size-10 text-bau-blue" aria-hidden="true" />
          <p className="text-lg font-medium">{done}</p>
          <Link to="/login">
            <Button variant="blue" className="w-full">
              Back to sign in
            </Button>
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Request access" subtitle="New accounts start as viewers and need an admin's approval.">
      <form onSubmit={submit} className="space-y-5" noValidate>
        <Input label="Name" autoComplete="name" icon={UserRound} value={form.name} onChange={set('name')} required />
        <Input label="Email" type="email" autoComplete="email" icon={Mail} value={form.email} onChange={set('email')} required />
        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          icon={Lock}
          hint="At least 8 characters."
          error={tooShort ? 'Password is too short' : undefined}
          value={form.password}
          onChange={set('password')}
          required
        />

        {error && (
          <p role="alert" className="border-2 border-ink bg-bau-red px-3 py-2 text-sm font-bold text-white">
            {error}
          </p>
        )}

        <Button type="submit" variant="blue" size="lg" className="w-full" loading={busy} disabled={!form.name || !form.email || form.password.length < 8}>
          Send request
        </Button>
      </form>

      <p className="mt-8 text-sm font-medium">
        Already approved?{' '}
        <Link to="/login" className="font-extrabold uppercase tracking-wide underline decoration-4 underline-offset-4 decoration-bau-yellow hover:decoration-bau-red">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
