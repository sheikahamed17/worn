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

  const stepButton = 'w-[52px] h-[52px] border-2 border-ink text-[26px] leading-none flex items-center justify-center active:bg-tint'

  return (
    <>
      <p className="display text-[30px]">Set the weather</p>
      <p className="text-ink2 mt-2 mb-6">
        {isManual
          ? 'Using the reading you set for today.'
          : `Read automatically${current?.city ? ` for ${current.city}` : ''}. Change it if it looks wrong.`}
      </p>

      <span className="field-label mb-2">Temperature</span>
      <div className="flex items-center gap-4 mb-6">
        <button onClick={() => step(-1)} aria-label="Lower the temperature" className={stepButton}>−</button>
        <span className="display text-[46px] tabular-nums flex-1 text-center">{temp}°C</span>
        <button onClick={() => step(1)} aria-label="Raise the temperature" className={stepButton}>+</button>
      </div>

      <span className="field-label mb-2">Conditions</span>
      <div role="group" aria-label="Conditions" className="flex flex-wrap gap-2 mb-7">
        {CONDITIONS.map((c) => (
          <button
            key={c}
            onClick={() => setCondition(c)}
            aria-pressed={condition === c}
            className={cn(
              'h-11 px-3 border border-ink caps text-[15px]',
              condition === c ? 'bg-ink text-paper font-semibold' : 'active:bg-tint'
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
        className="btn btn-solid w-full"
      >
        Use this
      </button>

      {isManual && (
        <button
          onClick={() => {
            onSave(null)
            onClose()
          }}
          className="btn w-full mt-2"
        >
          Back to automatic
        </button>
      )}
    </>
  )
}
