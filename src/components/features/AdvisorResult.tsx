import { motion } from 'framer-motion'
import ScoreBar from '@/components/ui/ScoreBar'
import type { AdvisorAnalysis, Item } from '@/types'

interface Props {
  analysis: AdvisorAnalysis
  candidate: Partial<Item>
  userItems: Item[]
  onSaveToWishlist: () => void
  onBought: () => void
}

const verdictConfig: Record<string, { label: string; color: string }> = {
  'strong-buy':    { label: 'Strong buy',      color: 'bg-success-bg text-success border-success-border' },
  'consider':      { label: 'Consider it',     color: 'bg-accent-bg text-accent border-accent-border' },
  'already-own-this': { label: 'Already own this', color: 'bg-warning-bg text-warning border-warning-border' },
  'skip':          { label: 'Skip',            color: 'bg-danger-bg text-danger border-danger-border' },
}

export default function AdvisorResult({ analysis, candidate, userItems, onSaveToWishlist, onBought }: Props) {
  const vc = verdictConfig[analysis.verdict] ?? verdictConfig['consider']!
  const pairedItems = userItems.filter((i) => analysis.pairedItemIds.includes(i.id))

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      {/* Analysis card */}
      <div className="mx-5 mb-4 bg-surface border border-border rounded-[20px] p-5">
        {/* Item preview */}
        <div className="flex gap-3.5 items-start mb-[18px]">
          {candidate.image_url ? (
            <img src={candidate.image_url} alt={candidate.name} className="w-[72px] h-[72px] rounded-[10px] object-cover flex-shrink-0" />
          ) : (
            <div className="w-[72px] h-[72px] rounded-[10px] bg-surface2 flex-shrink-0" />
          )}
          <div>
            <p className="font-display font-light text-text1 text-[18px] leading-tight mb-1">{candidate.name ?? 'New item'}</p>
            <p className="font-body text-text2 text-[13px]">
              {[candidate.brand, candidate.category].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>

        <div className="h-px bg-border mb-[18px]" />

        {/* Score bars */}
        <div className="flex flex-col gap-3.5 mb-[18px]">
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <span className="font-body text-[13px] text-text1">Pairs with your wardrobe</span>
              <span className="font-body font-medium text-[13px] text-text2">{analysis.pairCount} items</span>
            </div>
            <ScoreBar value={(analysis.pairCount / Math.max(1, userItems.length)) * 100} color="success" />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <span className="font-body text-[13px] text-text1">Redundancy check</span>
              <span className="font-body font-medium text-[13px] text-text2">
                {analysis.redundancyScore < 30 ? 'Low' : analysis.redundancyScore < 60 ? 'Medium' : 'High'}
              </span>
            </div>
            <ScoreBar value={analysis.redundancyScore} color={analysis.redundancyScore > 60 ? 'danger' : 'success'} />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <span className="font-body text-[13px] text-text1">Gap fill score</span>
              <span className="font-body font-medium text-[13px] text-text2">
                {analysis.gapFillScore > 60 ? 'High' : analysis.gapFillScore > 30 ? 'Medium' : 'Low'}
              </span>
            </div>
            <ScoreBar value={analysis.gapFillScore} color="accent" />
          </div>
        </div>

        {/* Outfit unlock */}
        <div className="bg-accent-bg border border-accent/20 rounded-xl p-3.5 mb-4">
          <p className="font-body font-medium text-[14px] text-accent flex items-center gap-1.5 mb-0.5">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0" aria-hidden="true">
              <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>
            </svg>
            +{analysis.outfitUnlocks} new outfit combinations unlocked
          </p>
          <p className="font-body text-[12px] text-text2">Based on your current {userItems.length} items</p>
        </div>

        {/* Verdict */}
        <div className="text-center">
          <span className={`inline-flex items-center gap-1.5 rounded-full border font-body font-medium text-[13px] px-[22px] py-1.5 ${vc.color}`}>
            <span>✓</span>
            {vc.label}
          </span>
        </div>
      </div>

      {/* Best paired with */}
      {pairedItems.length > 0 && (
        <>
          <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-3 px-5">
            Best paired with
          </p>
          <div className="flex gap-3 px-5 pb-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {pairedItems.map((item) => (
              <div key={item.id} className="flex flex-col items-center gap-1.5 flex-shrink-0">
                {item.image_url ? (
                  <img src={item.image_url} alt={item.name} className="w-14 h-14 rounded-lg object-cover border border-border" />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-surface2 border border-border" />
                )}
                <span className="font-body text-[11px] text-text2 text-center max-w-[60px] leading-tight">{item.name}</span>
              </div>
            ))}
          </div>
        </>
      )}

      {/* CTAs */}
      <div className="flex gap-2.5 px-5 pb-4">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onSaveToWishlist}
          className="flex-1 h-[52px] bg-transparent border border-border text-text1 font-body font-medium text-[14px] rounded-xl flex items-center justify-center"
        >
          Save to Wishlist
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onBought}
          className="flex-1 h-[52px] bg-accent text-bg font-body font-medium text-[14px] rounded-xl border-none flex items-center justify-center"
        >
          I Bought It!
        </motion.button>
      </div>
    </motion.div>
  )
}
