import { Link } from 'react-router-dom'
import { Ban } from 'lucide-react'
import Button from '@/components/ui/Button'
import PageHeader from '@/components/ui/PageHeader'

export default function ForbiddenPage() {
  return (
    <>
      <PageHeader title="No access" subtitle="Your role does not include this area." />
      <div className="flex flex-col items-start gap-5 border-2 border-ink bg-bau-red p-8 text-white shadow-hard">
        <Ban className="size-12" aria-hidden="true" />
        <p className="max-w-md text-lg font-bold">Ask an admin to change your role if you need it.</p>
        <Link to="/">
          <Button variant="paper">Back to overview</Button>
        </Link>
      </div>
    </>
  )
}
