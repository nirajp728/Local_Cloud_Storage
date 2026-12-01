import { Link } from 'react-router-dom'
import Button from '@/components/ui/Button'
import { Triangle } from '@/components/ui/Shapes'

export default function NotFoundPage({ standalone = false }) {
  return (
    <div className={standalone ? 'grid min-h-screen place-items-center bg-paper p-6' : 'py-10'}>
      <div className="max-w-xl space-y-6">
        <div className="flex items-end gap-3" aria-hidden="true">
          <span className="text-8xl font-extrabold leading-none sm:text-9xl">4</span>
          <span className="size-20 rounded-full border-2 border-ink bg-bau-red sm:size-24" />
          <Triangle className="h-20 w-20 bg-bau-blue sm:h-24 sm:w-24" />
        </div>
        <h1 className="text-3xl">Page not found</h1>
        <p className="text-base font-medium text-ink/70">That address does not lead anywhere on this drive.</p>
        <Link to="/">
          <Button variant="yellow">Back to overview</Button>
        </Link>
      </div>
    </div>
  )
}
