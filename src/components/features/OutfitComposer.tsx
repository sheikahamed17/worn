import { useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { useItems } from '@/hooks/useItems'
import { useCreateOutfit } from '@/hooks/useOutfits'
import { useWeather } from '@/hooks/useWeather'
import { useAppStore } from '@/store/useAppStore'
import { composeOutfit } from '@/lib/groq'
import { cn } from '@/lib/utils'
import WashBadge from '@/components/ui/WashBadge'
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
        toast.error('Could not compose an outfit from these items')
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

  async function handleSave() {
    if (!name.trim()) { toast.error('Name the outfit first'); return }
    if (selectedIds.length < 2) { toast.error('Select at least 2 items'); return }
    try {
      const outfit = await createOutfit.mutateAsync({
        user_id: userId,
        name: name.trim(),
        item_ids: selectedIds,
        occasion_tags: occasions,
        wear_count: 0,
      })
      toast.success('Outfit saved!')
      onSuccess(outfit)
    } catch {
      toast.error('Failed to save outfit')
    }
  }

  return (
    <div>
      {/* Outfit name */}
      <div className="px-5 pb-5 border-b border-border mb-5">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name this outfit..."
          className="w-full font-display font-light text-[20px] text-text2 bg-transparent border-b border-border pb-1.5 outline-none placeholder:text-text2 focus:text-text1 transition-colors"
        />
      </div>

      {/* Selected items tray */}
      <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 px-5 mb-1">Selected items</p>
      {/* pt-2: the scroller clips vertically too, and the remove badges poke 8px above each thumbnail. */}
      <div className="flex gap-3 px-5 pt-2 pb-5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {selectedItems.map((item) => (
          <div key={item.id} className="flex flex-col items-center gap-1.5 flex-shrink-0">
            <div className="relative w-16 h-16">
              {item.image_url ? (
                <img src={item.image_url} alt={item.name} className="w-16 h-16 rounded-[10px] object-cover border-[1.5px] border-accent" />
              ) : (
                <div className="w-16 h-16 rounded-[10px] bg-surface2 border-[1.5px] border-accent" />
              )}
              <button
                onClick={() => toggleItem(item)}
                aria-label={`Remove ${item.name}`}
                className="tap-target [--tap-grow:12px] absolute -top-2 -right-2 w-5 h-5 bg-surface border border-border rounded-full flex items-center justify-center text-text2"
              >
                <svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                  <path d="M1 1l6 6M7 1L1 7"/>
                </svg>
              </button>
            </div>
            <span className="font-body text-[11px] text-text2 text-center max-w-[60px] truncate">{item.category}</span>
          </div>
        ))}
        {selectedItems.length === 0 && (
          <div className="w-16 h-16 rounded-[10px] border-[1.5px] border-dashed border-border flex items-center justify-center text-text2 text-2xl font-light">+</div>
        )}
      </div>

      {/* Occasion selector */}
      <div className="px-5 mb-5">
        <p className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2 mb-2.5">Occasion</p>
        <div className="flex flex-wrap gap-2">
          {OCCASIONS.map((occ) => (
            <button
              key={occ}
              onClick={() => toggleOccasion(occ)}
              className={`font-body font-medium text-[12px] px-3.5 py-1.5 rounded-full border capitalize transition-colors ${
                occasions.includes(occ) ? 'border-accent text-accent bg-accent-bg' : 'border-border bg-surface text-text2'
              }`}
            >
              {occ}
            </button>
          ))}
        </div>
      </div>

      {/* AI compose — gated on an occasion, since that is what it composes for */}
      <div className="px-5 mb-5">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={handleGenerate}
          disabled={!occasions.length || !weather || isGenerating}
          className={cn(
            'w-full h-12 rounded-xl border font-body font-medium text-[14px] flex items-center justify-center gap-2 transition-colors',
            occasions.length && weather
              ? 'border-accent-border bg-accent-bg text-accent'
              : 'border-border bg-surface text-text2'
          )}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/>
          </svg>
          {isGenerating ? 'Composing...' : occasions.length ? 'Generate for me' : 'Pick an occasion first'}
        </motion.button>
        {reasoning && (
          <p className="font-body text-[12px] text-text2 mt-2.5 leading-relaxed">{reasoning}</p>
        )}
      </div>

      {/* Section divider */}
      <div className="flex items-center gap-3 px-5 mb-4">
        <div className="flex-1 h-px bg-border" />
        <span className="font-body font-medium text-[11px] tracking-[0.08em] uppercase text-text2">Add Items</span>
        <div className="flex-1 h-px bg-border" />
      </div>

      {/* Category tabs */}
      <div className="flex gap-0 px-5 pb-4 border-b border-border overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CAT_TABS.map((c) => (
          <button
            key={c}
            onClick={() => setCatTab(c)}
            className={`font-body font-medium text-[13px] pr-3.5 pb-2.5 relative capitalize flex-shrink-0 transition-colors ${
              catTab === c ? 'text-accent' : 'text-text2'
            }`}
          >
            {c === 'all' ? 'All' : c}
            {catTab === c && <span className="absolute bottom-[-0.5px] left-0 right-3.5 h-px bg-accent" />}
          </button>
        ))}
      </div>

      {/* Item list */}
      <div className="flex flex-col pb-[136px]">
        {filteredItems.map((item) => {
          const selected = selectedIds.includes(item.id)
          return (
            <div key={item.id} className="flex items-center gap-3.5 px-5 py-3.5 border-b border-border">
              {item.image_url ? (
                <img src={item.image_url} alt={item.name} className="w-12 h-12 rounded-lg object-cover flex-shrink-0 border border-border" />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-surface2 flex-shrink-0 border border-border" />
              )}
              <div className="flex-1 min-w-0">
                <p className="font-display font-light text-text1 text-[15px] mb-0.5 truncate">{item.name}</p>
                <div className="flex items-center gap-2">
                  <span className="font-body text-text2 text-[12px]">{item.brand}</span>
                  <WashBadge state={item.wash_state} size="sm" />
                </div>
              </div>
              <motion.button
                whileTap={{ scale: 0.9 }}
                onClick={() => toggleItem(item)}
                aria-label={`${selected ? 'Remove' : 'Add'} ${item.name}`}
                aria-pressed={selected}
                className={`tap-target relative w-7 h-7 rounded-full border flex items-center justify-center flex-shrink-0 transition-colors ${
                  selected ? 'border-accent bg-accent-bg text-accent' : 'border-border bg-surface2 text-text2'
                }`}
              >
                {selected ? (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><polyline points="2 6 5 9 10 3"/></svg>
                ) : (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M6 2v8M2 6h8"/></svg>
                )}
              </motion.button>
            </div>
          )
        })}
      </div>

      {/* Save bar */}
      <div className="fixed bottom-[72px] left-0 right-0 px-5 py-3 bg-gradient-to-t from-bg via-bg/95 to-transparent">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={handleSave}
          disabled={createOutfit.isPending}
          className="w-full h-[52px] bg-accent text-bg font-body font-medium text-[15px] rounded-xl disabled:opacity-50"
        >
          {createOutfit.isPending ? 'Saving...' : 'Save Outfit'}
        </motion.button>
      </div>
    </div>
  )
}
