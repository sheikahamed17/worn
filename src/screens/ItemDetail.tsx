import { motion } from 'framer-motion'
import { useNavigate, useParams } from 'react-router-dom'
import { useItem, useUpdateWashState, useDeleteItem } from '@/hooks/useItems'
import { useOutfits } from '@/hooks/useOutfits'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Skeleton from '@/components/ui/Skeleton'
import { formatDate, daysAgo } from '@/lib/utils'
import toast from 'react-hot-toast'
import type { WashState } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

const WASH_OPTIONS: { value: WashState; label: string; icon: string }[] = [
  { value: 'clean', label: 'Clean', icon: '✓' },
  { value: 'worn', label: 'Worn', icon: '↺' },
  { value: 'needs_wash', label: 'Needs Wash', icon: '⚠' },
]

export default function ItemDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: item, isLoading } = useItem(id ?? '')
  const { data: allOutfits = [] } = useOutfits()
  const updateWashState = useUpdateWashState()
  const deleteItem = useDeleteItem()

  const itemOutfits = allOutfits.filter((o) => o.item_ids.includes(id ?? ''))

  async function handleWashChange(state: string) {
    if (!id) return
    try {
      await updateWashState.mutateAsync({ id, state: state as WashState })
    } catch {
      toast.error('Failed to update wash state')
    }
  }

  async function handleDelete() {
    if (!id) return
    if (!confirm('Delete this item?')) return
    try {
      await deleteItem.mutateAsync(id)
      navigate('/wardrobe')
    } catch {
      toast.error('Failed to delete')
    }
  }

  if (isLoading) {
    return (
      <div className="relative min-h-screen">
        <Skeleton className="w-full h-[380px] rounded-none" />
        <div className="bg-surface rounded-t-[24px] -mt-20 relative z-10 px-5 pt-5 pb-10">
          <Skeleton className="h-7 w-2/3 mb-2" />
          <Skeleton className="h-4 w-1/3" />
        </div>
      </div>
    )
  }

  if (!item) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <p className="font-body text-text2">Item not found</p>
        <button onClick={() => navigate('/wardrobe')} className="mt-4 text-accent font-body">Back to wardrobe</button>
      </div>
    )
  }

  return (
    <motion.div className="relative pb-[72px] min-h-screen" {...PAGE}>
      {/* Hero image */}
      {item.image_url ? (
        <img src={item.image_url} alt={item.name} className="w-full h-[380px] object-cover block" />
      ) : (
        <div className="w-full h-[380px] bg-surface2" />
      )}

      {/* Float buttons over image */}
      <button
        onClick={() => navigate(-1)}
        className="absolute top-[52px] left-5 z-10 w-9 h-9 bg-black/60 backdrop-blur-md rounded-full flex items-center justify-center text-white"
      >
        <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 1L2 7.5 8 14"/>
        </svg>
      </button>
      <button
        onClick={handleDelete}
        className="absolute top-[52px] right-5 z-10 w-9 h-9 bg-black/60 backdrop-blur-md rounded-full flex items-center justify-center text-white font-body text-lg pb-1"
      >
        ···
      </button>

      {/* Floating detail card */}
      <div className="bg-surface rounded-t-[24px] -mt-20 relative z-10 px-5 pb-10 min-h-[520px]">
        <div className="w-9 h-1 bg-border rounded-full mx-auto my-3.5" />

        <h1 className="font-display font-light text-[24px] text-text1 tracking-[-0.01em] mb-1">{item.name}</h1>
        <p className="font-body text-[13px] text-text2 mb-4">{item.brand}</p>

        {/* Metadata */}
        <div className="flex flex-wrap items-center gap-2.5 mb-4">
          {item.color.length > 0 && (
            <div className="flex items-center gap-1.5 font-body text-[13px] text-text2">
              <div className="w-[18px] h-[18px] rounded-full border border-border flex-shrink-0" style={{ background: item.color[0] === 'off-white' || item.color[0] === 'cream' ? '#F5F0E8' : item.color[0] }} />
              {item.color[0]}
            </div>
          )}
          {item.size && (
            <>
              <div className="w-[3px] h-[3px] rounded-full bg-border" />
              <span className="font-body text-[13px] text-text2">Size {item.size}</span>
            </>
          )}
          {item.material && (
            <>
              <div className="w-[3px] h-[3px] rounded-full bg-border" />
              <span className="font-body text-[13px] text-text2">{item.material}</span>
            </>
          )}
          {item.fit && (
            <>
              <div className="w-[3px] h-[3px] rounded-full bg-border" />
              <span className="font-body text-[13px] text-text2">{item.fit} fit</span>
            </>
          )}
        </div>

        {/* Tags */}
        {(item.occasion_tags.length > 0 || item.style_tags.length > 0) && (
          <div className="flex flex-wrap gap-1.5 mb-5">
            {[...item.occasion_tags, ...item.style_tags].map((tag) => (
              <span key={tag} className="bg-surface2 border border-border text-text2 font-body font-medium text-[12px] px-3 py-1 rounded-full capitalize">{tag}</span>
            ))}
          </div>
        )}

        <div className="h-px bg-border mb-5" />

        {/* Wash state control */}
        <div className="mb-5">
          <SegmentedControl
            options={WASH_OPTIONS}
            value={item.wash_state}
            onChange={handleWashChange}
          />
        </div>

        {/* Stats */}
        <div className="flex mb-5">
          {[
            { label: 'Last worn', value: item.last_worn_at ? daysAgo(item.last_worn_at) : 'Never' },
            { label: 'Total wears', value: `${item.wear_count} times` },
            { label: 'In outfits', value: `${itemOutfits.length} outfits` },
          ].map((s, i, arr) => (
            <div key={s.label} className={`flex-1 text-center py-1 ${i < arr.length - 1 ? 'border-r border-border' : ''}`}>
              <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-1.5">{s.label}</p>
              <p className="font-display text-[18px] text-text1">{s.value}</p>
            </div>
          ))}
        </div>

        <div className="h-px bg-border mb-5" />

        {/* Outfit link */}
        {itemOutfits.length > 0 && (
          <div className="flex items-center gap-1.5 font-body text-[14px] text-accent mb-5">
            Part of {itemOutfits.length} outfit{itemOutfits.length !== 1 ? 's' : ''}
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7h8M7 3l4 4-4 4"/>
            </svg>
          </div>
        )}

        {/* Wear history */}
        <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-3">Recent Wears</p>
        <div className="flex flex-wrap gap-2">
          {item.last_worn_at ? (
            [item.last_worn_at].map((d) => (
              <span key={d} className="bg-surface2 border border-border rounded-lg px-3 py-1.5 font-body text-[12px] text-text2">
                {formatDate(d)}
              </span>
            ))
          ) : (
            <p className="font-body text-text2 text-[13px]">Not worn yet</p>
          )}
        </div>
      </div>
    </motion.div>
  )
}
