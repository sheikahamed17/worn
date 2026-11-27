import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { useWishlist, useUpdateWishlistStatus, useConvertToBought } from '@/hooks/useWishlist'
import ItemPhoto from '@/components/ui/ItemPhoto'
import ScreenHeader from '@/components/ui/ScreenHeader'
import Skeleton from '@/components/ui/Skeleton'
import { formatDate, safeHref } from '@/lib/utils'
import { ALREADY_BOUGHT } from '@/lib/data/wishlist'
import type { WishlistItem } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

const VERDICT_LABEL: Record<string, string> = {
  'strong-buy': 'Buy it',
  consider: 'Worth considering',
  'already-own-this': 'You already own this',
  skip: 'Skip it',
}

const price = (item: WishlistItem) =>
  item.price ? `${item.currency === 'INR' ? '₹' : `${item.currency} `}${item.price.toLocaleString('en-IN')}` : null

export default function Wishlist() {
  const navigate = useNavigate()
  const { data: wishlist = [], isLoading } = useWishlist()
  const updateStatus = useUpdateWishlistStatus()
  const convert = useConvertToBought()

  const considering = wishlist.filter((w) => w.status === 'considering')
  const decided = wishlist.filter((w) => w.status !== 'considering')
  // One row at a time: while a request is in flight, only that row says so; the rest just wait.
  const busy = convert.isPending || updateStatus.isPending

  async function handleBought(item: WishlistItem) {
    try {
      const created = await convert.mutateAsync(item.id)
      toast.success('Added to your wardrobe')
      navigate(`/item/${created.id}`)
    } catch (err) {
      // A second tap lost the race to the first, which already added it: nothing to report.
      if (err instanceof Error && err.message === ALREADY_BOUGHT) return
      toast.error("Couldn't add it to your wardrobe. Try again.")
    }
  }

  async function handleSkip(item: WishlistItem) {
    try {
      await updateStatus.mutateAsync({ id: item.id, status: 'skipped' })
      toast.success('Marked as skipped')
    } catch {
      toast.error("Couldn't update that. Try again.")
    }
  }

  return (
    <motion.main className="pb-24 lg:pb-10" {...PAGE}>
      <ScreenHeader
        title="Wishlist"
        sub={wishlist.length > 0 ? `${considering.length} still deciding` : undefined}
        onBack={() => navigate(-1)}
      />

      {isLoading ? (
        <div className="px-5 space-y-6">
          {[0, 1].map((i) => <Skeleton key={i} className="h-[112px]" />)}
        </div>
      ) : wishlist.length === 0 ? (
        <div className="px-5">
          <p className="text-[18px] text-ink2 max-w-[34ch]">
            Nothing saved yet. Check something with the Advisor and save it here to decide later.
          </p>
          <button onClick={() => navigate('/advisor')} className="btn btn-solid mt-6">Check an item</button>
        </div>
      ) : (
        <>
          {considering.length > 0 && (
            <ul className="px-5 space-y-8 lg:grid lg:grid-cols-2 lg:gap-x-10 lg:gap-y-8 lg:space-y-0">
              {considering.map((item) => {
                const meta = [item.brand, price(item)].filter(Boolean).join(' · ') || `Saved ${formatDate(item.created_at)}`
                const shopLink = safeHref(item.source_url)
                return (
                  <li key={item.id} className="border-t-2 border-ink pt-4">
                    <div className="flex gap-4">
                      <ItemPhoto
                        src={item.image_url}
                        colors={item.candidate_item?.color}
                        className="w-[84px] h-[112px] flex-shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold text-[18px] leading-[1.2]">{item.name ?? 'Unnamed item'}</p>
                        <p className="text-[15px] text-ink2 mt-1">{meta}</p>
                        {item.analysis && (
                          <p className="caps text-[14px] mt-2">
                            {VERDICT_LABEL[item.analysis.verdict] ?? item.analysis.verdict}
                            <span className="text-ink2"> · pairs with {item.analysis.pairCount}</span>
                          </p>
                        )}
                        {shopLink && (
                          <a href={shopLink} target="_blank" rel="noreferrer" className="link text-[15px] inline-block mt-2">
                            Open the shop page
                          </a>
                        )}
                      </div>
                    </div>

                    {item.analysis?.reasoning && <p className="mt-3 max-w-[38ch]">{item.analysis.reasoning}</p>}

                    <div className="grid grid-cols-2 gap-2 mt-4">
                      <button onClick={() => handleBought(item)} disabled={busy} className="btn btn-solid px-2">
                        {convert.isPending && convert.variables === item.id ? 'Adding…' : 'I bought it'}
                      </button>
                      <button onClick={() => handleSkip(item)} disabled={busy} className="btn px-2">
                        Skip it
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}

          {decided.length > 0 && (
            <section className="px-5 mt-9">
              <h2 className="display text-[30px]">Decided</h2>
              <ul className="mt-3 border-t-2 border-ink">
                {decided.map((item) => (
                  <li key={item.id} className="row">
                    <span className="min-w-0 truncate">{item.name ?? 'Unnamed item'}</span>
                    <span className="caps text-[14px] text-ink2 flex-shrink-0">
                      {item.status === 'bought' ? 'Bought' : 'Skipped'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </motion.main>
  )
}
