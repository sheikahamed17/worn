import { motion } from 'framer-motion'
import ScoreBar from '@/components/ui/ScoreBar'
import ItemPhoto from '@/components/ui/ItemPhoto'
import { ADVISOR_POOL } from '@/lib/groq'
import type { AdvisorAnalysis, Item } from '@/types'

interface Props {
  analysis: AdvisorAnalysis
  candidate: Partial<Item>
  userItems: Item[]
  /** The photo the owner checked, when the candidate has no stored image of its own. */
  photo?: string
  /** Already on the wishlist, so saving again would duplicate it. */
  saved: boolean
  busy: boolean
  onSaveToWishlist: () => void
  onBought: () => void
}

const VERDICTS: Record<AdvisorAnalysis['verdict'], string> = {
  'strong-buy': 'Buy it',
  consider: 'Worth considering',
  'already-own-this': 'You already own this',
  skip: 'Skip it',
}

const level = (score: number) => (score > 60 ? 'High' : score > 30 ? 'Medium' : 'Low')

export default function AdvisorResult({ analysis, candidate, userItems, photo, saved, busy, onSaveToWishlist, onBought }: Props) {
  const pairedItems = userItems.filter((i) => analysis.pairedItemIds.includes(i.id))
  // The AI only sees the first ADVISOR_POOL items, so that is what the count is out of.
  const checked = Math.min(userItems.length, ADVISOR_POOL)

  return (
    <motion.div className="px-5 pt-7" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
      {/* The verdict leads: it is the answer the owner asked for. */}
      <div className="flex gap-4 items-start">
        <ItemPhoto src={candidate.image_url ?? photo} colors={candidate.color} alt="" className="w-[84px] h-[112px] flex-shrink-0" />
        <div className="min-w-0">
          <h2 className="display text-[38px]">{VERDICTS[analysis.verdict] ?? VERDICTS.consider}</h2>
          <p className="text-ink2 mt-2">
            {[candidate.name ?? 'New item', candidate.brand].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>
      {analysis.reasoning && <p className="text-[18px] mt-4 max-w-[36ch]">{analysis.reasoning}</p>}

      <dl className="mt-6 border-t-2 border-ink">
        <div className="py-3 border-b border-ink">
          <div className="flex justify-between gap-4 mb-2">
            <dt className="caps text-[15px] text-ink2">Pairs with</dt>
            <dd className="font-semibold tabular-nums">
              {analysis.pairCount} of your {checked} {checked === 1 ? 'item' : 'items'}
            </dd>
          </div>
          <ScoreBar value={(analysis.pairCount / Math.max(1, checked)) * 100} />
        </div>
        <div className="py-3 border-b border-ink">
          <div className="flex justify-between gap-4 mb-2">
            <dt className="caps text-[15px] text-ink2">Overlap with what you own</dt>
            <dd className="font-semibold">{level(analysis.redundancyScore)}</dd>
          </div>
          <ScoreBar value={analysis.redundancyScore} bad={analysis.redundancyScore > 60} />
        </div>
        <div className="py-3 border-b border-ink">
          <div className="flex justify-between gap-4 mb-2">
            <dt className="caps text-[15px] text-ink2">Fills a gap</dt>
            <dd className="font-semibold">{level(analysis.gapFillScore)}</dd>
          </div>
          <ScoreBar value={analysis.gapFillScore} />
        </div>
        <div className="row">
          <dt className="caps text-[15px] text-ink2">New outfits it makes possible</dt>
          <dd className="font-semibold tabular-nums">{analysis.outfitUnlocks}</dd>
        </div>
      </dl>

      {pairedItems.length > 0 && (
        <section className="mt-7">
          <h3 className="display text-[30px]">Goes with</h3>
          <div className="flex gap-2 mt-3 -mx-5 px-5 overflow-x-auto no-scrollbar">
            {pairedItems.map((item) => (
              <div key={item.id} className="w-[104px] flex-shrink-0">
                <ItemPhoto src={item.image_url} colors={item.color} className="w-full aspect-[3/4]" />
                <p className="text-[15px] leading-[1.2] mt-1.5 line-clamp-2">{item.name}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 gap-2 mt-7">
        <button onClick={onSaveToWishlist} disabled={saved || busy} className="btn btn-solid px-2">
          {saved ? 'On your wishlist' : 'Save to wishlist'}
        </button>
        <button onClick={onBought} disabled={busy} className="btn px-2">I bought it</button>
      </div>
    </motion.div>
  )
}
