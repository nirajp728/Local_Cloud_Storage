import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Input, { Select } from '@/components/ui/Input'
import { errorMessage } from '@/services/api'
import { ROLES, USER_STATUSES } from '@/utils/constants'
import { cn } from '@/utils/cn'
import { TONE_BG } from '@/utils/tones'

/**
 * Create or edit a user. Mount it fresh for each use (pass a `key`),
 * so its form state always starts from the given user.
 */
export default function UserFormModal({ user, storages, onSubmit, onClose }) {
  const editing = Boolean(user)
  const [form, setForm] = useState({
    name: user?.name ?? '',
    email: user?.email ?? '',
    password: '',
    role: user?.role ?? 'viewer',
    status: user?.status ?? 'active',
    storageAccess: user?.storageAccess ?? [],
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const all = form.storageAccess.includes('*')
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))

  const toggleStorage = (id) =>
    setForm((f) => ({
      ...f,
      storageAccess: f.storageAccess.includes(id) ? f.storageAccess.filter((x) => x !== id) : [...f.storageAccess.filter((x) => x !== '*'), id],
    }))

  const valid = form.name.trim() && form.email.trim() && (editing || form.password.length >= 8)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit(form)
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal
      open
      wide
      title={editing ? `Edit ${user.name}` : 'Add user'}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="blue" type="submit" form="user-form" loading={busy} disabled={!valid}>
            {editing ? 'Save changes' : 'Create user'}
          </Button>
        </>
      }
    >
      <form id="user-form" onSubmit={submit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" value={form.name} onChange={set('name')} required />
          <Input label="Email" type="email" value={form.email} onChange={set('email')} disabled={editing} required />
        </div>

        {!editing && <Input label="Temporary password" type="password" hint="At least 8 characters." value={form.password} onChange={set('password')} required />}

        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-widest">Role</legend>
          <div className="grid gap-3 sm:grid-cols-3">
            {Object.entries(ROLES).map(([id, r]) => (
              <label
                key={id}
                className={cn('cursor-pointer border-2 border-ink p-3 transition-colors has-[:focus-visible]:outline-4 has-[:focus-visible]:outline-bau-blue', form.role === id ? TONE_BG[r.tone] : 'bg-white hover:bg-paper-deep')}
              >
                <input type="radio" name="role" value={id} checked={form.role === id} onChange={set('role')} className="sr-only" />
                <span className="block text-sm font-extrabold uppercase">{r.label}</span>
                <span className="mt-1 block text-xs font-medium opacity-90">{r.description}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {editing && (
          <Select label="Status" value={form.status} onChange={set('status')}>
            {Object.entries(USER_STATUSES).map(([id, s]) => (
              <option key={id} value={id}>{s.label}</option>
            ))}
          </Select>
        )}

        <fieldset>
          <legend className="mb-2 text-xs font-bold uppercase tracking-widest">Storage access</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center gap-3 border-2 border-ink bg-bau-yellow px-3 py-2 text-sm font-bold uppercase sm:col-span-2">
              <input type="checkbox" className="size-4 accent-black" checked={all} onChange={() => setForm((f) => ({ ...f, storageAccess: all ? [] : ['*'] }))} />
              All storage, including future drives
            </label>
            {storages.map((s) => (
              <label key={s.id} className={cn('flex cursor-pointer items-center gap-3 border-2 border-ink bg-white px-3 py-2 text-sm font-medium', all && 'opacity-50')}>
                <input type="checkbox" className="size-4 accent-black" disabled={all} checked={all || form.storageAccess.includes(s.id)} onChange={() => toggleStorage(s.id)} />
                {s.label}
                <span className="ml-auto text-xs text-ink/50">{s.model.split(',')[0]}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && <p role="alert" className="border-2 border-ink bg-bau-red px-3 py-2 text-sm font-bold text-white">{error}</p>}
      </form>
    </Modal>
  )
}
