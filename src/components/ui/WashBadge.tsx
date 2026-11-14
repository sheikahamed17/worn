import { cn } from '@/lib/utils'
import { TubIcon } from './icons'
import type { WashState } from '@/types'

interface Props {
  state: WashState
  className?: string
}

const LABELS: Record<WashState, string> = {
  clean: 'Clean',
  worn: 'Worn',
  needs_wash: 'Needs wash',
}

/** Wash state as a care label says it: the tub symbol and a word. Only "Needs wash" is red. */
export default function WashBadge({ state, className }: Props) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 caps text-[14px] whitespace-nowrap',
        state === 'needs_wash' ? 'text-red font-semibold' : 'text-ink2',
        className
      )}
    >
      <TubIcon state={state} />
      {LABELS[state]}
    </span>
  )
}
