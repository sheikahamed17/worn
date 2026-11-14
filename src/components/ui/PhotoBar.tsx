import { BackIcon, DotsIcon } from './icons'

interface Props {
  onBack: () => void
  onActions?: () => void
  /** Names the menu for screen readers: "Item actions", "Outfit actions". */
  actionsLabel?: string
}

/**
 * Back and menu over a lead photo. Each sits on its own square of label white, so it
 * reads on any photograph or swatch without a blur or a shadow.
 */
export default function PhotoBar({ onBack, onActions, actionsLabel }: Props) {
  return (
    <div className="absolute top-0 inset-x-0 z-10 flex justify-between pointer-events-none">
      <button onClick={onBack} aria-label="Back" className="pointer-events-auto w-12 h-12 bg-paper flex items-center justify-center">
        <BackIcon className="w-6 h-6" />
      </button>
      {onActions && (
        <button onClick={onActions} aria-label={actionsLabel} className="pointer-events-auto w-12 h-12 bg-paper flex items-center justify-center">
          <DotsIcon className="w-6 h-6" />
        </button>
      )}
    </div>
  )
}
