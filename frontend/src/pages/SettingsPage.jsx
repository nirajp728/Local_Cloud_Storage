import { useState } from 'react'
import { KeyRound, LogOut, ShieldCheck } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Card, { CardHeader } from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { authService } from '@/services/authService'
import { errorMessage } from '@/services/api'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { API_URL, APP_NAME, PERMISSION_LABELS, ROLES, USE_MOCK } from '@/utils/constants'
import { formatRelative, initials } from '@/utils/format'
import { cn } from '@/utils/cn'
import { TONE_BG } from '@/utils/tones'

function PasswordForm() {
  const toast = useUiStore((s) => s.pushToast)
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const mismatch = form.confirm && form.next !== form.confirm

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await authService.changePassword({ current: form.current, next: form.next })
      toast({ tone: 'blue', title: 'Password changed' })
      setForm({ current: '', next: '', confirm: '' })
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4 p-5">
      <Input label="Current password" type="password" autoComplete="current-password" value={form.current} onChange={set('current')} />
      <Input label="New password" type="password" autoComplete="new-password" hint="At least 8 characters." value={form.next} onChange={set('next')} />
      <Input label="Repeat new password" type="password" autoComplete="new-password" error={mismatch ? 'Passwords do not match' : undefined} value={form.confirm} onChange={set('confirm')} />
      {error && <p role="alert" className="text-sm font-bold text-bau-red">{error}</p>}
      <Button type="submit" variant="blue" icon={KeyRound} loading={busy} disabled={!form.current || form.next.length < 8 || form.next !== form.confirm}>
        Change password
      </Button>
    </form>
  )
}

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const role = ROLES[user.role]

  return (
    <>
      <PageHeader title="Settings" subtitle="Your account and this installation." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Profile" tone={role.tone} icon={ShieldCheck} />
          <div className="space-y-5 p-5">
            <div className="flex items-center gap-4">
              <span className={cn('grid size-16 place-items-center border-2 border-ink text-2xl font-extrabold', TONE_BG[role.tone])}>{initials(user.name)}</span>
              <div className="min-w-0">
                <p className="truncate text-2xl font-extrabold uppercase leading-none">{user.name}</p>
                <p className="mt-1 truncate text-base text-ink/70">{user.email}</p>
                <div className="mt-2"><Badge tone={role.tone}>{role.label}</Badge></div>
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-widest">Your permissions</p>
              <ul className="space-y-1.5 text-sm font-medium">
                {user.permissions.map((p) => (
                  <li key={p} className="flex items-center gap-2"><span className="size-2.5 shrink-0 bg-bau-blue" aria-hidden="true" />{PERMISSION_LABELS[p] ?? p}</li>
                ))}
              </ul>
            </div>
            <p className="border-t-2 border-ink pt-4 text-sm font-medium text-ink/70">
              Storage access: {user.storageAccess.includes('*') ? 'all drives' : user.storageAccess.join(', ') || 'none yet'}.
              {user.lastLogin && ` Last sign-in ${formatRelative(user.lastLogin)}.`}
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Password" tone="yellow" icon={KeyRound} />
          <PasswordForm />
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="This installation" tone="ink" />
          <dl className="grid gap-4 p-5 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs font-bold uppercase tracking-widest text-ink/60">App</dt>
              <dd className="mt-1 text-lg font-extrabold">{APP_NAME} frontend 0.1</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-widest text-ink/60">Data source</dt>
              <dd className="mt-1 text-lg font-extrabold">{USE_MOCK ? 'Built-in demo data' : 'Live backend'}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-widest text-ink/60">API base</dt>
              <dd className="mt-1 break-all font-mono text-sm font-bold">{USE_MOCK ? '(mock adapter)' : API_URL}</dd>
            </div>
          </dl>
          {USE_MOCK && (
            <p className="border-t-2 border-ink bg-bau-yellow/40 px-5 py-3 text-sm font-medium">
              Demo mode: changes are stored in this browser only. Set <code className="font-mono font-bold">VITE_USE_MOCK=false</code> to talk to the real backend.
            </p>
          )}
        </Card>
      </div>

      <div className="mt-8">
        <Button variant="red" icon={LogOut} onClick={logout}>Sign out</Button>
      </div>
    </>
  )
}
