import { useState } from 'react'
import { Check, Pencil, Trash2, UserPlus } from 'lucide-react'
import PageHeader from '@/components/ui/PageHeader'
import Card, { CardHeader } from '@/components/ui/Card'
import Badge from '@/components/ui/Badge'
import Button from '@/components/ui/Button'
import { ErrorNotice, Skeleton } from '@/components/ui/Feedback'
import { ConfirmDialog } from '@/components/files/Dialogs'
import UserFormModal from '@/components/users/UserFormModal'
import { useAsync } from '@/hooks/useAsync'
import { errorMessage } from '@/services/api'
import { storageService } from '@/services/storageService'
import { userService } from '@/services/userService'
import { useAuthStore } from '@/store/authStore'
import { useUiStore } from '@/store/uiStore'
import { PERMISSION_LABELS, ROLES, USER_STATUSES } from '@/utils/constants'
import { formatRelative, initials } from '@/utils/format'
import { cn } from '@/utils/cn'
import { TONE_BG } from '@/utils/tones'

function accessLabel(user, total) {
  if (user.storageAccess.includes('*')) return 'All storage'
  if (user.storageAccess.length === 0) return 'None'
  return `${user.storageAccess.length} of ${total}`
}

export default function UsersPage() {
  const me = useAuthStore((s) => s.user)
  const toast = useUiStore((s) => s.pushToast)
  const users = useAsync(() => userService.list(), [])
  const storages = useAsync(() => storageService.list(), [])
  const [modal, setModal] = useState(null) // { type: 'create' } | { type: 'edit' | 'delete', user }

  const list = users.data ?? []
  const volumes = storages.data ?? []

  const save = async (form) => {
    if (modal.type === 'create') {
      await userService.create(form)
      toast({ tone: 'blue', title: 'User created', message: form.email })
    } else {
      await userService.update(modal.user.id, { name: form.name, role: form.role, status: form.status, storageAccess: form.storageAccess })
      toast({ tone: 'blue', title: 'User updated', message: modal.user.email })
    }
    setModal(null)
    users.reload()
  }

  const approve = async (u) => {
    try {
      await userService.update(u.id, { status: 'active', storageAccess: u.storageAccess.length ? u.storageAccess : ['sd-1'] })
      toast({ tone: 'blue', title: 'Account approved', message: `${u.name} can sign in now.` })
      users.reload()
    } catch (err) {
      toast({ tone: 'red', title: 'Could not approve', message: errorMessage(err) })
    }
  }

  const pending = list.filter((u) => u.status === 'pending').length

  return (
    <>
      <PageHeader
        title="Users & roles"
        subtitle={pending ? `${pending} account${pending > 1 ? 's' : ''} waiting for approval.` : 'Control who can see and change what.'}
        actions={<Button variant="red" icon={UserPlus} onClick={() => setModal({ type: 'create' })}>Add user</Button>}
      />

      {users.error && <ErrorNotice error={users.error} onRetry={users.reload} className="mb-6" />}

      <div className="border-2 border-ink bg-white shadow-hard">
        <div className="hidden grid-cols-[1.4fr_110px_110px_120px_120px_150px] gap-4 border-b-2 border-ink bg-ink px-4 py-2.5 text-xs font-bold uppercase tracking-widest text-paper lg:grid">
          <span>User</span><span>Role</span><span>Status</span><span>Storage</span><span>Last seen</span><span className="text-right">Actions</span>
        </div>
        <ul className="divide-y-2 divide-ink">
          {users.loading && !users.data && Array.from({ length: 4 }, (_, i) => <li key={i} className="p-4"><Skeleton className="h-12" /></li>)}
          {list.map((u) => {
            const role = ROLES[u.role]
            const status = USER_STATUSES[u.status]
            const self = u.id === me.id
            return (
              <li key={u.id} className="grid items-center gap-3 px-4 py-3 lg:grid-cols-[1.4fr_110px_110px_120px_120px_150px] lg:gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cn('grid size-11 shrink-0 place-items-center border-2 border-ink font-extrabold', TONE_BG[role.tone])}>{initials(u.name)}</span>
                  <div className="min-w-0">
                    <p className="truncate font-bold">{u.name}{self && <span className="ml-2 text-xs font-bold uppercase text-ink/50">you</span>}</p>
                    <p className="truncate text-sm text-ink/60">{u.email}</p>
                  </div>
                </div>
                <div><Badge tone={role.tone}>{role.label}</Badge></div>
                <div><Badge tone={status.tone}>{status.label}</Badge></div>
                <p className="text-sm font-medium"><span className="lg:hidden text-ink/50">Storage: </span>{accessLabel(u, volumes.length)}</p>
                <p className="text-sm font-medium text-ink/70">{u.lastLogin ? formatRelative(u.lastLogin) : 'Never'}</p>
                <div className="flex flex-wrap gap-1.5 lg:justify-end">
                  {u.status === 'pending' && (
                    <Button size="sm" variant="blue" icon={Check} onClick={() => approve(u)}>Approve</Button>
                  )}
                  <Button size="icon" className="size-9" aria-label={`Edit ${u.name}`} icon={Pencil} onClick={() => setModal({ type: 'edit', user: u })} />
                  <Button size="icon" className="size-9" variant="red" aria-label={`Delete ${u.name}`} icon={Trash2} disabled={self} onClick={() => setModal({ type: 'delete', user: u })} />
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      {/* role matrix */}
      <Card className="mt-10">
        <CardHeader title="What each role can do" tone="yellow" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="px-4 py-3 text-xs font-bold uppercase tracking-widest">Permission</th>
                {Object.entries(ROLES).map(([id, r]) => (
                  <th key={id} scope="col" className="w-28 px-2 py-3 text-center"><Badge tone={r.tone}>{r.label}</Badge></th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-ink/15">
              {Object.entries(PERMISSION_LABELS).map(([perm, label]) => (
                <tr key={perm}>
                  <th scope="row" className="px-4 py-3 text-sm font-medium">{label}</th>
                  {Object.entries(ROLES).map(([id, r]) => (
                    <td key={id} className="px-2 py-3 text-center">
                      {r.permissions.includes(perm)
                        ? <Check className="mx-auto size-5 text-bau-blue" aria-label="Allowed" strokeWidth={3} />
                        : <span className="font-bold text-ink/30" aria-label="Not allowed">--</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {(modal?.type === 'create' || modal?.type === 'edit') && (
        <UserFormModal key={modal.user?.id ?? 'new'} user={modal.user} storages={volumes} onSubmit={save} onClose={() => setModal(null)} />
      )}

      {modal?.type === 'delete' && (
        <ConfirmDialog
          open
          title="Delete user"
          confirmLabel="Delete user"
          message={`Delete ${modal.user.name} (${modal.user.email})? Their files stay on the drives.`}
          onClose={() => setModal(null)}
          onConfirm={async () => {
            await userService.remove(modal.user.id)
            toast({ tone: 'yellow', title: 'User deleted', message: modal.user.email })
            setModal(null)
            users.reload()
          }}
        />
      )}
    </>
  )
}
