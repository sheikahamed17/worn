import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface Option {
  value: string
  label: string
  icon?: ReactNode
}

interface Props {
  options: Option[]
  value: string
  onChange: (value: string) => void
  label: string
}

/** A switch of joined boxes with a heavy border: one of these is always on. */
export default function SegmentedControl({ options, value, onChange, label }: Props) {
  return (
    <div role="group" aria-label={label} className="flex border-2 border-ink divide-x-2 divide-ink">
      {options.map((opt) => (
        <button
          key={opt.value}
          onClick={() => onChange(opt.value)}
          aria-pressed={value === opt.value}
          className={cn(
            'flex-auto h-[50px] px-2 flex items-center justify-center gap-1.5 caps text-[15px] font-semibold whitespace-nowrap transition-colors',
            value === opt.value ? 'bg-ink text-paper' : 'text-ink active:bg-tint'
          )}
        >
          {opt.icon}
          {opt.label}
        </button>
      ))}
    </div>
  )
}
