import { cn } from '@/utils/cn'
import { KIND_STYLE, fileKind } from '@/utils/files'

const SIZES = {
  sm: 'size-10 [&>svg]:size-5',
  md: 'size-12 [&>svg]:size-6',
  lg: 'size-20 [&>svg]:size-10',
}

export default function FileIcon({ item, size = 'md', className }) {
  const { icon: Icon, tone } = KIND_STYLE[fileKind(item)]
  return (
    <span className={cn('grid shrink-0 place-items-center border-2 border-ink', tone, SIZES[size], className)} aria-hidden="true">
      <Icon />
    </span>
  )
}
