import { cn } from '@/lib/utils'
import type { WashState } from '@/types'

interface Props {
  state: WashState
  size?: 'sm' | 'md'
}

const config: Record<WashState, { label: string; className: string; icon: string }> = {
  clean:      { label: 'Clean',      className: 'bg-success-bg text-success border-success-border',   icon: '✓' },
  worn:       { label: 'Worn',       className: 'bg-warning-bg text-warning border-warning-border',   icon: '↺' },
  // U+FE0E keeps ⚠ a text glyph; without it iOS draws a yellow emoji.
  needs_wash: { label: 'Needs wash', className: 'bg-danger-bg text-danger border-danger-border',      icon: '⚠︎' },
}

export default function WashBadge({ state, size = 'md' }: Props) {
  const { label, className, icon } = config[state]
  return (
    <span className={cn(
      'font-body font-medium rounded-full border inline-flex items-center gap-1',
      size === 'sm' ? 'text-[10px] px-2 py-0.5' : 'text-[11px] px-2.5 py-0.5',
      className
    )}>
      <span>{icon}</span>
      {label}
    </span>
  )
}
