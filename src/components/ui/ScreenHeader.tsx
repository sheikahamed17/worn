import type { ReactNode } from 'react'
import { BackIcon } from './icons'

interface Props {
  title: string
  /** One plain line under the title: a count, or what the screen is for. */
  sub?: ReactNode
  /** Shown only on screens reached from another screen. */
  onBack?: () => void
  /** A text action on the title's right, such as a link to a related screen. */
  action?: ReactNode
}

/** The top of a screen that has no lead photo: the serif title, with back above it when needed. */
export default function ScreenHeader({ title, sub, onBack, action }: Props) {
  return (
    <header className="px-5 pt-4 pb-5">
      {onBack && (
        <button onClick={onBack} aria-label="Back" className="w-11 h-11 -ml-3 flex items-center justify-center">
          <BackIcon className="w-6 h-6" />
        </button>
      )}
      <div className="flex items-end justify-between gap-4">
        <h1 className="display text-[46px] min-w-0">{title}</h1>
        {action && <div className="flex-shrink-0 pb-1">{action}</div>}
      </div>
      {sub && <p className="text-[16px] text-ink2 mt-2">{sub}</p>}
    </header>
  )
}
