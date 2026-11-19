import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate, useParams } from 'react-router-dom'
import { useItem, useUpdateWashState, useDeleteItem, useUpdateItem, useIncrementWearCount } from '@/hooks/useItems'
import { useOutfits } from '@/hooks/useOutfits'
import BottomSheet from '@/components/ui/BottomSheet'
import SegmentedControl from '@/components/ui/SegmentedControl'
import Skeleton from '@/components/ui/Skeleton'
import ItemPhoto from '@/components/ui/ItemPhoto'
import PhotoBar from '@/components/ui/PhotoBar'
import Stitch from '@/components/ui/Stitch'
import { CameraIcon, TubIcon } from '@/components/ui/icons'
import { cn, daysAgo, compressImage } from '@/lib/utils'
import { uploadImage } from '@/lib/data/images'
import { DEMO_NO_PHOTOS, isDemo } from '@/lib/demo'
import toast from 'react-hot-toast'
import type { WashState, Category } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

const WASH_OPTIONS = [
  { value: 'clean', label: 'Clean', icon: <TubIcon state="clean" /> },
  { value: 'worn', label: 'Wore it', icon: <TubIcon state="worn" /> },
  { value: 'needs_wash', label: 'Needs wash', icon: <TubIcon state="needs_wash" /> },
]

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/[-_]/g, ' ')
const list = (words: string[]) => words.map(sentence).join(', ')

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
  const [showActions, setShowActions] = useState(false)
  const [showEdit, setShowEdit] = useState(false)
  // Deleting asks once more, inside the same sheet. Reset on open, not on close,
  // so the sheet doesn't swap back to the menu while it slides away.
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [editForm, setEditForm] = useState({ name: '', brand: '', size: '', category: '' as Category | '' })

  const itemOutfits = allOutfits.filter((o) => o.item_ids.includes(id ?? ''))

  async function handleImagePick(file: File) {
    if (!id) return
    if (isDemo()) { toast.error(DEMO_NO_PHOTOS); return }
    setUploadingImg(true)
    try {
      const imageUrl = await uploadImage(await compressImage(file))
      await updateItem.mutateAsync({ id, data: { image_url: imageUrl } })
      toast.success('Photo saved')
    } catch {
      toast.error("Couldn't save that photo. Try again.")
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
      toast.error("Couldn't update the wash state. Try again.")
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
      toast.success('Saved')
      setShowEdit(false)
    } catch {
      toast.error("Couldn't save your changes. Try again.")
    }
  }

  function openActions() {
    setConfirmingDelete(false)
    setShowActions(true)
  }

  function pickPhoto() {
    setShowActions(false)
    imgRef.current?.click()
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
      toast.error("Couldn't delete this item. Try again.")
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen">
        <Skeleton className="w-full h-[400px]" />
        <div className="px-5 pt-12">
          <Skeleton className="h-11 w-2/3 mb-3" />
          <Skeleton className="h-5 w-1/3" />
        </div>
      </div>
    )
  }

  if (!item) {
    return (
      <div className="min-h-screen px-5 pt-24">
        <p className="display text-[30px]">This item isn't in your wardrobe</p>
        <p className="text-ink2 mt-3">It may have been deleted.</p>
        <button onClick={() => navigate('/wardrobe')} className="btn btn-solid mt-6">Back to wardrobe</button>
      </div>
    )
  }

  const hasPhoto = !!item.image_url
  const facts: Array<[string, string | undefined]> = [
    ['Last worn', item.last_worn_at ? daysAgo(item.last_worn_at) : 'Never'],
    ['Total wears', plural(item.wear_count, 'time')],
    ['Colour', item.color.length ? list(item.color) : undefined],
    ['Pattern', item.pattern ? sentence(item.pattern) : undefined],
    ['Size', item.size],
    ['Material', item.material ? sentence(item.material) : undefined],
    ['Fit', item.fit ? sentence(item.fit) : undefined],
    ['Occasions', item.occasion_tags.length ? list(item.occasion_tags) : undefined],
    ['Style', item.style_tags.length ? list(item.style_tags) : undefined],
    ['Season', item.season.length ? list(item.season) : undefined],
    ['Care', item.care ? sentence(item.care) : undefined],
  ]

  return (
    <>
      <motion.main className="pb-24 lg:pb-10 min-h-screen lg:grid lg:grid-cols-2 lg:items-start" {...PAGE}>
        <input type="file" accept="image/*" ref={imgRef} className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleImagePick(f) }} />

        {/* Lead: the photograph, or a block of the item's colour asking for one.
            Desktop: it holds the left half while the details scroll beside it. */}
        <div className="lg:sticky lg:top-0">
        <div className="relative">
          <PhotoBar onBack={() => navigate(-1)} onActions={openActions} actionsLabel="Item actions" />
          <ItemPhoto
            src={item.image_url}
            colors={item.color}
            alt={item.name}
            className={cn('w-full lg:h-[calc(100vh-30px)]', hasPhoto ? 'h-[400px]' : 'h-[280px]')}
          />
          {!hasPhoto && (
            <div className="absolute inset-0 flex items-center justify-center">
              <button onClick={pickPhoto} disabled={uploadingImg} className="btn border-dashed bg-paper">
                <CameraIcon />
                {uploadingImg ? 'Saving photo…' : 'Add a photo'}
              </button>
            </div>
          )}
          {hasPhoto && uploadingImg && (
            <p className="absolute bottom-0 inset-x-0 bg-paper caps text-[14px] px-5 py-2">Saving photo…</p>
          )}
        </div>
        <Stitch />
        </div>

        <div className="px-5 pt-5 lg:px-10 lg:pt-14">
          <h1 className="display text-[46px]">{item.name}</h1>
          <p className="text-ink2 mt-2">{[item.brand, sentence(item.category)].filter(Boolean).join(' · ')}</p>

          <div className="mt-5">
            <SegmentedControl label="Wash state" options={WASH_OPTIONS} value={item.wash_state} onChange={handleWashChange} />
          </div>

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
            <h2 className="display text-[30px]">In outfits</h2>
            {itemOutfits.length === 0 ? (
              <p className="text-ink2 mt-3">
                Not in an outfit yet.{' '}
                <button onClick={() => navigate('/outfits/new')} className="link text-ink">Build one</button>
              </p>
            ) : (
              <ul className="mt-3 border-t-2 border-ink">
                {itemOutfits.map((o) => (
                  <li key={o.id}>
                    <button onClick={() => navigate(`/outfits/${o.id}`)} className="row w-full text-left min-h-[48px]">
                      <span className="font-semibold">{o.name}</span>
                      <span className="text-ink2 flex-shrink-0 tabular-nums">
                        {o.last_worn_at ? daysAgo(o.last_worn_at) : 'Not worn yet'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </motion.main>

      {/* Action sheet */}
      <BottomSheet isOpen={showActions} onClose={() => setShowActions(false)}>
        {confirmingDelete ? (
          <div>
            <p className="display text-[30px]">Delete “{item.name}”?</p>
            <p className="text-ink2 mt-3 mb-6">
              {itemOutfits.length === 0
                ? "This can't be undone."
                : itemOutfits.length === 1
                  ? "It's also removed from 1 outfit, which keeps its other pieces."
                  : `It's also removed from ${itemOutfits.length} outfits, which keep their other pieces.`}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setShowActions(false)} className="btn">Cancel</button>
              <button onClick={handleDelete} disabled={deleteItem.isPending} className="btn btn-red">
                {deleteItem.isPending ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        ) : (
          <div className="border-t-2 border-ink">
            <button onClick={openEdit} className="row w-full text-left min-h-[52px] font-semibold">Edit details</button>
            <button onClick={pickPhoto} className="row w-full text-left min-h-[52px] font-semibold">
              {hasPhoto ? 'Change photo' : 'Add a photo'}
            </button>
            <button onClick={() => setConfirmingDelete(true)} className="row w-full text-left min-h-[52px] font-semibold text-red">
              Delete item
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Edit sheet */}
      <BottomSheet isOpen={showEdit} onClose={() => setShowEdit(false)}>
        <p className="display text-[30px] mb-5">Edit details</p>
        <div className="flex flex-col gap-4 mb-6">
          <label>
            <span className="field-label">Name</span>
            <input type="text" value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} className="field" />
          </label>
          <div className="flex gap-4">
            <label className="flex-1">
              <span className="field-label">Brand</span>
              <input type="text" value={editForm.brand} onChange={(e) => setEditForm((f) => ({ ...f, brand: e.target.value }))} className="field" />
            </label>
            <label className="w-24">
              <span className="field-label">Size</span>
              <input type="text" value={editForm.size} onChange={(e) => setEditForm((f) => ({ ...f, size: e.target.value }))} className="field" />
            </label>
          </div>
          <div>
            <span className="field-label mb-2">Category</span>
            <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setEditForm((f) => ({ ...f, category: c }))}
                  aria-pressed={editForm.category === c}
                  className={cn(
                    'h-11 px-3 border border-ink caps text-[15px]',
                    editForm.category === c ? 'bg-ink text-paper font-semibold' : 'active:bg-tint'
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        </div>
        <button onClick={handleSaveEdit} disabled={updateItem.isPending} className="btn btn-solid w-full">
          {updateItem.isPending ? 'Saving…' : 'Save'}
        </button>
      </BottomSheet>
    </>
  )
}
