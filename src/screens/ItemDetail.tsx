import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useParams } from 'react-router-dom'
import { useItem, useUpdateWashState, useDeleteItem, useUpdateItem } from '@/hooks/useItems'
import { useOutfits } from '@/hooks/useOutfits'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Skeleton from '@/components/ui/Skeleton'
import { formatDate, daysAgo, compressImage } from '@/lib/utils'
import { supabase } from '@/lib/supabase/client'
import { useAppStore } from '@/store/useAppStore'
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
  const updateItem = useUpdateItem()
  const deleteItem = useDeleteItem()
  const userId = useAppStore((s) => s.user?.id ?? '')
  const imgRef = useRef<HTMLInputElement>(null)
  const [uploadingImg, setUploadingImg] = useState(false)

  const itemOutfits = allOutfits.filter((o) => o.item_ids.includes(id ?? ''))

  async function handleImagePick(file: File) {
    if (!id) return
    setUploadingImg(true)
    try {
      const compressed = await compressImage(file)
      const ext = compressed.name.split('.').pop() ?? 'jpg'
      const path = `${userId}/${Date.now()}.${ext}`
      const { error } = await supabase.storage.from('item-images').upload(path, compressed, { upsert: true })
      if (error) { toast.error('Upload failed'); return }
      const { data: { publicUrl } } = supabase.storage.from('item-images').getPublicUrl(path)
      await updateItem.mutateAsync({ id, data: { image_url: publicUrl } })
      toast.success('Photo updated')
    } catch {
      toast.error('Failed to update photo')
    } finally {
      setUploadingImg(false)
    }
  }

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
      {/* Hidden file input */}
      <input type="file" accept="image/*" ref={imgRef} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImagePick(f) }} />

      {/* Hero image — tappable to change/add photo */}
      <button onClick={() => imgRef.current?.click()} disabled={uploadingImg} className="w-full h-[380px] block relative">
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover block" />
        ) : (
          <div className="w-full h-full bg-surface2 flex flex-col items-center justify-center gap-2">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-text2">
              <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/>
            </svg>
            <span className="font-body text-[13px] text-text2">Tap to add photo</span>
          </div>
        )}
        {uploadingImg && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </button>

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
