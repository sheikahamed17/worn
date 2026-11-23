import { useState, useRef } from 'react'
import { motion } from 'framer-motion'
import { useAdvisor } from '@/hooks/useAdvisor'
import { useItems } from '@/hooks/useItems'
import AdvisorResult from '@/components/features/AdvisorResult'
import Skeleton from '@/components/ui/Skeleton'
import ScreenHeader from '@/components/ui/ScreenHeader'
import { CameraIcon } from '@/components/ui/icons'
import { clip, cn, compressImage, fileToDataUrl, safeHref } from '@/lib/utils'
import { useAppStore } from '@/store/useAppStore'
import { useQueryClient } from '@tanstack/react-query'
import { useWishlist } from '@/hooks/useWishlist'
import { createWishlistItem, convertToBought } from '@/lib/data/wishlist'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

type InputMode = 'link' | 'photo'

const MODES: Array<{ value: InputMode; label: string }> = [
  { value: 'link', label: 'Link' },
  { value: 'photo', label: 'Photo' },
]

export default function Advisor() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<InputMode>('link')
  const [url, setUrl] = useState('')
  // Already on the wishlist, so a second tap must not save it twice.
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  // Shown beside the verdict in photo mode, where the candidate has no stored image.
  const [photo, setPhoto] = useState<string>()
  const fileRef = useRef<HTMLInputElement>(null)
  const { analyze, candidate, analysis, isLoading, reset } = useAdvisor()
  const { data: items = [] } = useItems()
  const { data: wishlist = [] } = useWishlist()
  const queryClient = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')

  const considering = wishlist.filter((w) => w.status === 'considering').length

  async function handleAnalyzeUrl() {
    if (!url.trim()) return
    setSaved(false)
    setPhoto(undefined)
    // A walled shop can still be judged from a screenshot, so open photo mode for one.
    if (await analyze({ url }) === 'blocked') setMode('photo')
  }

  async function handlePhotoUpload(file: File) {
    setSaved(false)
    // Only Groq needs this photo - it is never stored - so it goes inline, not via R2.
    const dataUrl = await fileToDataUrl(await compressImage(file))
    setPhoto(dataUrl)
    await analyze({ imageUrl: dataUrl })
  }

  /** The candidate as a wishlist row. Saving and "I bought it" both start from it. */
  function saveCandidate() {
    return createWishlistItem({
      user_id: userId,
      name: clip(candidate!.name, 200),
      brand: clip(candidate!.brand, 120),
      source_url: mode === 'link' ? safeHref(url) : undefined,
      image_url: safeHref(candidate!.image_url),
      currency: 'INR',
      candidate_item: candidate!,
      analysis: analysis!,
      status: 'considering',
    })
  }

  async function handleSaveToWishlist() {
    if (!candidate || !analysis || saved || busy) return
    setBusy(true)
    try {
      await saveCandidate()
      // These writes bypass the wishlist mutations, so the cached list (and the
      // count in the header) would otherwise stay stale until a remount.
      queryClient.invalidateQueries({ queryKey: ['wishlist', userId] })
      setSaved(true)
      toast.success('Saved to your wishlist')
    } catch {
      toast.error("Couldn't save it. Try again.")
    } finally {
      setBusy(false)
    }
  }

  async function handleBought() {
    if (!candidate || !analysis || busy) return
    setBusy(true)
    try {
      const wishItem = await saveCandidate()
      const item = await convertToBought(wishItem.id)
      queryClient.invalidateQueries({ queryKey: ['wishlist', userId] })
      queryClient.invalidateQueries({ queryKey: ['items', userId] })
      toast.success('Added to your wardrobe')
      navigate(`/item/${item.id}`)
    } catch {
      toast.error("Couldn't add it to your wardrobe. Try again.")
    } finally {
      setBusy(false)
    }
  }

  function startOver() {
    reset()
    setUrl('')
    setSaved(false)
    setPhoto(undefined)
  }

  return (
    <motion.main className="pb-24 lg:pb-10 lg:max-w-[720px]" {...PAGE}>
      {/* The wishlist lives here rather than in the nav (FEATURES.md) */}
      <ScreenHeader
        title="Should I buy this?"
        sub="Checked against what you already own."
        action={
          <button onClick={() => navigate('/wishlist')} className="link relative tap-target">
            Wishlist{considering > 0 && ` (${considering})`}
          </button>
        }
      />

      {!analysis && (
        <div className="px-5">
          <div role="group" aria-label="How to check" className="flex border border-ink divide-x divide-ink">
            {MODES.map((m) => (
              <button
                key={m.value}
                onClick={() => { setMode(m.value); reset() }}
                aria-pressed={mode === m.value}
                className={cn('flex-1 h-11 caps text-[15px]', mode === m.value ? 'bg-ink text-paper font-semibold' : 'active:bg-tint')}
              >
                {m.label}
              </button>
            ))}
          </div>

          {mode === 'link' ? (
            <div className="mt-6">
              <label>
                <span className="field-label">Product link</span>
                <input
                  type="url"
                  inputMode="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="Paste a link from a shop"
                  className="field"
                />
              </label>
              <button onClick={handleAnalyzeUrl} disabled={isLoading || !url.trim()} className="btn btn-solid w-full mt-4">
                {isLoading ? 'Checking…' : 'Check it'}
              </button>
            </div>
          ) : (
            <div className="mt-6">
              <input type="file" accept="image/*" ref={fileRef} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handlePhotoUpload(f) }} />
              <button onClick={() => fileRef.current?.click()} disabled={isLoading} className="btn btn-solid w-full">
                <CameraIcon />
                {isLoading ? 'Checking…' : 'Choose a photo'}
              </button>
              <p className="text-[15px] text-ink2 mt-3">A screenshot of the product page works. The photo is only read, never stored.</p>
            </div>
          )}
        </div>
      )}

      {isLoading && (
        <div className="px-5 mt-7">
          <div className="flex gap-4">
            <Skeleton className="w-[84px] h-[112px] flex-shrink-0" />
            <div className="flex-1 space-y-3 pt-1">
              <Skeleton className="h-9 w-3/4" />
              <Skeleton className="h-5 w-1/2" />
            </div>
          </div>
          <div className="mt-6 space-y-4">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10" />)}
          </div>
        </div>
      )}

      {analysis && candidate && (
        <>
          <AdvisorResult
            analysis={analysis}
            candidate={candidate}
            userItems={items}
            photo={photo}
            saved={saved}
            busy={busy}
            onSaveToWishlist={handleSaveToWishlist}
            onBought={handleBought}
          />
          <p className="px-5 mt-5">
            <button onClick={startOver} className="link relative tap-target">Check something else</button>
          </p>
        </>
      )}
    </motion.main>
  )
}
