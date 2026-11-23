import { useState, useRef } from 'react'
import toast from 'react-hot-toast'
import { readItemFromLink } from '@/lib/linkReader'
import { enrichFromText, enrichFromPhoto, groqFailureMessage } from '@/lib/groq'
import { useCreateItem } from '@/hooks/useItems'
import { clip, cn, compressImage, fileToDataUrl, safeHref, textList } from '@/lib/utils'
import { uploadImage } from '@/lib/data/images'
import { useAppStore } from '@/store/useAppStore'
import { DEMO_NO_PHOTOS, isDemo } from '@/lib/demo'
import ItemPhoto from '@/components/ui/ItemPhoto'
import { CameraIcon } from '@/components/ui/icons'
import type { Item, Category } from '@/types'

type Tab = 'link' | 'photo' | 'manual'

const TABS: Array<{ value: Tab; label: string }> = [
  { value: 'link', label: 'Link' },
  { value: 'photo', label: 'Photo' },
  { value: 'manual', label: 'By hand' },
]

const CATEGORIES: Category[] = ['tops', 'bottoms', 'footwear', 'outerwear', 'accessories']

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace(/[-_]/g, ' ')
const list = (words?: string[]) => (words?.length ? words.map(sentence).join(', ') : undefined)

interface Props {
  onSuccess: (item: Item) => void
}

export default function ItemIngestion({ onSuccess }: Props) {
  const [tab, setTab] = useState<Tab>('link')
  const [url, setUrl] = useState('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [isFilling, setIsFilling] = useState(false)
  const [uploadingImg, setUploadingImg] = useState(false)
  // The item being added. Link and Photo fill it in; By hand starts it empty. Either
  // way the owner sees and can correct it in the same form before anything is saved.
  const [draft, setDraft] = useState<Partial<Item> | null>(null)
  const [photoThumbs, setPhotoThumbs] = useState<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)
  const imgPickerRef = useRef<HTMLInputElement>(null)
  const userId = useAppStore((s) => s.user?.id ?? '')
  const createItem = useCreateItem()

  function switchTab(next: Tab) {
    setTab(next)
    setDraft(next === 'manual' ? {} : null)
    setPhotoThumbs([])
  }

  const edit = (patch: Partial<Item>) => setDraft((d) => ({ ...(d ?? {}), ...patch }))

  async function handleReadLink() {
    if (!url.trim()) return
    setIsAnalyzing(true)
    try {
      const read = await readItemFromLink(url)
      if (!read.ok) {
        if (read.reason === 'blocked') {
          switchTab('photo')
          toast.error('This shop blocks automatic reading. Upload a screenshot of the product instead.', { duration: 6000 })
        } else if (read.reason === 'unreadable') {
          toast.error("Couldn't read that page. Add the item by hand instead.")
        } else {
          toast.error(groqFailureMessage())
        }
        return
      }
      setDraft(read.item)
    } finally {
      setIsAnalyzing(false)
    }
  }

  async function handlePhotoUpload(files: File[]) {
    if (isDemo()) { toast.error(DEMO_NO_PHOTOS); return }
    setIsAnalyzing(true)
    try {
      const compressed = await Promise.all(files.map((file) => compressImage(file)))
      // Groq reads every photo inline; only the first is stored, as the item's image.
      const [dataUrls, imageUrl] = await Promise.all([
        Promise.all(compressed.map(fileToDataUrl)),
        uploadImage(compressed[0]),
      ])
      const data = await enrichFromPhoto(dataUrls)
      if (!data) {
        // The photo is already stored, so keep it and let the owner fill in the rest.
        setDraft({ image_url: imageUrl })
        toast.error(`${groqFailureMessage()}. Your photo is kept; fill in the details by hand.`, { duration: 6000 })
        return
      }
      setDraft({ ...data, image_url: imageUrl })
    } catch {
      toast.error("Couldn't upload those photos. Try again.")
    } finally {
      setIsAnalyzing(false)
    }
  }

  async function handlePickImage(file: File) {
    if (isDemo()) { toast.error(DEMO_NO_PHOTOS); return }
    setUploadingImg(true)
    try {
      const imageUrl = await uploadImage(await compressImage(file))
      edit({ image_url: imageUrl })
    } catch {
      toast.error("Couldn't upload that photo. Try again.")
    } finally {
      setUploadingImg(false)
    }
  }

  async function handleFillIn() {
    if (!draft?.name?.trim()) return
    setIsFilling(true)
    try {
      const data = await enrichFromText(draft.name)
      if (!data) { toast.error(groqFailureMessage()); return }
      // What the owner already typed or chose wins over the AI's guess.
      setDraft((d) => ({ ...data, ...Object.fromEntries(Object.entries(d ?? {}).filter(([, v]) => v !== undefined && v !== '')) }))
    } finally {
      setIsFilling(false)
    }
  }

  // The AI can name a category the app doesn't have; the Worker refuses those.
  const hasCategory = !!draft?.category && CATEGORIES.includes(draft.category)
  const missing = !draft?.name?.trim() ? 'Give it a name' : !hasCategory ? 'Choose a category' : null

  async function handleSave() {
    if (!draft || !draft.name?.trim() || !draft.category || !hasCategory) return
    try {
      const item = await createItem.mutateAsync({
        user_id: userId,
        // AI output, cut to what the Worker stores, so one long field can't fail the save.
        name: clip(draft.name, 200) ?? '',
        brand: clip(draft.brand, 120),
        source_url: safeHref(draft.source_url),
        image_url: safeHref(draft.image_url),
        color: textList(draft.color),
        pattern: clip(draft.pattern, 120),
        material: clip(draft.material, 200),
        fit: clip(draft.fit, 120),
        size: clip(draft.size, 40),
        category: draft.category,
        style_tags: textList(draft.style_tags),
        season: textList(draft.season) as Item['season'],
        occasion_tags: textList(draft.occasion_tags) as Item['occasion_tags'],
        care: clip(draft.care, 1000),
        wash_state: 'clean',
        wear_count: 0,
      })
      toast.success('Added to your wardrobe')
      onSuccess(item)
    } catch {
      toast.error("Couldn't save the item. Try again.")
    }
  }

  const details: Array<[string, string | undefined]> = draft
    ? [
        ['Colour', list(draft.color)],
        ['Pattern', draft.pattern ? sentence(draft.pattern) : undefined],
        ['Material', draft.material ? sentence(draft.material) : undefined],
        ['Fit', draft.fit ? sentence(draft.fit) : undefined],
        ['Style', list(draft.style_tags)],
        ['Occasions', list(draft.occasion_tags)],
        ['Season', list(draft.season)],
        ['Care', draft.care ? sentence(draft.care) : undefined],
      ]
    : []
  const hasDetails = details.some(([, v]) => v)

  return (
    <div className="px-5">
      <div role="group" aria-label="How to add" className="flex border border-ink divide-x divide-ink">
        {TABS.map((t) => (
          <button
            key={t.value}
            onClick={() => switchTab(t.value)}
            aria-pressed={tab === t.value}
            className={cn('flex-1 h-11 caps text-[15px]', tab === t.value ? 'bg-ink text-paper font-semibold' : 'active:bg-tint')}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'link' && (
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
          <button onClick={handleReadLink} disabled={isAnalyzing || !url.trim()} className={cn('btn w-full mt-4', !draft && 'btn-solid')}>
            {isAnalyzing ? 'Reading the page…' : draft ? 'Read it again' : 'Read the link'}
          </button>
          {!draft && (
            <p className="text-[15px] text-ink2 mt-3">
              Works with most shops. Myntra, AJIO and Flipkart block it, so use a screenshot under Photo for those.
            </p>
          )}
        </div>
      )}

      {tab === 'photo' && (
        <div className="mt-6">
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
          <button onClick={() => fileRef.current?.click()} disabled={isAnalyzing} className={cn('btn w-full', !draft && 'btn-solid')}>
            <CameraIcon />
            {isAnalyzing
              ? `Reading ${photoThumbs.length === 1 ? 'the photo' : `${photoThumbs.length} photos`}…`
              : draft ? 'Choose different photos' : 'Choose photos'}
          </button>
          {!draft && !isAnalyzing && (
            <p className="text-[15px] text-ink2 mt-3">
              Pick more than one if it helps, such as the item and a screenshot of its details. The first becomes its photo.
            </p>
          )}
          {photoThumbs.length > 1 && (
            <div className="flex gap-2 flex-wrap mt-4">
              {photoThumbs.map((src, i) => (
                <img key={i} src={src} alt="" className={cn('w-[54px] h-[66px] object-cover', isAnalyzing && 'animate-pulse')} />
              ))}
            </div>
          )}
        </div>
      )}

      <input
        type="file"
        accept="image/*"
        ref={imgPickerRef}
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) handlePickImage(f) }}
      />

      {/* The item, ready to check and correct. Nothing is saved until Save item. */}
      {draft && (
        <div className="mt-7 pt-5 border-t-2 border-ink">
          {tab !== 'manual' && <h2 className="display text-[30px] mb-5">Check the details</h2>}

          <div className="flex gap-4 items-start">
            <ItemPhoto src={draft.image_url} colors={draft.color} className="w-[84px] h-[112px] flex-shrink-0" />
            <div className="min-w-0 pt-1">
              <button onClick={() => imgPickerRef.current?.click()} disabled={uploadingImg} className="link">
                {uploadingImg ? 'Uploading…' : draft.image_url ? 'Change photo' : 'Add a photo'}
              </button>
              {!draft.image_url && (
                <p className="text-[15px] text-ink2 mt-1.5">
                  {tab === 'link' ? 'No photo came with this link.' : 'Optional. Its colour stands in until you add one.'}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-4 mt-5">
            <label>
              <span className="field-label">Name</span>
              <input type="text" value={draft.name ?? ''} onChange={(e) => edit({ name: e.target.value })} className="field" />
            </label>
            <div className="flex gap-4">
              <label className="flex-1">
                <span className="field-label">Brand</span>
                <input type="text" value={draft.brand ?? ''} onChange={(e) => edit({ brand: e.target.value })} className="field" />
              </label>
              <label className="w-24">
                <span className="field-label">Size</span>
                <input type="text" value={draft.size ?? ''} onChange={(e) => edit({ size: e.target.value })} placeholder="M, 32" className="field" />
              </label>
            </div>
            <div>
              <span className="field-label mb-2">Category</span>
              <div role="group" aria-label="Category" className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button
                    key={c}
                    onClick={() => edit({ category: c })}
                    aria-pressed={draft.category === c}
                    className={cn(
                      'h-11 px-3 border border-ink caps text-[15px]',
                      draft.category === c ? 'bg-ink text-paper font-semibold' : 'active:bg-tint'
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {tab === 'manual' && (
            <div className="mt-5">
              <button onClick={handleFillIn} disabled={!draft.name?.trim() || isFilling} className="btn w-full normal-case tracking-normal font-semibold">
                {isFilling ? 'Filling in…' : 'Fill in the rest from the name'}
              </button>
              <p className="text-[15px] text-ink2 mt-2">Optional. The AI guesses colour, material and occasions from the name.</p>
            </div>
          )}

          {hasDetails && (
            <dl className="mt-6 border-t-2 border-ink">
              {details.map(([name, value]) =>
                value ? (
                  <div key={name} className="row">
                    <dt className="caps text-[15px] text-ink2 flex-shrink-0">{name}</dt>
                    <dd className="font-semibold text-right">{value}</dd>
                  </div>
                ) : null
              )}
            </dl>
          )}

          <div className="mt-6">
            {missing && <p className="text-[15px] text-ink2 mb-2">{missing} to save.</p>}
            <div className="grid grid-cols-[1.4fr_1fr] gap-2">
              <button onClick={handleSave} disabled={!!missing || createItem.isPending} className="btn btn-solid px-2">
                {createItem.isPending ? 'Saving…' : 'Save item'}
              </button>
              <button onClick={() => switchTab(tab)} disabled={createItem.isPending} className="btn px-2">
                {tab === 'manual' ? 'Clear' : 'Discard'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
