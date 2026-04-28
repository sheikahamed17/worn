import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import { useAdvisor } from '@/hooks/useAdvisor'
import { useItems } from '@/hooks/useItems'
import AdvisorResult from '@/components/features/AdvisorResult'
import Skeleton from '@/components/ui/Skeleton'
import { compressImage } from '@/lib/utils'
import { supabase } from '@/lib/supabase/client'
import { useAppStore } from '@/store/useAppStore'
import { createWishlistItem } from '@/lib/supabase/wishlist'
import { convertToBought } from '@/lib/supabase/wishlist'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

const PAGE = { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.2 } }

type InputMode = 'link' | 'photo'

export default function Advisor() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<InputMode>('link')
  const [url, setUrl] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const { analyze, candidate, analysis, isLoading, reset } = useAdvisor()
  const { data: items = [] } = useItems()
  const userId = useAppStore((s) => s.user?.id ?? '')

  async function handleAnalyzeUrl() {
    if (!url.trim()) return
    await analyze({ url })
  }

  async function handlePhotoUpload(file: File) {
    const compressed = await compressImage(file)
    const path = `${userId}/advisor_${Date.now()}.jpg`
    const { error } = await supabase.storage.from('item-images').upload(path, compressed, { upsert: true })
    if (error) { toast.error('Upload failed'); return }
    const { data: { publicUrl } } = supabase.storage.from('item-images').getPublicUrl(path)
    await analyze({ imageUrl: publicUrl })
  }

  async function handleSaveToWishlist() {
    if (!candidate || !analysis) return
    try {
      await createWishlistItem({
        user_id: userId,
        name: candidate.name,
        brand: candidate.brand,
        source_url: url || undefined,
        image_url: candidate.image_url,
        currency: 'INR',
        candidate_item: candidate,
        analysis,
        status: 'considering',
      })
      toast.success('Saved to wishlist!')
    } catch {
      toast.error('Failed to save')
    }
  }

  async function handleBought() {
    if (!candidate || !analysis) return
    try {
      const wishItem = await createWishlistItem({
        user_id: userId,
        name: candidate.name,
        brand: candidate.brand,
        source_url: url || undefined,
        image_url: candidate.image_url,
        currency: 'INR',
        candidate_item: candidate,
        analysis,
        status: 'considering',
      })
      const item = await convertToBought(wishItem.id, userId)
      toast.success('Added to wardrobe!')
      navigate(`/item/${item.id}`)
    } catch {
      toast.error('Failed to add item')
    }
  }

  return (
    <motion.main className="pb-[72px]" {...PAGE}>
      {/* Header */}
      <div className="px-5 pt-3 pb-5">
        <h1 className="font-display font-light text-[24px] text-text1 tracking-[-0.01em] mb-1">Should I buy this?</h1>
        <p className="font-body text-[13px] text-text2">Check before you spend</p>
      </div>

      {/* Input mode selector */}
      <div className="flex gap-2.5 px-5 mb-3.5">
        {([
          { value: 'link', label: 'Paste a link', icon: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-[22px] h-[22px]">
              <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/>
            </svg>
          )},
          { value: 'photo', label: 'Upload photo', icon: (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="w-[22px] h-[22px]">
              <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/>
            </svg>
          )},
        ] as { value: InputMode; label: string; icon: React.ReactNode }[]).map((opt) => (
          <button
            key={opt.value}
            onClick={() => { setMode(opt.value); reset() }}
            className={`flex-1 rounded-xl border py-[18px] px-3 flex flex-col items-center gap-2 transition-colors ${
              mode === opt.value ? 'border-accent bg-accent-bg' : 'border-border bg-surface2'
            }`}
          >
            <span className={mode === opt.value ? 'text-accent' : 'text-text2'}>{opt.icon}</span>
            <span className={`font-body font-medium text-[13px] ${mode === opt.value ? 'text-accent' : 'text-text2'}`}>{opt.label}</span>
          </button>
        ))}
      </div>

      {/* URL input */}
      {mode === 'link' && (
        <div>
          <div className={`flex items-center gap-2.5 mx-5 mb-5 rounded-xl px-4 py-3.5 border transition-colors ${url ? 'border-accent bg-surface2' : 'border-border bg-surface2'}`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-text2 flex-shrink-0">
              <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/>
            </svg>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Paste product link..."
              className="flex-1 bg-transparent font-body text-[13px] text-text1 placeholder:text-text2 outline-none"
            />
          </div>
          {!analysis && (
            <div className="px-5">
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleAnalyzeUrl}
                disabled={isLoading || !url.trim()}
                className="w-full h-[52px] bg-accent text-bg font-body font-medium text-[15px] rounded-xl disabled:opacity-50"
              >
                {isLoading ? 'Analysing...' : 'Analyse'}
              </motion.button>
            </div>
          )}
        </div>
      )}

      {/* Photo input */}
      {mode === 'photo' && !analysis && (
        <div className="px-5">
          <input type="file" accept="image/*" ref={fileRef} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handlePhotoUpload(f) }} />
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => fileRef.current?.click()}
            disabled={isLoading}
            className="w-full h-40 bg-surface2 border border-dashed border-border rounded-xl flex flex-col items-center justify-center gap-3"
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="text-text2">
              <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/>
            </svg>
            <p className="font-body text-text2 text-[14px]">{isLoading ? 'Analysing...' : 'Tap to upload photo'}</p>
          </motion.button>
        </div>
      )}

      {/* Loading skeleton */}
      {isLoading && (
        <div className="mx-5 mt-4 bg-surface border border-border rounded-[20px] p-5 space-y-4">
          <div className="flex gap-3.5">
            <Skeleton className="w-[72px] h-[72px] rounded-[10px] flex-shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-px" />
          {[0,1,2].map((i) => <Skeleton key={i} className="h-8" />)}
        </div>
      )}

      {/* Result */}
      {analysis && candidate && (
        <AdvisorResult
          analysis={analysis}
          candidate={candidate}
          userItems={items}
          onSaveToWishlist={handleSaveToWishlist}
          onBought={handleBought}
        />
      )}
    </motion.main>
  )
}
