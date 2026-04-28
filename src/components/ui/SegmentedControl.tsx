import { cn } from '@/lib/utils'

interface Option {
  value: string
  label: string
  icon?: string
}

interface Props {
  options: Option[]
  value: string
  onChange: (value: string) => void
}

export default function SegmentedControl({ options, value, onChange }: Props) {
  return (
    <div className="flex gap-1.5 bg-surface2 rounded-xl p-1">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          className={cn(
            'flex-1 h-10 rounded-lg font-body font-medium text-[13px] flex items-center justify-center gap-1.5 transition-colors',
            value === opt.value
              ? 'bg-accent-bg text-accent border border-accent/30'
              : 'text-text2'
          )}
        >
          {opt.icon && <span>{opt.icon}</span>}
          {opt.label}
        </button>
      ))}
    </div>
  )
}
