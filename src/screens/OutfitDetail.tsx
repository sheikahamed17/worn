import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useParams } from 'react-router-dom'
import { useOutfit, useLogWear, useDeleteOutfit } from '@/hooks/useOutfits'
import { useWeather } from '@/hooks/useWeather'
import { useAppStore } from '@/store/useAppStore'
import { getWearLogs } from '@/lib/data/wearlog'
import { useQuery } from '@tanstack/react-query'
import BottomSheet from '@/components/ui/BottomSheet'
import ItemPhoto from '@/components/ui/ItemPhoto'
import PhotoBar from '@/components/ui/PhotoBar'
import Skeleton from '@/components/ui/Skeleton'
import Stitch from '@/components/ui/Stitch'
import WashBadge from '@/components/ui/WashBadge'
import { daysAgo, formatDate, localDateKey } from '@/lib/utils'
import toast from 'react-hot-toast'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

const HISTORY_LIMIT = 10
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export default function OutfitDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: outfit, isLoading } = useOutfit(id ?? '')
  const { data: weather } = useWeather()
  const activeOccasion = useAppStore((s) => s.activeOccasion)
  const userId = useAppStore((s) => s.user?.id ?? '')
  const logWear = useLogWear()
  const deleteOutfit = useDeleteOutfit()
  const [showActions, setShowActions] = useState(false)
  // Deleting asks once more, inside the same sheet. Reset on open, not on close,
  // so the sheet doesn't swap back to the menu while it slides away.
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const { data: logs = [] } = useQuery({
    queryKey: ['wearlogs', id],
    queryFn: () => getWearLogs(id ?? ''),
    enabled: !!id && !!userId,
  })

  async function handleWearToday() {
    if (!outfit) return
    try {
      await logWear.mutateAsync({
        outfitId: outfit.id,
        occasion: activeOccasion === 'all' ? 'casual' : activeOccasion,
        weather_temp: weather?.temp,
        weather_desc: weather?.description,
        item_ids: outfit.item_ids,
      })
      toast.success('Wear logged')
      navigate('/home')
    } catch {
      toast.error("Couldn't log that wear. Try again.")
    }
  }

  function openActions() {
    setConfirmingDelete(false)
    setShowActions(true)
  }

  async function handleDelete() {
    if (!outfit) return
    try {
      await deleteOutfit.mutateAsync(outfit.id)
      setShowActions(false)
      toast.success('Outfit deleted')
      // replace: Back must not land on an outfit that no longer exists.
      navigate('/outfits', { replace: true })
    } catch {
      toast.error("Couldn't delete this outfit. Try again.")
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <Skeleton className="w-full h-[340px]" />
        <div className="px-5 pt-12">
          <Skeleton className="h-11 w-2/3 mb-3" />
          <Skeleton className="h-5 w-1/3" />
        </div>
      </div>
    )
  }

  if (!outfit) {
    return (
      <div className="min-h-screen px-5 pt-24">
        <p className="display text-[30px]">This outfit isn't saved any more</p>
        <p className="text-ink2 mt-3">It may have been deleted.</p>
        <button onClick={() => navigate('/outfits')} className="btn btn-solid mt-6">Back to outfits</button>
      </div>
    )
  }

  const items = outfit.items ?? []
  const lead = items.find((i) => i.image_url) ?? items[0]
  const rated = logs.filter((l) => l.rating)
  const avgRating = rated.reduce((acc, l) => acc + (l.rating ?? 0), 0) / (rated.length || 1)
  const wornToday = !!outfit.last_worn_at && localDateKey(new Date(outfit.last_worn_at)) === localDateKey()
  const toWash = items.filter((i) => i.wash_state === 'needs_wash').length

  const facts: Array<[string, string | undefined]> = [
    ['Worn', outfit.wear_count ? `${outfit.wear_count} ${outfit.wear_count === 1 ? 'time' : 'times'}` : 'Not yet'],
    ['Last worn', outfit.last_worn_at ? daysAgo(outfit.last_worn_at) : undefined],
    ['Your rating', rated.length ? `${avgRating.toFixed(1)} out of 5` : undefined],
    ['Occasions', outfit.occasion_tags.length ? outfit.occasion_tags.map(sentence).join(', ') : undefined],
  ]

  return (
    <>
      <motion.main className="pb-44 lg:pb-28 min-h-screen lg:grid lg:grid-cols-2 lg:items-start" {...PAGE}>
        {/* Desktop: the photograph holds the left half while the details scroll beside it. */}
        <div className="lg:sticky lg:top-0">
        <div className="relative">
          <PhotoBar onBack={() => navigate(-1)} onActions={openActions} actionsLabel="Outfit actions" />
          <ItemPhoto src={lead?.image_url} colors={lead?.color} alt="" className="w-full h-[340px] lg:h-[calc(100vh-126px)]" />
        </div>
        <Stitch />
        </div>

        <div className="px-5 pt-5 lg:px-10 lg:pt-14">
          <h1 className="display text-[46px]">{outfit.name}</h1>
          {outfit.notes && <p className="text-[18px] mt-3 max-w-[36ch]">{outfit.notes}</p>}

          <dl className="mt-6 border-t-2 border-ink">
            {facts.map(([name, value]) =>
              value ? (
                <div key={name} className="row">
                  <dt className="caps text-[15px] text-ink2 flex-shrink-0">{name}</dt>
                  <dd className="font-semibold text-right tabular-nums">{value}</dd>
                </div>
              ) : null
            )}
          </dl>

          <section className="mt-7">
            <h2 className="display text-[30px]">Pieces</h2>
            {items.length === 0 ? (
              <p className="text-ink2 mt-3">Its items were deleted from your wardrobe.</p>
            ) : (
              <ul className="mt-3 border-t-2 border-ink">
                {items.map((item) => (
                  <li key={item.id}>
                    <button onClick={() => navigate(`/item/${item.id}`)} className="w-full flex items-center gap-3 py-2 border-b border-ink text-left">
                      <ItemPhoto src={item.image_url} colors={item.color} className="w-[54px] h-[66px] flex-shrink-0" />
                      <span className="flex-1 min-w-0">
                        <span className="block font-semibold truncate">{item.name}</span>
                        {item.brand && <span className="block text-[15px] text-ink2 truncate">{item.brand}</span>}
                      </span>
                      <WashBadge state={item.wash_state} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-7">
            <h2 className="display text-[30px]">Wear history</h2>
            {logs.length === 0 ? (
              <p className="text-ink2 mt-3">Not worn yet.</p>
            ) : (
              <>
                <ul className="mt-3 border-t-2 border-ink">
                  {logs.slice(0, HISTORY_LIMIT).map((log) => (
                    <li key={log.id} className="row">
                      <span className="font-semibold tabular-nums">{formatDate(log.worn_at)}</span>
                      <span className="text-ink2 text-right">
                        {[log.occasion && sentence(log.occasion), log.rating && `rated ${Math.round(log.rating)} of 5`]
                          .filter(Boolean)
                          .join(', ')}
                      </span>
                    </li>
                  ))}
                </ul>
                {logs.length > HISTORY_LIMIT && (
                  <p className="text-[15px] text-ink2 mt-2">Showing the last {HISTORY_LIMIT} of {logs.length} wears.</p>
                )}
              </>
            )}
          </section>
        </div>
      </motion.main>

      {/* Wear bar: sits on the nav. It says so when a piece needs washing, but leaves the choice to the owner. */}
      <div className="fixed bottom-[68px] lg:bottom-0 left-0 lg:left-[240px] right-0 z-20 bg-paper border-t-2 border-ink px-5 py-3">
        {toWash > 0 && !wornToday && (
          <p className="text-[15px] text-red font-semibold mb-2">
            {toWash === 1 ? '1 piece needs washing.' : `${toWash} pieces need washing.`}
          </p>
        )}
        <button onClick={handleWearToday} disabled={logWear.isPending || wornToday} className="btn btn-solid w-full">
          {wornToday ? 'Worn today' : logWear.isPending ? 'Logging…' : 'Wear today'}
        </button>
      </div>

      <BottomSheet isOpen={showActions} onClose={() => setShowActions(false)}>
        {confirmingDelete ? (
          <div>
            <p className="display text-[30px]">Delete “{outfit.name}”?</p>
            <p className="text-ink2 mt-3 mb-6">The items stay in your wardrobe and keep their wear counts.</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setShowActions(false)} className="btn">Cancel</button>
              <button onClick={handleDelete} disabled={deleteOutfit.isPending} className="btn btn-red">
                {deleteOutfit.isPending ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        ) : (
          <div className="border-t-2 border-ink">
            <button onClick={() => setConfirmingDelete(true)} className="row w-full text-left min-h-[52px] font-semibold text-red">
              Delete outfit
            </button>
          </div>
        )}
      </BottomSheet>
    </>
  )
}
