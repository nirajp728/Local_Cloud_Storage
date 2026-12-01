import { useState } from 'react'
import Modal from '@/components/ui/Modal'
import Button from '@/components/ui/Button'
import Input from '@/components/ui/Input'
import { errorMessage } from '@/services/api'

/** Used for both "new folder" and "rename". */
export function NameDialog({ open, title, label = 'Name', initial = '', submitLabel, onSubmit, onClose }) {
  // The parent mounts a fresh dialog per use (via `key`), so state starts clean.
  const [name, setName] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await onSubmit(name.trim())
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="blue" type="submit" form="name-form" loading={busy} disabled={!name.trim() || name.trim() === initial}>
            {submitLabel}
          </Button>
        </>
      }
    >
      <form id="name-form" onSubmit={submit}>
        <Input label={label} value={name} onChange={(e) => setName(e.target.value)} error={error} autoFocus maxLength={120} />
      </form>
    </Modal>
  )
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', tone = 'red', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const confirm = async () => {
    setBusy(true)
    setError('')
    try {
      await onConfirm()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title={title}
      tone={tone}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant={tone} onClick={confirm} loading={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-base font-medium">{message}</p>
      {error && <p role="alert" className="mt-3 text-sm font-bold text-bau-red">{error}</p>}
    </Modal>
  )
}
