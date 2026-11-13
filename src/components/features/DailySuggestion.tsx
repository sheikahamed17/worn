import { motion } from 'framer-motion'
import type { DailySuggestion as DS, Occasion } from '@/types'
import Skeleton from '@/components/ui/Skeleton'

/** Why there is no suggestion: decided by the screen, which knows the outfits and filters. */
export type SuggestionEmptyReason = 'no-outfits' | 'all-in-wash' | 'no-occasion' | 'unavailable'

interface Props {
  suggestion: DS | null
  isLoading: boolean
  emptyReason: SuggestionEmptyReason
  occasion: Occasion | 'all'
  onWear: () => void
  onSkip: () => void
  /** The empty card's "Try again": the screen knows whether weather or the pick failed. */
  onRetry: () => void
}

function emptyCopy(reason: SuggestionEmptyReason, occasion: Occasion | 'all'): { title: string; body: string } {
  const label = occasion.charAt(0).toUpperCase() + occasion.slice(1)
  switch (reason) {
    case 'no-outfits':
      return { title: 'No suggestion available', body: 'Add outfits to get daily suggestions.' }
    case 'all-in-wash':
      return { title: 'Nothing clean to suggest', body: "Every outfit has something that needs washing. Mark items clean once they're washed." }
    case 'no-occasion':
      return { title: `No ${label} outfits ready`, body: `None of your clean outfits are tagged ${occasion}. Try All, or build one.` }
    case 'unavailable':
      return { title: 'No suggestion available', body: "Couldn't pick an outfit just now." }
  }
}

export default function DailySuggestion({ suggestion, isLoading, emptyReason, occasion, onWear, onSkip, onRetry }: Props) {
  if (isLoading) {
    return (
      <div className="mx-5 mb-5 bg-surface border border-border rounded-[20px] p-[18px]">
        <div className="flex gap-4 mb-3.5">
          <div className="flex flex-col w-14 gap-[-12px] flex-shrink-0">
            <Skeleton className="w-[52px] h-[52px] rounded-lg mb-[-12px]" />
            <Skeleton className="w-[52px] h-[52px] rounded-lg mb-[-12px]" />
            <Skeleton className="w-[52px] h-[52px] rounded-lg" />
          </div>
          <div className="flex-1 space-y-2">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        </div>
        <div className="flex gap-2.5">
          <Skeleton className="h-11 flex-1" />
          <Skeleton className="h-11 flex-1" />
        </div>
      </div>
    )
  }

  if (!suggestion) {
    const { title, body } = emptyCopy(emptyReason, occasion)
    return (
      <div className="mx-5 mb-5 bg-surface border border-border rounded-[20px] p-[18px] text-center">
        <p className="font-display font-light text-text1 text-xl mb-2">{title}</p>
        <p className="font-body text-text2 text-[13px]">{body}</p>
        {emptyReason === 'unavailable' && (
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={onRetry}
            className="mt-4 h-11 px-6 bg-transparent border border-border text-text1 font-body font-medium text-[13px] rounded-[10px]"
          >
            Try again
          </motion.button>
        )}
      </div>
    )
  }

  const { outfit, reasoning } = suggestion
  const imgs = (outfit.items ?? []).slice(0, 3).map((i) => i.image_url).filter(Boolean)

  return (
    <motion.div
      className="mx-5 mb-5 bg-surface border border-border rounded-[20px] p-[18px]"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="flex gap-4 mb-3.5">
        <div className="flex flex-col relative w-14 flex-shrink-0">
          {imgs.length ? imgs.map((url, i) => (
            <img
              key={i}
              src={url!}
              alt=""
              className={`w-[52px] h-[52px] rounded-lg border-[1.5px] border-bg object-cover ${i > 0 ? '-mt-3' : ''}`}
            />
          )) : (
            <div className="w-[52px] h-[52px] bg-surface2 rounded-lg" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-display font-light text-text1 text-[22px] leading-tight mb-1">{outfit.name}</p>
          <p className="font-body text-text2 text-[12px] mb-2">
            {(outfit.items ?? []).map((i) => i.name).join(' · ')}
          </p>
          {reasoning && (
            <p className="font-body italic text-[13px] text-text2 border-l-2 border-accent/25 pl-3 leading-[1.5]">
              {reasoning}
            </p>
          )}
        </div>
      </div>
      <div className="flex gap-2.5 mt-3.5">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onWear}
          className="flex-1 h-11 bg-accent text-bg font-body font-medium text-[13px] rounded-[10px] flex items-center justify-center"
        >
          Wearing this
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onSkip}
          className="flex-1 h-11 bg-transparent border border-border text-text1 font-body font-medium text-[13px] rounded-[10px] flex items-center justify-center"
        >
          Show another
        </motion.button>
      </div>
    </motion.div>
  )
}
