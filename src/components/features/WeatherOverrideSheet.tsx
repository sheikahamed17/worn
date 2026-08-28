import { useState } from 'react'
import BottomSheet from '@/components/ui/BottomSheet'
import { CONDITIONS } from '@/lib/weather'
import { cn } from '@/lib/utils'
import type { WeatherSnapshot } from '@/types'

const MIN_TEMP = -20
const MAX_TEMP = 55

interface Props {
  isOpen: boolean
  onClose: () => void
  current?: WeatherSnapshot
  isManual: boolean
  /** null clears the override and returns to the automatic reading. */
  onSave: (snapshot: WeatherSnapshot | null) => void
}

export default function WeatherOverrideSheet({ isOpen, onClose, current, isManual, onSave }: Props) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <WeatherForm current={current} isManual={isManual} onSave={onSave} onClose={onClose} />
    </BottomSheet>
  )
}

/**
 * Split out deliberately: BottomSheet only renders its children while open, so
 * this unmounts on close and its useState initialisers re-run against the
 * current reading on every open. That is what keeps the form in sync without
 * an effect that writes state (react-hooks/set-state-in-effect).
 */
function WeatherForm({
  current,
  isManual,
  onSave,
  onClose,
}: Omit<Props, 'isOpen'>) {
  const [temp, setTemp] = useState(current?.temp ?? 30)
  const [condition, setCondition] = useState<string>(current?.description ?? 'Clear')

  const step = (by: number) => setTemp((t) => Math.min(MAX_TEMP, Math.max(MIN_TEMP, t + by)))

  return (
    <>
      <p className="font-display font-light text-[20px] text-text1 mb-1">Set the weather</p>
      <p className="font-body text-[13px] text-text2 mb-5">
        {isManual
          ? 'Using your manual reading for today.'
          : `Automatic${current?.city ? ` for ${current.city}` : ''}. Override it if it looks wrong.`}
      </p>

      <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-2.5">Temperature</p>
      <div className="flex items-center justify-center gap-6 mb-6">
        <button
          onClick={() => step(-1)}
          aria-label="Decrease temperature"
          className="w-12 h-12 rounded-full bg-surface2 border border-border text-text1 font-body text-[22px] leading-none flex items-center justify-center active:bg-surface"
        >
          −
        </button>
        <span className="font-display font-light text-[38px] text-text1 tabular-nums min-w-[92px] text-center">
          {temp}°C
        </span>
        <button
          onClick={() => step(1)}
          aria-label="Increase temperature"
          className="w-12 h-12 rounded-full bg-surface2 border border-border text-text1 font-body text-[22px] leading-none flex items-center justify-center active:bg-surface"
        >
          +
        </button>
      </div>

      <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-2.5">Conditions</p>
      <div className="flex flex-wrap gap-2 mb-7">
        {CONDITIONS.map((c) => (
          <button
            key={c}
            onClick={() => setCondition(c)}
            className={cn(
              'font-body font-medium text-[12px] px-3.5 py-1.5 rounded-full border transition-colors',
              condition === c ? 'border-accent text-accent bg-accent-bg' : 'border-border bg-surface text-text2'
            )}
          >
            {c}
          </button>
        ))}
      </div>

      <button
        onClick={() => {
          onSave({ temp, description: condition, city: current?.city ?? 'your area' })
          onClose()
        }}
        className="w-full h-12 bg-accent text-bg font-body font-medium text-[15px] rounded-xl mb-2.5 active:opacity-90"
      >
        Use this
      </button>

      {isManual && (
        <button
          onClick={() => {
            onSave(null)
            onClose()
          }}
          className="w-full h-12 bg-surface2 border border-border text-text2 font-body font-medium text-[15px] rounded-xl"
        >
          Back to automatic
        </button>
      )}
    </>
  )
}
