import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useParams } from 'react-router-dom'
import { useOutfit, useLogWear, useDeleteOutfit } from '@/hooks/useOutfits'
import { useWeather } from '@/hooks/useWeather'
import { useAppStore } from '@/store/useAppStore'
import { getWearLogs } from '@/lib/data/wearlog'
import { useQuery } from '@tanstack/react-query'
import Skeleton from '@/components/ui/Skeleton'
import BottomSheet from '@/components/ui/BottomSheet'
import { daysAgo, formatDate } from '@/lib/utils'
import toast from 'react-hot-toast'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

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
      toast.success('Logged! Enjoy your outfit.')
      navigate('/home')
    } catch {
      toast.error('Failed to log wear')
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
      toast.error('Failed to delete outfit')
    }
  }

  if (isLoading) {
    return (
      <div className="px-5 pt-16 pb-[136px]">
        <div className="grid grid-cols-3 gap-2 mb-5">
          {[0,1,2].map((i) => <Skeleton key={i} className="h-[120px] rounded-xl" />)}
        </div>
        <Skeleton className="h-20 rounded-2xl mb-5" />
      </div>
    )
  }

  if (!outfit) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <p className="font-body text-text2">Outfit not found</p>
        <button onClick={() => navigate('/outfits')} className="mt-4 text-accent font-body">Back</button>
      </div>
    )
  }

  const items = outfit.items ?? []
  const avgRating = logs.filter((l) => l.rating).reduce((acc, l) => acc + (l.rating ?? 0), 0) / (logs.filter((l) => l.rating).length || 1)

  return (
    <>
    <motion.div className="pb-[136px]" {...PAGE}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-3 pb-5">
        {/* w-11 matches the actions button on the right, so the title sits truly centred. */}
        <button onClick={() => navigate(-1)} aria-label="Back" className="w-11 h-11 text-text2 flex items-center flex-shrink-0">
          <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 1L2 7.5 8 14"/>
          </svg>
        </button>
        <h1 className="font-display font-light text-[22px] text-text1 tracking-[-0.01em] leading-tight text-center min-w-0 px-2">{outfit.name}</h1>
        <button onClick={openActions} aria-label="Outfit actions" className="w-11 h-11 text-text2 flex items-center justify-end flex-shrink-0">
          <svg width="16" height="4" viewBox="0 0 16 4" fill="currentColor" aria-hidden="true">
            <circle cx="2" cy="2" r="1.5"/><circle cx="8" cy="2" r="1.5"/><circle cx="14" cy="2" r="1.5"/>
          </svg>
        </button>
      </div>

      {/* Outfit hero — 3 item cards */}
      <div className="grid grid-cols-3 gap-2 px-5 mb-5">
        {items.slice(0, 3).map((item) => (
          <div key={item.id} className="flex flex-col gap-1.5">
            {item.image_url ? (
              <img src={item.image_url} alt={item.name} className="w-full h-[120px] rounded-xl object-cover border border-border" />
            ) : (
              <div className="w-full h-[120px] rounded-xl bg-surface2 border border-border" />
            )}
            <p className="font-display font-light text-text1 text-[14px] leading-tight">{item.name}</p>
            <p className="font-body text-text2 text-[11px]">{item.brand}</p>
          </div>
        ))}
        {items.length === 0 && <p className="col-span-3 text-text2 font-body text-[13px]">No items in this outfit</p>}
      </div>

      {/* Stats */}
      <div className="mx-5 mb-5 flex bg-surface border border-border rounded-2xl overflow-hidden">
        {[
          { label: 'Worn', value: `${outfit.wear_count} ${outfit.wear_count === 1 ? 'time' : 'times'}` },
          { label: 'Last worn', value: outfit.last_worn_at ? daysAgo(outfit.last_worn_at) : 'Never' },
          { label: 'Rating', value: logs.some((l) => l.rating) ? `★ ${avgRating.toFixed(1)}` : '—' },
        ].map((s, i, arr) => (
          <div key={s.label} className={`flex-1 py-3.5 text-center ${i < arr.length - 1 ? 'border-r border-border' : ''}`}>
            <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-1.5">{s.label}</p>
            <p className="font-display font-light text-[18px] text-text1">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Occasion tags */}
      {outfit.occasion_tags.length > 0 && (
        <div className="px-5 mb-5">
          <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-2.5">Occasion</p>
          <div className="flex flex-wrap gap-2">
            {outfit.occasion_tags.map((tag) => (
              <span key={tag} className="bg-surface2 border border-border text-text2 font-body font-medium text-[12px] px-3.5 py-1.5 rounded-full capitalize">{tag}</span>
            ))}
          </div>
        </div>
      )}

      <div className="h-px bg-border mx-5 mb-5" />

      {/* AI style note */}
      <div className="px-5 mb-5">
        <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-2.5">Style note</p>
        <p className="font-body italic text-[13px] text-text2 border-l-2 border-accent/25 pl-3 leading-relaxed">
          {outfit.notes ?? `${items.map((i) => i.name).join(', ')} — a versatile combination for ${outfit.occasion_tags[0] ?? 'any'} occasions.`}
        </p>
      </div>

      <div className="h-px bg-border mx-5 mb-5" />

      {/* Wear history */}
      <div className="px-5 mb-5">
        <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-2.5">Wear History</p>
        {logs.length === 0 ? (
          <p className="font-body text-text2 text-[13px]">Not worn yet</p>
        ) : (
          <div className="flex flex-col relative">
            <div className="absolute left-[5px] top-2.5 bottom-2.5 w-px bg-border" />
            {logs.slice(0, 5).map((log, i) => (
              <div key={log.id} className="flex items-center gap-3.5 py-2.5 relative">
                <div className={`w-[11px] h-[11px] rounded-full border-[1.5px] flex-shrink-0 z-10 ${
                  i === 0 ? 'bg-accent-bg border-accent' : 'bg-surface2 border-border'
                }`} />
                <span className="font-body text-[13px] text-text1 flex-1">{formatDate(log.worn_at)}</span>
                {log.occasion && (
                  <span className="font-body font-medium text-[11px] px-2.5 py-1 rounded-full bg-surface2 border border-border text-text2 capitalize flex-shrink-0">
                    {log.occasion}
                  </span>
                )}
                {log.rating && (
                  <span className="text-accent text-[11px] tracking-wider flex-shrink-0">
                    {'★'.repeat(Math.round(log.rating))}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Wear Today bar */}
      <div className="fixed bottom-[72px] left-0 right-0 px-5 py-3 bg-gradient-to-t from-bg via-bg/95 to-transparent">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={handleWearToday}
          disabled={logWear.isPending}
          className="w-full h-[52px] bg-accent text-bg font-body font-medium text-[15px] rounded-xl flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/>
          </svg>
          Wear Today
        </motion.button>
      </div>
    </motion.div>

    {/* Action sheet */}
    <BottomSheet isOpen={showActions} onClose={() => setShowActions(false)}>
      {confirmingDelete ? (
        <div>
          <p className="font-display font-light text-[22px] text-text1 leading-tight mb-2">Delete “{outfit.name}”?</p>
          <p className="font-body text-[13px] text-text2 leading-relaxed mb-5">The items stay in your wardrobe and keep their wear counts.</p>
          <div className="flex gap-2.5">
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => setShowActions(false)}
              className="flex-1 h-11 bg-transparent border border-border text-text1 font-body font-medium text-[13px] rounded-[10px]"
            >
              Cancel
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={handleDelete}
              disabled={deleteOutfit.isPending}
              className="flex-1 h-11 bg-danger-bg border border-danger-border text-danger font-body font-medium text-[13px] rounded-[10px] disabled:opacity-50"
            >
              {deleteOutfit.isPending ? 'Deleting...' : 'Delete outfit'}
            </motion.button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setConfirmingDelete(true)}
          className="w-full h-[52px] flex items-center gap-3 font-body text-[15px] text-danger"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
          </svg>
          Delete outfit
        </button>
      )}
    </BottomSheet>
    </>
  )
}
