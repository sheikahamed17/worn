import { cn } from '@/lib/utils'
import type { Occasion } from '@/types'

type Value = Occasion | 'all'

const tabs: { value: Value; label: string }[] = [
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
    <div role="group" aria-label="Occasion" className="flex mx-5 border border-ink divide-x divide-ink">
      {tabs.map((t) => (
        <button
          key={t.value}
          onClick={() => onChange(t.value)}
          aria-pressed={value === t.value}
          className={cn(
            'flex-1 h-11 caps text-[15px] transition-colors',
            value === t.value ? 'bg-ink text-paper font-semibold' : 'text-ink active:bg-tint'
          )}
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}
