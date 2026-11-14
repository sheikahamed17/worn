import { motion } from 'framer-motion'
import type { DailySuggestion as DS, Item, Occasion, Outfit } from '@/types'
import ItemPhoto from '@/components/ui/ItemPhoto'
import Skeleton from '@/components/ui/Skeleton'
import Stitch from '@/components/ui/Stitch'
import WashBadge from '@/components/ui/WashBadge'

/** Why there is no suggestion: decided by the screen, which knows the wardrobe and filters. */
export type SuggestionEmptyReason = 'no-items' | 'no-outfits' | 'all-in-wash' | 'no-occasion' | 'unavailable'

interface Props {
  suggestion: DS | null
  /** The outfit already logged today. While set, it is shown instead of a new pick. */
  wearingToday: Outfit | null
  isLoading: boolean
  isLogging: boolean
  emptyReason: SuggestionEmptyReason
  occasion: Occasion | 'all'
  onWear: () => void
  onSkip: () => void
  onPickAgain: () => void
  /** The empty state's one way forward; the screen knows where each reason leads. */
  onEmptyAction: () => void
  onOpenItem: (item: Item) => void
}

function emptyCopy(reason: SuggestionEmptyReason, occasion: Occasion | 'all'): { title: string; body: string; action: string } {
  switch (reason) {
    case 'no-items':
      return { title: 'Start with your clothes', body: 'Add what you own from a product link, a photo, or by hand.', action: 'Add an item' }
    case 'no-outfits':
      return { title: 'No outfits yet', body: 'Put two or more items together and Worn will pick one for you each morning.', action: 'Build an outfit' }
    case 'all-in-wash':
      return { title: 'Nothing clean to wear', body: 'Every outfit has something that needs washing. Mark items clean once they are washed.', action: 'See what needs washing' }
    case 'no-occasion':
      return { title: `Nothing clean for ${occasion}`, body: `None of your clean outfits are tagged ${occasion}.`, action: 'Show all occasions' }
    case 'unavailable':
      return { title: "Couldn't pick an outfit", body: 'The weather or the AI did not answer. Your outfits are still under Outfits.', action: 'Try again' }
  }
}

/** The outfit's lead photograph: its first item that has one, or the first item's colour. */
function leadItem(outfit: Outfit): Item | undefined {
  const items = outfit.items ?? []
  return items.find((i) => i.image_url) ?? items[0]
}

export default function DailySuggestion({
  suggestion, wearingToday, isLoading, isLogging, emptyReason, occasion,
  onWear, onSkip, onPickAgain, onEmptyAction, onOpenItem,
}: Props) {
  const outfit = wearingToday ?? suggestion?.outfit

  if (!outfit && isLoading) {
    return (
      <div>
        <Skeleton className="w-full h-[340px]" />
        <div className="px-5 pt-12">
          <Skeleton className="h-12 w-4/5 mb-3" />
          <Skeleton className="h-5 w-full mb-2" />
          <Skeleton className="h-5 w-2/3 mb-5" />
          <Skeleton className="h-[52px] w-full" />
        </div>
      </div>
    )
  }

  if (!outfit) {
    const { title, body, action } = emptyCopy(emptyReason, occasion)
    return (
      <div className="px-5 pt-8 pb-2 border-t-2 border-ink lg:px-10">
        <p className="display text-[46px]">{title}</p>
        <p className="text-[18px] text-ink2 mt-4 max-w-[34ch]">{body}</p>
        <button onClick={onEmptyAction} className="btn btn-solid mt-6">{action}</button>
      </div>
    )
  }

  const lead = leadItem(outfit)
  const items = outfit.items ?? []

  return (
    <motion.div
      key={outfit.id}
      className="lg:grid lg:grid-cols-2 lg:items-start"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
    >
      {/* Desktop: the photograph holds the left half while the label scrolls beside it. */}
      <div className="lg:sticky lg:top-0">
        <ItemPhoto src={lead?.image_url} colors={lead?.color} alt="" className="w-full h-[340px] lg:h-[calc(100vh-86px)]" />
        <Stitch />
      </div>

      <div className="px-5 pt-5 lg:px-10 lg:pt-8">
        <h1 className="display text-[52px]">{outfit.name}</h1>

        {wearingToday ? (
          <>
            <p className="text-[18px] mt-3">You're wearing this today.</p>
            <button onClick={onPickAgain} className="btn w-full mt-5">Pick something else</button>
          </>
        ) : (
          <>
            {suggestion?.reasoning && <p className="text-[18px] mt-3 max-w-[36ch]">{suggestion.reasoning}</p>}
            <div className="grid grid-cols-[1.4fr_1fr] gap-2 mt-5">
              <button onClick={onWear} disabled={isLogging} className="btn btn-solid px-2">
                {isLogging ? 'Logging…' : 'Wearing this'}
              </button>
              <button onClick={onSkip} disabled={isLoading} className="btn px-2">
                {isLoading ? 'Picking…' : 'Another'}
              </button>
            </div>
          </>
        )}

        <ul className="mt-6 border-t-2 border-ink">
          {items.map((item) => (
            <li key={item.id}>
              <button onClick={() => onOpenItem(item)} className="w-full flex items-center gap-3 py-2 border-b border-ink text-left">
                <ItemPhoto src={item.image_url} colors={item.color} className="w-[54px] h-[66px] flex-shrink-0" />
                <span className="flex-1 min-w-0 font-semibold truncate">{item.name}</span>
                <WashBadge state={item.wash_state} />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </motion.div>
  )
}
