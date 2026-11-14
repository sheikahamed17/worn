import { useState } from 'react'
import toast from 'react-hot-toast'
import { useItems } from '@/hooks/useItems'
import { useCreateOutfit } from '@/hooks/useOutfits'
import { useWeather } from '@/hooks/useWeather'
import { useAppStore } from '@/store/useAppStore'
import { composeOutfit, groqFailureMessage } from '@/lib/groq'
import { cn } from '@/lib/utils'
import ItemPhoto from '@/components/ui/ItemPhoto'
import WashBadge from '@/components/ui/WashBadge'
import { CheckIcon, CloseIcon } from '@/components/ui/icons'
import type { Item, Outfit, Occasion, Category } from '@/types'

const OCCASIONS: Occasion[] = ['casual', 'work', 'formal', 'gym', 'party', 'date', 'travel']
const CAT_TABS: Array<Category | 'all'> = ['all', 'tops', 'bottoms', 'footwear', 'outerwear', 'accessories']

interface Props {
  onSuccess: (outfit: Outfit) => void
}

export default function OutfitComposer({ onSuccess }: Props) {
  const { data: items = [] } = useItems()
  const createOutfit = useCreateOutfit()
  const userId = useAppStore((s) => s.user?.id ?? '')
  const [name, setName] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [occasions, setOccasions] = useState<Occasion[]>([])
  const [catTab, setCatTab] = useState<Category | 'all'>('all')
  const { data: weather } = useWeather()
  const [isGenerating, setIsGenerating] = useState(false)
  const [reasoning, setReasoning] = useState('')

  const selectedItems = selectedIds.map((id) => items.find((i) => i.id === id)).filter(Boolean) as Item[]
  const filteredItems = catTab === 'all' ? items : items.filter((i) => i.category === catTab)

  function toggleItem(item: Item) {
    setSelectedIds((prev) => prev.includes(item.id) ? prev.filter((id) => id !== item.id) : [...prev, item.id])
  }

  function toggleOccasion(occ: Occasion) {
    setOccasions((prev) => prev.includes(occ) ? prev.filter((o) => o !== occ) : [...prev, occ])
  }

  async function handleGenerate() {
    if (!occasions.length || !weather) return
    setIsGenerating(true)
    setReasoning('')
    try {
      const result = await composeOutfit(items, occasions, weather)
      if (!result) {
        toast.error(groqFailureMessage())
        return
      }
      setSelectedIds(result.itemIds)
      // Never clobber a name the user already typed.
      if (!name.trim()) setName(result.name)
      setReasoning(result.reasoning)
    } finally {
      setIsGenerating(false)
    }
  }

  // What still stands between the owner and Save, said next to the button rather than after a tap.
  const missing = selectedIds.length < 2 ? 'Pick at least 2 items' : !name.trim() ? 'Give it a name' : null

  async function handleSave() {
    if (missing) return
    try {
      const outfit = await createOutfit.mutateAsync({
        user_id: userId,
        name: name.trim(),
        item_ids: selectedIds,
        occasion_tags: occasions,
        wear_count: 0,
      })
      toast.success('Outfit saved')
      onSuccess(outfit)
    } catch {
      toast.error("Couldn't save the outfit. Try again.")
    }
  }

  const suggestLabel = isGenerating
    ? 'Picking…'
    : !occasions.length
      ? 'Pick an occasion to get a suggestion'
      : !weather
        ? 'Waiting for the weather…'
        : 'Suggest an outfit'

  return (
    <div className="px-5 lg:grid lg:grid-cols-2 lg:gap-x-12 lg:items-start">
      {/* Desktop: the outfit on the left, the wardrobe to pick from on the right. */}
      <div>
      <label>
        <span className="field-label">Name</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name this outfit"
          className="field h-14 font-display text-[30px] tracking-[-0.02em]"
        />
      </label>

      <div className="mt-6">
        <span className="field-label mb-2">Occasion</span>
        <div role="group" aria-label="Occasion" className="flex flex-wrap gap-2">
          {OCCASIONS.map((occ) => (
            <button
              key={occ}
              onClick={() => toggleOccasion(occ)}
              aria-pressed={occasions.includes(occ)}
              className={cn(
                'h-11 px-3 border border-ink caps text-[15px]',
                occasions.includes(occ) ? 'bg-ink text-paper font-semibold' : 'active:bg-tint'
              )}
            >
              {occ}
            </button>
          ))}
        </div>
      </div>

      {/* The AI picks for an occasion and the weather, so it waits for both. */}
      <div className="mt-5">
        <button
          onClick={handleGenerate}
          disabled={!occasions.length || !weather || isGenerating}
          className="btn w-full normal-case tracking-normal font-semibold"
        >
          {suggestLabel}
        </button>
        {reasoning && <p className="mt-3 max-w-[38ch]">{reasoning}</p>}
      </div>

      <section className="mt-7">
        <h2 className="display text-[30px]">In this outfit</h2>
        {selectedItems.length === 0 ? (
          <p className="text-ink2 mt-3">Nothing yet. Tick items from your wardrobe.</p>
        ) : (
          <div className="flex gap-2 mt-3 -mx-5 px-5 overflow-x-auto no-scrollbar">
            {selectedItems.map((item) => (
              <div key={item.id} className="relative w-[104px] flex-shrink-0">
                <ItemPhoto src={item.image_url} colors={item.color} className="w-full aspect-[3/4]" />
                <button
                  onClick={() => toggleItem(item)}
                  aria-label={`Remove ${item.name}`}
                  className="absolute top-0 right-0 w-9 h-9 bg-paper flex items-center justify-center"
                >
                  <CloseIcon />
                </button>
                <p className="text-[15px] leading-[1.2] mt-1.5 line-clamp-2">{item.name}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      </div>

      <section className="mt-7 lg:mt-0 pb-28">
        <h2 className="display text-[30px]">Your wardrobe</h2>
        <div role="group" aria-label="Category" className="flex mt-3 -mx-5 px-5 overflow-x-auto no-scrollbar">
          {CAT_TABS.map((c) => (
            <button
              key={c}
              onClick={() => setCatTab(c)}
              aria-pressed={catTab === c}
              className={cn(
                'flex-none h-11 px-3 border border-ink -ml-px first:ml-0 caps text-[15px]',
                catTab === c ? 'bg-ink text-paper font-semibold' : 'active:bg-tint'
              )}
            >
              {c}
            </button>
          ))}
        </div>

        {filteredItems.length === 0 ? (
          <p className="text-ink2 mt-4">
            {items.length === 0 ? 'Your wardrobe is empty. Add items first.' : `No ${catTab} in your wardrobe yet.`}
          </p>
        ) : (
          <ul className="mt-4 border-t-2 border-ink">
            {filteredItems.map((item) => {
              const selected = selectedIds.includes(item.id)
              return (
                <li key={item.id}>
                  <button
                    onClick={() => toggleItem(item)}
                    aria-pressed={selected}
                    className="w-full flex items-center gap-3 py-2 border-b border-ink text-left"
                  >
                    <ItemPhoto src={item.image_url} colors={item.color} className="w-[54px] h-[66px] flex-shrink-0" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold truncate">{item.name}</span>
                      <span className="flex items-center gap-3 mt-0.5">
                        {item.brand && <span className="text-[15px] text-ink2 truncate">{item.brand}</span>}
                        <WashBadge state={item.wash_state} />
                      </span>
                    </span>
                    <span
                      className={cn(
                        'w-7 h-7 border-2 border-ink flex items-center justify-center flex-shrink-0',
                        selected && 'bg-ink text-paper'
                      )}
                    >
                      {selected && <CheckIcon />}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* Save bar: sits on the nav, and says what is still missing instead of failing on tap. */}
      <div className="fixed bottom-[68px] lg:bottom-0 left-0 lg:left-[240px] right-0 z-20 bg-paper border-t-2 border-ink px-5 py-3 flex items-center gap-4">
        <p className="flex-1 text-[15px] text-ink2">
          {missing ?? `${selectedIds.length} items`}
        </p>
        <button onClick={handleSave} disabled={!!missing || createOutfit.isPending} className="btn btn-solid">
          {createOutfit.isPending ? 'Saving…' : 'Save outfit'}
        </button>
      </div>
    </div>
  )
}
