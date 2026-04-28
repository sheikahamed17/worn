import { cn } from '@/lib/utils'

interface Props {
  label: string
  active?: boolean
  onClick?: () => void
}

export default function TagPill({ label, active, onClick }: Props) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'font-body font-medium text-xs px-3 py-1 rounded-full border transition-colors',
        active
          ? 'border-accent text-accent bg-accent-bg'
          : 'bg-surface2 border-border text-text2'
      )}
    >
      {label}
    </button>
  )
}
