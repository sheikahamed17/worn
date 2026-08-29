import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useItems } from '@/hooks/useItems'
import ItemCard from '@/components/ui/ItemCard'
import Skeleton from '@/components/ui/Skeleton'
import type { Category } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

const CATS: Array<{ value: Category | 'all'; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'tops', label: 'Tops' },
  { value: 'bottoms', label: 'Bottoms' },
  { value: 'footwear', label: 'Footwear' },
  { value: 'outerwear', label: 'Outerwear' },
  { value: 'accessories', label: 'Accessories' },
]

export default function Catalog() {
  const navigate = useNavigate()
  const { data: items = [], isLoading } = useItems()
  const [search, setSearch] = useState('')
  const [cat, setCat] = useState<Category | 'all'>('all')

  const filtered = items.filter((i) => {
    const matchCat = cat === 'all' || i.category === cat
    const matchSearch = !search || i.name.toLowerCase().includes(search.toLowerCase()) || (i.brand ?? '').toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  return (
    <motion.main className="pb-[72px] lg:pb-10" {...PAGE}>
      {/* Header */}
      <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-4">
        <div>
          <h1 className="font-display font-light text-[26px] text-text1 tracking-[-0.01em]">Wardrobe</h1>
          <p className="font-body text-[13px] text-text2 mt-0.5">{items.length} items</p>
        </div>
        <button
          onClick={() => navigate('/health')}
          className="flex items-center gap-1.5 bg-surface2 border border-border rounded-full px-3 py-1.5 font-body text-[12px] text-text2 flex-shrink-0 active:bg-surface"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
          </svg>
          Health
        </button>
      </div>

      {/* Search */}
      <div className="px-5 mb-3.5">
        <div className="flex items-center gap-2.5 bg-surface2 border border-border rounded-xl px-4 py-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-text2 flex-shrink-0">
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items..."
            className="flex-1 bg-transparent font-body text-[14px] text-text1 placeholder:text-text2 outline-none"
          />
        </div>
      </div>

      {/* Category filter */}
      <div className="flex gap-2 px-5 mb-4.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CATS.map((c) => (
          <button
            key={c.value}
            onClick={() => setCat(c.value)}
            className={`font-body font-medium text-[12px] px-4 py-1.5 rounded-full border flex-shrink-0 transition-colors ${
              cat === c.value ? 'border-accent text-accent bg-accent-bg' : 'border-border bg-surface text-text2'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 px-5">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="bg-surface border border-border rounded-2xl overflow-hidden">
              <Skeleton className="w-full aspect-[3/4] rounded-none" />
              <div className="p-3 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-5 text-center">
          <div className="text-4xl mb-4">👕</div>
          <p className="font-display font-light text-text1 text-xl mb-2">
            {items.length === 0 ? 'Add your first item' : 'No items found'}
          </p>
          <p className="font-body text-text2 text-[13px]">
            {items.length === 0 ? 'Tap + to start building your wardrobe.' : 'Try a different search or category.'}
          </p>
        </div>
      ) : (
        <motion.div
          className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 px-5"
          variants={{ animate: { transition: { staggerChildren: 0.06 } } }}
          initial="initial"
          animate="animate"
        >
          {filtered.map((item) => (
            <motion.div
              key={item.id}
              variants={{ initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 } }}
            >
              <ItemCard item={item} />
            </motion.div>
          ))}
        </motion.div>
      )}

      {/* FAB */}
      <motion.button
        whileTap={{ scale: 0.95 }}
        onClick={() => navigate('/add')}
        className="fixed bottom-[88px] right-5 lg:bottom-8 lg:right-8 w-[52px] h-[52px] rounded-full bg-accent flex items-center justify-center text-bg shadow-[0_4px_20px_#C9A96E40] text-[28px] font-light leading-none z-30 lg:hidden"
      >
        +
      </motion.button>
    </motion.main>
  )
}
