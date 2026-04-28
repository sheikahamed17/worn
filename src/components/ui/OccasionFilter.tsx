import { cn } from '@/lib/utils'
import type { Occasion } from '@/types'

type Value = Occasion | 'all'

const pills: { value: Value; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'work', label: 'Work' },
  { value: 'casual', label: 'Casual' },
  { value: 'formal', label: 'Formal' },
  { value: 'gym', label: 'Gym' },
]

interface Props {
  value: Value
  onChange: (v: Value) => void
}

export default function OccasionFilter({ value, onChange }: Props) {
  return (
    <div className="flex gap-2 px-5 pb-4 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {pills.map((p) => (
        <button
          key={p.value}
          onClick={() => onChange(p.value)}
          className={cn(
            'font-body font-medium text-[12px] px-4 py-1.5 rounded-full border flex-shrink-0 transition-colors',
            value === p.value
              ? 'border-accent text-accent bg-accent-bg'
              : 'border-border bg-surface text-text2'
          )}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}
