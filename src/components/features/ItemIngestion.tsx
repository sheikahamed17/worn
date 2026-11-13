import { useState, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import toast from 'react-hot-toast'
import { scrapeUrl } from '@/lib/scraper'
import { enrichFromText, enrichFromPhoto, groqFailureMessage } from '@/lib/groq'
import { useCreateItem } from '@/hooks/useItems'
import { compressImage, fileToDataUrl } from '@/lib/utils'
import { uploadImage } from '@/lib/data/images'
import { useAppStore } from '@/store/useAppStore'
import type { Item, Category } from '@/types'

type Tab = 'link' | 'photo' | 'manual'

const CATEGORIES: Category[] = ['tops', 'bottoms', 'footwear', 'outerwear', 'accessories']
const SIZE_CATS: Category[] = ['tops', 'bottoms', 'footwear', 'outerwear']
const BLOCKS_SCRAPING = /ajio\.com|myntra\.com|flipkart\.com/i

interface Props {
  onSuccess: (item: Item) => void
}

export default function ItemIngestion({ onSuccess }: Props) {
  const [tab, setTab] = useState<Tab>('link')
  const [url, setUrl] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [uploadingImg, setUploadingImg] = useState(false)
  const [preview, setPreview] = useState<Partial<Item> | null>(null)
  const [showSizePrompt, setShowSizePrompt] = useState(false)
  const [photoThumbs, setPhotoThumbs] = useState<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const imgPickerRef = useRef<HTMLInputElement>(null)
  const userId = useAppStore((s) => s.user?.id ?? '')
  const createItem = useCreateItem()

  async function handleAnalyzeUrl() {
    if (!url.trim()) return
    setIsAnalyzing(true)
    try {
      const { text, imageUrl } = await scrapeUrl(url)
      if (!text) {
        if (BLOCKS_SCRAPING.test(url)) {
          setTab('photo')
          toast('This site blocks scraping — screenshot the product and upload it here', { icon: '📷', duration: 5000 })
        } else {
          toast.error("Couldn't read that page — try the Manual tab")
        }
        return
      }
      const data = await enrichFromText(text)
      if (!data) { toast.error('AI extraction failed — try the Manual tab'); return }
      const resolvedImage = imageUrl || data.image_url || undefined
      setPreview({ ...data, source_url: url, image_url: resolvedImage })
      if (!resolvedImage && /amazon\./i.test(url)) {
        toast("Amazon blocks image fetching — tap the photo icon to add one", { icon: '📷' })
      }
    } finally {
      setIsAnalyzing(false)
    }
  }

  async function handlePhotoUpload(files: File[]) {
    setIsAnalyzing(true)
    try {
      const compressed = await Promise.all(files.map((file) => compressImage(file)))
      // Groq reads every photo inline; only the first is stored, as the item's image.
      const [dataUrls, imageUrl] = await Promise.all([
        Promise.all(compressed.map(fileToDataUrl)),
        uploadImage(compressed[0]),
      ])
      const data = await enrichFromPhoto(dataUrls)
      if (!data) { toast.error(groqFailureMessage()); return }
      setPreview({ ...data, image_url: imageUrl })
    } catch {
      toast.error('Upload failed')
    } finally {
      setIsAnalyzing(false)
    }
  }

  // Upload image for the result card (when no image was found automatically)
  async function handlePickImage(file: File) {
    setUploadingImg(true)
    try {
      const imageUrl = await uploadImage(await compressImage(file))
      setPreview((p) => p ? { ...p, image_url: imageUrl } : p)
    } catch {
      toast.error('Upload failed')
    } finally {
      setUploadingImg(false)
    }
  }

  async function doActualSave() {
    if (!preview || !preview.name || !preview.category) return
    try {
      const item = await createItem.mutateAsync({
        user_id: userId,
        name: preview.name,
        brand: preview.brand,
        source_url: preview.source_url,
        image_url: preview.image_url,
        color: preview.color ?? [],
        pattern: preview.pattern,
        material: preview.material,
        fit: preview.fit,
        size: preview.size,
        category: preview.category,
        style_tags: preview.style_tags ?? [],
        season: preview.season ?? [],
        occasion_tags: preview.occasion_tags ?? [],
        care: preview.care,
        wash_state: 'clean',
        wear_count: 0,
      })
      toast.success('Item added!')
      onSuccess(item)
    } catch {
      toast.error('Failed to save item')
    }
  }

  async function handleSave() {
    if (!preview || !preview.name || !preview.category) {
      toast.error('Name and category are required')
      return
    }
    if (SIZE_CATS.includes(preview.category) && !preview.size && !showSizePrompt) {
      setShowSizePrompt(true)
      return
    }
    await doActualSave()
  }

  const tabs: Tab[] = ['link', 'photo', 'manual']

  return (
    <div>
      {/* Tab bar */}
      <div className="flex border-b border-border mb-6">
        {tabs.map((t) => (
          <button
            key={t}
            onClick={() => { setTab(t); setPreview(null); setShowSizePrompt(false); setPhotoThumbs([]) }}
            className={`flex-1 text-center py-3 font-body font-medium text-[14px] relative capitalize transition-colors ${
              tab === t ? 'text-accent' : 'text-text2'
            }`}
          >
            {t}
            {tab === t && (
              <span className="absolute bottom-[-0.5px] left-0 right-0 h-0.5 bg-accent" />
            )}
          </button>
        ))}
      </div>

      <div className="px-5">
        {/* LINK TAB */}
        {tab === 'link' && (
          <div>
            <div className="flex items-center gap-3 bg-surface2 border border-border rounded-xl px-4 py-3.5 mb-3.5">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-text2 flex-shrink-0">
                <path d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71"/>
              </svg>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Paste product link..."
                className="flex-1 bg-transparent font-body text-[14px] text-text1 placeholder:text-text2 outline-none"
              />
            </div>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={handleAnalyzeUrl}
              disabled={isAnalyzing || !url}
              className="w-full h-[52px] bg-accent text-bg font-body font-medium text-[15px] rounded-xl flex items-center justify-center gap-2 mb-6 disabled:opacity-50"
            >
              {!isAnalyzing && (
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>
                </svg>
              )}
              {isAnalyzing ? 'Analysing...' : 'Analyse with AI'}
            </motion.button>
          </div>
        )}

        {/* PHOTO TAB */}
        {tab === 'photo' && (
          <div>
            <input
              type="file"
              accept="image/*"
              multiple
              ref={fileRef}
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? [])
                if (!files.length) return
                setPhotoThumbs(files.map((f) => URL.createObjectURL(f)))
                handlePhotoUpload(files)
              }}
            />
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => fileRef.current?.click()}
              disabled={isAnalyzing}
              className="w-full bg-surface2 border border-dashed border-border rounded-xl flex flex-col items-center justify-center gap-2.5 mb-3 py-7"
            >
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-text2">
                <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/>
              </svg>
              <p className="font-body text-text2 text-[14px]">
                {isAnalyzing ? `Analysing ${photoThumbs.length} photo${photoThumbs.length !== 1 ? 's' : ''}...` : 'Tap to upload photos'}
              </p>
              {!isAnalyzing && (
                <p className="font-body text-text2 text-[12px] px-6 text-center">
                  Select multiple — e.g. product photo + style details screenshot
                </p>
              )}
            </motion.button>

            {/* Thumbnails */}
            {photoThumbs.length > 0 && (
              <div className="flex gap-2 flex-wrap mb-4">
                {photoThumbs.map((src, i) => (
                  <div key={i} className="relative w-[72px] h-[72px] rounded-xl overflow-hidden border border-border flex-shrink-0">
                    <img src={src} alt="" className="w-full h-full object-cover" />
                    {isAnalyzing && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <div className="w-4 h-4 border-2 border-text1 border-t-transparent rounded-full animate-spin" />
                      </div>
                    )}
                  </div>
                ))}
                {!isAnalyzing && !preview && (
                  <button
                    onClick={() => fileRef.current?.click()}
                    aria-label="Add more photos"
                    className="w-[72px] h-[72px] rounded-xl border border-dashed border-border bg-surface2 flex items-center justify-center flex-shrink-0"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-text2" aria-hidden="true">
                      <path d="M12 5v14M5 12h14"/>
                    </svg>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* MANUAL TAB */}
        {tab === 'manual' && (
          <div className="flex flex-col gap-3 mb-6">
            <input
              type="text"
              value={preview?.name ?? ''}
              onChange={(e) => setPreview((p) => ({ ...p, name: e.target.value }))}
              placeholder="Item name *"
              className="bg-surface2 border border-border rounded-xl px-4 py-3.5 text-text1 font-body text-sm placeholder:text-text2 focus:border-accent outline-none"
            />
            <div className="flex gap-3">
              <input
                type="text"
                value={preview?.brand ?? ''}
                onChange={(e) => setPreview((p) => ({ ...p, brand: e.target.value }))}
                placeholder="Brand"
                className="flex-1 bg-surface2 border border-border rounded-xl px-4 py-3.5 text-text1 font-body text-sm placeholder:text-text2 focus:border-accent outline-none"
              />
              <input
                type="text"
                value={preview?.size ?? ''}
                onChange={(e) => setPreview((p) => ({ ...p, size: e.target.value }))}
                placeholder="Size"
                className="w-24 bg-surface2 border border-border rounded-xl px-4 py-3.5 text-text1 font-body text-sm placeholder:text-text2 focus:border-accent outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setPreview((p) => ({ ...p, category: c }))}
                  className={`font-body font-medium text-xs px-3 py-1.5 rounded-full border capitalize transition-colors ${
                    preview?.category === c ? 'border-accent text-accent bg-accent-bg' : 'border-border text-text2 bg-surface2'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                if (preview?.name) enrichFromText(preview.name).then((d) => { if (d) setPreview((p) => ({ ...p, ...d })) })
              }}
              className="w-full h-[52px] bg-transparent border border-border text-text1 font-body font-medium text-[15px] rounded-xl"
            >
              Auto-fill with AI
            </motion.button>
          </div>
        )}

        {/* Hidden picker for adding image to result card */}
        <input
          type="file"
          accept="image/*"
          ref={imgPickerRef}
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) handlePickImage(f) }}
        />

        {/* RESULT CARD */}
        <AnimatePresence>
          {preview && (
            <motion.div
              className="bg-surface border border-border rounded-2xl overflow-hidden mb-4"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <div className="w-9 h-1 bg-border rounded-full mx-auto mt-3" />
              <div className="flex gap-3.5 p-4 items-start">
                {/* Tappable image — opens picker if no image yet */}
                <button
                  onClick={() => imgPickerRef.current?.click()}
                  disabled={uploadingImg}
                  className="w-[72px] h-[72px] rounded-xl overflow-hidden flex-shrink-0 border border-border relative"
                >
                  {preview.image_url ? (
                    <img src={preview.image_url} alt={preview.name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-surface2 flex flex-col items-center justify-center gap-1">
                      {uploadingImg ? (
                        <div className="w-4 h-4 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-text2">
                            <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/>
                          </svg>
                          <span className="font-body text-[10px] text-text2">Add photo</span>
                        </>
                      )}
                    </div>
                  )}
                  {/* Edit overlay when image exists */}
                  {preview.image_url && (
                    <div className="absolute inset-0 bg-black/0 active:bg-black/30 transition-colors flex items-center justify-center">
                      <div className="opacity-0 active:opacity-100 transition-opacity bg-black/60 rounded-full p-1">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-text1" aria-hidden="true">
                          <path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/>
                        </svg>
                      </div>
                    </div>
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <p className="font-display font-light text-text1 text-[18px] mb-0.5 truncate">{preview.name}</p>
                  <p className="font-body text-text2 text-[13px]">{[preview.brand, preview.size].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              <div className="border-t border-border">
                {[
                  { label: 'Category', value: preview.category },
                  { label: 'Size', value: preview.size },
                  { label: 'Color', value: preview.color?.join(', ') },
                  { label: 'Material', value: preview.material },
                  { label: 'Fit', value: preview.fit },
                  { label: 'Style tags', tags: preview.style_tags },
                  { label: 'Occasion', tags: preview.occasion_tags },
                ].filter((r) => r.value || r.tags?.length).map((row) => (
                  <div key={row.label} className="flex items-center justify-between px-4 py-3.5 border-b border-border last:border-b-0">
                    <span className="font-body font-medium text-[12px] text-text2 capitalize">{row.label}</span>
                    {row.tags ? (
                      <div className="flex gap-1.5 flex-wrap justify-end max-w-[60%]">
                        {row.tags.map((t) => (
                          <span key={t} className="bg-surface2 border border-border text-text2 font-body font-medium text-[12px] px-2.5 py-0.5 rounded-full capitalize">{t}</span>
                        ))}
                      </div>
                    ) : (
                      <span className="font-body text-[13px] text-text1 capitalize">{row.value}</span>
                    )}
                  </div>
                ))}
              </div>
              {showSizePrompt && (
                <div className="px-4 py-3 border-t border-border flex items-center gap-3">
                  <span className="font-body font-medium text-[12px] text-text2 w-14 flex-shrink-0">Size</span>
                  <input
                    autoFocus
                    type="text"
                    value={preview?.size ?? ''}
                    onChange={(e) => setPreview((p) => p ? { ...p, size: e.target.value || undefined } : p)}
                    placeholder="e.g. M, L, 32, 10"
                    className="flex-1 bg-surface2 border border-border rounded-xl px-3 py-2.5 text-text1 font-body text-sm placeholder:text-text2 focus:border-accent outline-none"
                  />
                </div>
              )}
              <div className="flex gap-2.5 p-4 border-t border-border">
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={handleSave}
                  disabled={createItem.isPending}
                  className="flex-1 h-11 bg-accent text-bg font-body font-medium text-[13px] rounded-[10px]"
                >
                  {createItem.isPending ? 'Saving...' : showSizePrompt ? 'Save' : 'Looks right'}
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  onClick={showSizePrompt ? doActualSave : () => { setPreview(null); setShowSizePrompt(false) }}
                  disabled={createItem.isPending}
                  className="flex-1 h-11 bg-transparent border border-border text-text1 font-body font-medium text-[13px] rounded-[10px]"
                >
                  {showSizePrompt ? 'Skip size' : 'Discard'}
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
