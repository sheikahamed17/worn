import { useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useItems } from '@/hooks/useItems'
import ItemCard from '@/components/ui/ItemCard'
import Skeleton from '@/components/ui/Skeleton'
import ScreenHeader from '@/components/ui/ScreenHeader'
import { SearchIcon } from '@/components/ui/icons'
import { cn } from '@/lib/utils'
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

  const needWash = items.filter((i) => i.wash_state === 'needs_wash').length
  const count = `${items.length} ${items.length === 1 ? 'item' : 'items'}${needWash ? `, ${needWash} to wash` : ''}`

  return (
    <motion.main className="pb-24 lg:pb-10" {...PAGE}>
      <ScreenHeader
        title="Wardrobe"
        sub={items.length > 0 ? count : undefined}
        action={<button onClick={() => navigate('/health')} className="link relative tap-target">Health</button>}
      />

      {items.length > 0 && (
        <>
          <label className="flex items-center gap-2.5 mx-5 border-b-2 border-ink focus-within:border-red">
            <SearchIcon />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or brand"
              aria-label="Search by name or brand"
              className="flex-1 h-12 bg-transparent text-[17px] placeholder:text-ink2 focus:outline-none"
            />
          </label>

          <div role="group" aria-label="Category" className="flex mt-4 px-5 overflow-x-auto no-scrollbar">
            {CATS.map((c) => (
              <button
                key={c.value}
                onClick={() => setCat(c.value)}
                aria-pressed={cat === c.value}
                className={cn(
                  'flex-none h-11 px-3 border border-ink -ml-px first:ml-0 caps text-[15px]',
                  cat === c.value ? 'bg-ink text-paper font-semibold' : 'active:bg-tint'
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        </>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-x-2 gap-y-6 px-5 mt-5">
          {[...Array(4)].map((_, i) => (
            <div key={i}>
              <Skeleton className="w-full aspect-[3/4]" />
              <Skeleton className="h-5 w-3/4 mt-2" />
              <Skeleton className="h-4 w-1/2 mt-1.5" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="px-5">
          <p className="text-[18px] text-ink2 max-w-[34ch]">
            Nothing here yet. Add what you own from a product link, a photo, or by hand.
          </p>
          <button onClick={() => navigate('/add')} className="btn btn-solid mt-6">Add an item</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="px-5 mt-8">
          <p className="display text-[30px]">Nothing matches</p>
          <p className="text-ink2 mt-3">
            {search ? `No ${cat === 'all' ? 'items' : cat} match “${search}”.` : `You have no ${cat} yet.`}
          </p>
          <button onClick={() => { setSearch(''); setCat('all') }} className="btn mt-5">Show everything</button>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6 gap-x-2 gap-y-6 px-5 mt-5">
          {filtered.map((item) => (
            <ItemCard key={item.id} item={item} onClick={() => navigate(`/item/${item.id}`)} />
          ))}
        </div>
      )}
    </motion.main>
  )
}
