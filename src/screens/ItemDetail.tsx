import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useParams } from 'react-router-dom'
import { useItem, useUpdateWashState, useDeleteItem, useUpdateItem, useIncrementWearCount } from '@/hooks/useItems'
import { useOutfits } from '@/hooks/useOutfits'
import BottomSheet from '@/components/ui/BottomSheet'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Skeleton from '@/components/ui/Skeleton'
import { formatDate, daysAgo, compressImage } from '@/lib/utils'
import { uploadImage } from '@/lib/data/images'
import toast from 'react-hot-toast'
import type { WashState, Category } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

const WASH_OPTIONS: { value: WashState; label: string; icon: string }[] = [
  { value: 'clean', label: 'Clean', icon: '✓' },
  { value: 'worn', label: 'Wore it', icon: '↺' },
  // U+FE0E keeps ⚠ a text glyph; without it iOS draws a yellow emoji.
  { value: 'needs_wash', label: 'Needs wash', icon: '⚠︎' },
]

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

const CATEGORIES: Category[] = ['tops', 'bottoms', 'footwear', 'outerwear', 'accessories']

export default function ItemDetail() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { data: item, isLoading } = useItem(id ?? '')
  const { data: allOutfits = [] } = useOutfits()
  const updateWashState = useUpdateWashState()
  const updateItem = useUpdateItem()
  const deleteItem = useDeleteItem()
  const incrementWear = useIncrementWearCount()
  const imgRef = useRef<HTMLInputElement>(null)
  const [uploadingImg, setUploadingImg] = useState(false)
  const [imgError, setImgError] = useState(false)
  const [showActions, setShowActions] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  // Deleting asks once more, inside the same sheet. Reset on open, not on close,
  // so the sheet doesn't swap back to the menu while it slides away.
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [editForm, setEditForm] = useState({ name: '', brand: '', size: '', category: '' as Category | '' })

  const itemOutfits = allOutfits.filter((o) => o.item_ids.includes(id ?? ''))

  async function handleImagePick(file: File) {
    if (!id) return
    setUploadingImg(true)
    try {
      const imageUrl = await uploadImage(await compressImage(file))
      await updateItem.mutateAsync({ id, data: { image_url: imageUrl } })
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
      if (state === 'worn' && item?.wash_state !== 'worn') {
        await incrementWear.mutateAsync(id)
        toast.success('Wear logged')
      } else {
        await updateWashState.mutateAsync({ id, state: state as WashState })
      }
    } catch {
      toast.error('Failed to update')
    }
  }

  function openEdit() {
    if (!item) return
    setEditForm({ name: item.name, brand: item.brand ?? '', size: item.size ?? '', category: item.category })
    setShowActions(false)
    setShowEdit(true)
  }

  async function handleSaveEdit() {
    if (!id || !item) return
    try {
      await updateItem.mutateAsync({
        id,
        data: {
          name: editForm.name.trim() || item.name,
          brand: editForm.brand.trim() || undefined,
          size: editForm.size.trim() || undefined,
          category: (editForm.category as Category) || item.category,
        },
      })
      toast.success('Updated')
      setShowEdit(false)
    } catch {
      toast.error('Failed to update')
    }
  }

  function openActions() {
    setConfirmingDelete(false)
    setShowActions(true)
  }

  async function handleDelete() {
    if (!id) return
    try {
      await deleteItem.mutateAsync(id)
      setShowActions(false)
      toast.success('Item deleted')
      // replace: Back must not land on an item that no longer exists.
      navigate('/wardrobe', { replace: true })
    } catch {
      toast.error('Failed to delete item')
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
    <>
      <motion.div className="relative pb-[72px] lg:pb-10 min-h-screen" {...PAGE}>
        {/* Hidden file input */}
        <input type="file" accept="image/*" ref={imgRef} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImagePick(f) }} />

        {/* Hero image — tappable to change/add photo */}
        <button onClick={() => imgRef.current?.click()} disabled={uploadingImg} className="w-full h-[380px] block relative">
          {item.image_url && !imgError ? (
            <img src={item.image_url} alt={item.name} className="w-full h-full object-cover block" onError={() => setImgError(true)} />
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
              <div className="w-8 h-8 border-2 border-text1 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </button>

        {/* Float buttons over image */}
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="tap-target absolute top-[52px] left-5 z-10 w-9 h-9 bg-black/60 backdrop-blur-md rounded-full flex items-center justify-center text-text1"
        >
          <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 1L2 7.5 8 14"/>
          </svg>
        </button>
        <button
          onClick={openActions}
          aria-label="Item actions"
          className="tap-target absolute top-[52px] right-5 z-10 w-9 h-9 bg-black/60 backdrop-blur-md rounded-full flex items-center justify-center text-text1"
        >
          <svg width="16" height="4" viewBox="0 0 16 4" fill="currentColor" aria-hidden="true">
            <circle cx="2" cy="2" r="1.5"/><circle cx="8" cy="2" r="1.5"/><circle cx="14" cy="2" r="1.5"/>
          </svg>
        </button>

        {/* Floating detail card */}
        <div className="bg-surface rounded-t-[24px] -mt-20 relative z-10 px-5 pb-10 min-h-[520px]">
          <div className="w-9 h-1 bg-border rounded-full mx-auto my-3.5" />

          <h1 className="font-display font-light text-[24px] text-text1 tracking-[-0.01em] leading-tight mb-1">{item.name}</h1>
          <p className="font-body text-[13px] text-text2 mb-4">{item.brand}</p>

          {/* Metadata */}
          <div className="flex flex-wrap items-center gap-2.5 mb-4">
            {item.color.length > 0 && (
              <div className="flex items-center gap-1.5 font-body text-[13px] text-text2">
                {/* The garment's own colour comes from item data, so it is an SVG fill rather than a
                    class. off-white and cream are not CSS colour names; Linen Cream stands in. */}
                <svg width="18" height="18" viewBox="0 0 18 18" className="flex-shrink-0" aria-hidden="true">
                  {item.color[0] === 'off-white' || item.color[0] === 'cream' ? (
                    <circle cx="9" cy="9" r="8.5" className="fill-text1 stroke-border" strokeWidth="1" />
                  ) : (
                    <circle cx="9" cy="9" r="8.5" fill={item.color[0]} className="stroke-border" strokeWidth="1" />
                  )}
                </svg>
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
              { label: 'Total wears', value: plural(item.wear_count, 'time') },
              { label: 'In outfits', value: plural(itemOutfits.length, 'outfit') },
            ].map((s, i, arr) => (
              <div key={s.label} className={`flex-1 text-center py-1 ${i < arr.length - 1 ? 'border-r border-border' : ''}`}>
                <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-1.5">{s.label}</p>
                <p className="font-display font-light text-[18px] text-text1">{s.value}</p>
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

      {/* Action sheet */}
      <BottomSheet isOpen={showActions} onClose={() => setShowActions(false)}>
        {confirmingDelete ? (
          <div>
            <p className="font-display font-light text-[22px] text-text1 leading-tight mb-2">Delete “{item.name}”?</p>
            <p className="font-body text-[13px] text-text2 leading-relaxed mb-5">
              {itemOutfits.length === 0
                ? "This can't be undone."
                : itemOutfits.length === 1
                  ? "It's also removed from 1 outfit, which keeps its other pieces."
                  : `It's also removed from ${itemOutfits.length} outfits, which keep their other pieces.`}
            </p>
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
                disabled={deleteItem.isPending}
                className="flex-1 h-11 bg-danger-bg border border-danger-border text-danger font-body font-medium text-[13px] rounded-[10px] disabled:opacity-50"
              >
                {deleteItem.isPending ? 'Deleting...' : 'Delete item'}
              </motion.button>
            </div>
          </div>
        ) : (
          <>
            <button
              onClick={openEdit}
              className="w-full h-[52px] flex items-center gap-3 font-body text-[15px] text-text1 border-b border-border"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-text2">
                <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
              </svg>
              Edit item
            </button>
            <button
              onClick={() => setConfirmingDelete(true)}
              className="w-full h-[52px] flex items-center gap-3 font-body text-[15px] text-danger"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
              </svg>
              Delete item
            </button>
          </>
        )}
      </BottomSheet>

      {/* Edit sheet */}
      <BottomSheet isOpen={showEdit} onClose={() => setShowEdit(false)}>
        <p className="font-display font-light text-[20px] text-text1 mb-5">Edit item</p>
        <div className="flex flex-col gap-3 mb-5">
          <input
            type="text"
            value={editForm.name}
            onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="Item name"
            className="bg-surface2 border border-border rounded-xl px-4 py-3.5 text-text1 font-body text-sm placeholder:text-text2 focus:border-accent outline-none"
          />
          <div className="flex gap-3">
            <input
              type="text"
              value={editForm.brand}
              onChange={(e) => setEditForm((f) => ({ ...f, brand: e.target.value }))}
              placeholder="Brand"
              className="flex-1 bg-surface2 border border-border rounded-xl px-4 py-3.5 text-text1 font-body text-sm placeholder:text-text2 focus:border-accent outline-none"
            />
            <input
              type="text"
              value={editForm.size}
              onChange={(e) => setEditForm((f) => ({ ...f, size: e.target.value }))}
              placeholder="Size"
              className="w-24 bg-surface2 border border-border rounded-xl px-4 py-3.5 text-text1 font-body text-sm placeholder:text-text2 focus:border-accent outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setEditForm((f) => ({ ...f, category: c }))}
                className={`font-body font-medium text-xs px-3 py-1.5 rounded-full border capitalize transition-colors ${
                  editForm.category === c ? 'border-accent text-accent bg-accent-bg' : 'border-border text-text2 bg-surface2'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={handleSaveEdit}
          disabled={updateItem.isPending}
          className="w-full h-[52px] bg-accent text-bg font-body font-medium text-[15px] rounded-xl disabled:opacity-50"
        >
          {updateItem.isPending ? 'Saving...' : 'Save'}
        </motion.button>
      </BottomSheet>
    </>
  )
}
