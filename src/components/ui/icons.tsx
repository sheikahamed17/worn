import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { WashState } from '@/types'

interface IconProps {
  className?: string
}

/** Every icon is drawn on a 24px grid in one stroke weight, and takes its colour from the text around it. */
function Svg({ className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('w-5 h-5 flex-shrink-0', className)}
    >
      {children}
    </svg>
  )
}

const TUB = (
  <>
    <path d="M3 8l2 11h14l2-11" />
    <path d="M3 8c2-2 4 2 6 0s4 2 6 0 4 2 6 0" />
  </>
)

/** The laundry tub from a care label: empty when clean, one mark when worn, two bars when it needs washing. */
export function TubIcon({ state, className }: IconProps & { state: WashState }) {
  return (
    <Svg className={className}>
      {TUB}
      {state === 'worn' && <path d="M12 12v4" />}
      {state === 'needs_wash' && <path d="M9 12h6M8.5 15.5h7" />}
    </Svg>
  )
}

export const PlusIcon = (p: IconProps) => <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>
export const BackIcon = (p: IconProps) => <Svg {...p}><path d="M15 5l-7 7 7 7" /></Svg>
export const ChevronDownIcon = (p: IconProps) => <Svg {...p}><path d="M6 9l6 6 6-6" /></Svg>
export const CloseIcon = (p: IconProps) => <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>
export const CheckIcon = (p: IconProps) => <Svg {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></Svg>
export const SearchIcon = (p: IconProps) => <Svg {...p}><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></Svg>
export const CameraIcon = (p: IconProps) => <Svg {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></Svg>
export const LinkIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7" />
    <path d="M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7" />
  </Svg>
)
export const DotsIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="5" cy="12" r="1.1" fill="currentColor" />
    <circle cx="12" cy="12" r="1.1" fill="currentColor" />
    <circle cx="19" cy="12" r="1.1" fill="currentColor" />
  </Svg>
)
export const StarIcon = ({ className, filled }: IconProps & { filled?: boolean }) => (
  <Svg className={className}>
    <path
      d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </Svg>
)
