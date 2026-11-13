import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useWishlist, useUpdateWishlistStatus, useConvertToBought } from '@/hooks/useWishlist'
import Skeleton from '@/components/ui/Skeleton'
import { cn, formatDate } from '@/lib/utils'
import type { WishlistItem } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

const VERDICT_LABEL: Record<string, string> = {
  'strong-buy': 'Strong buy',
  consider: 'Worth considering',
  'already-own-this': 'You own this',
  skip: 'Skip it',
}

function verdictClass(verdict?: string) {
  if (verdict === 'strong-buy') return 'border-success-border bg-success-bg text-success'
  if (verdict === 'consider') return 'border-accent-border bg-accent-bg text-accent'
  return 'border-border bg-surface2 text-text2'
}

export default function Wishlist() {
  const navigate = useNavigate()
  const { data: wishlist = [], isLoading } = useWishlist()
  const updateStatus = useUpdateWishlistStatus()
  const convert = useConvertToBought()

  const considering = wishlist.filter((w) => w.status === 'considering')
  const decided = wishlist.filter((w) => w.status !== 'considering')

  async function handleBought(item: WishlistItem) {
    try {
      const created = await convert.mutateAsync(item.id)
      toast.success('Added to your wardrobe')
      navigate(`/item/${created.id}`)
    } catch {
      toast.error('Could not add it')
    }
  }

  async function handleSkip(item: WishlistItem) {
    try {
      await updateStatus.mutateAsync({ id: item.id, status: 'skipped' })
      toast.success('Skipped')
    } catch {
      toast.error('Could not skip')
    }
  }

  return (
    <motion.main className="pb-[72px] lg:pb-10" {...PAGE}>
      {/* Header */}
      <div className="flex items-center gap-3 px-5 pt-3 pb-4">
        <button onClick={() => navigate(-1)} aria-label="Back" className="text-text2 flex items-center flex-shrink-0 p-[18px] -m-[18px]">
          <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 1L2 7.5 8 14"/>
          </svg>
        </button>
        <div>
          <h1 className="font-display font-light text-[26px] text-text1 tracking-[-0.01em]">Wishlist</h1>
          <p className="font-body text-[13px] text-text2 mt-0.5">
            {considering.length} still deciding
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="px-5 space-y-3">
          {[0, 1].map((i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
        </div>
      ) : wishlist.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-5 text-center">
          <div className="text-4xl mb-4">🛍️</div>
          <p className="font-display font-light text-text1 text-xl mb-2">Nothing saved yet</p>
          <p className="font-body text-text2 text-[13px] mb-5">
            Run something past the Advisor and save it here to decide later.
          </p>
          <button
            onClick={() => navigate('/advisor')}
            className="bg-accent text-bg font-body font-medium text-[15px] px-6 py-3 rounded-xl"
          >
            Open Advisor
          </button>
        </div>
      ) : (
        <>
          {considering.length > 0 && (
            <div className="px-5 space-y-3 mb-6">
              {considering.map((item) => (
                <div key={item.id} className="bg-surface border border-border rounded-2xl p-4">
                  <div className="flex gap-3.5">
                    {item.image_url ? (
                      <img src={item.image_url} alt="" className="w-16 h-16 rounded-xl object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-surface2 flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-body font-medium text-text1 text-[14px] leading-tight truncate">
                        {item.name ?? 'Unnamed item'}
                      </p>
                      <p className="font-body text-text2 text-[12px] mt-0.5 truncate">
                        {[item.brand, item.price ? `${item.currency === 'INR' ? '₹' : ''}${item.price}` : null]
                          .filter(Boolean)
                          .join(' · ') || formatDate(item.created_at)}
                      </p>
                      {item.analysis && (
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          <span className={cn('font-body font-medium text-[11px] px-2 py-0.5 rounded-full border', verdictClass(item.analysis.verdict))}>
                            {VERDICT_LABEL[item.analysis.verdict] ?? item.analysis.verdict}
                          </span>
                          <span className="font-body text-[11px] text-text2">
                            pairs with {item.analysis.pairCount}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {item.analysis?.reasoning && (
                    <p className="font-body text-[12px] text-text2 mt-3 leading-relaxed">{item.analysis.reasoning}</p>
                  )}

                  <div className="flex gap-2.5 mt-3.5">
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleBought(item)}
                      disabled={convert.isPending}
                      className="flex-1 h-11 bg-accent text-bg font-body font-medium text-[14px] rounded-xl disabled:opacity-50"
                    >
                      {convert.isPending ? 'Adding...' : 'I bought it'}
                    </motion.button>
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleSkip(item)}
                      disabled={updateStatus.isPending}
                      className="flex-1 h-11 bg-surface2 border border-border text-text2 font-body font-medium text-[14px] rounded-xl disabled:opacity-50"
                    >
                      Skip
                    </motion.button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {decided.length > 0 && (
            <>
              <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 px-5 mb-3">
                Decided
              </p>
              <div className="px-5 space-y-2 pb-6">
                {decided.map((item) => (
                  <div key={item.id} className="bg-surface border border-border rounded-xl px-4 py-3 flex items-center gap-3">
                    {item.image_url ? (
                      <img src={item.image_url} alt="" className="w-9 h-9 rounded-lg object-cover flex-shrink-0 opacity-60" />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-surface2 flex-shrink-0" />
                    )}
                    <p className="font-body text-text2 text-[13px] flex-1 min-w-0 truncate">
                      {item.name ?? 'Unnamed item'}
                    </p>
                    <span
                      className={cn(
                        'font-body font-medium text-[11px] px-2 py-0.5 rounded-full border flex-shrink-0',
                        item.status === 'bought'
                          ? 'border-success-border bg-success-bg text-success'
                          : 'border-border bg-surface2 text-text2'
                      )}
                    >
                      {item.status === 'bought' ? 'Bought' : 'Skipped'}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </motion.main>
  )
}
