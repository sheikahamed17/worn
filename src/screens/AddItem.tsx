import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import ItemIngestion from '@/components/features/ItemIngestion'
import type { Item } from '@/types'

const PAGE = { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 }, transition: { duration: 0.2 } }

export default function AddItem() {
  const navigate = useNavigate()

  function handleSuccess(item: Item) {
    navigate(`/item/${item.id}`)
  }

  return (
    <motion.main className="pb-[72px]" {...PAGE}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-3 pb-4">
        <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-text2">
          <svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 1L1 7l6 6"/>
          </svg>
        </button>
        <h1 className="font-display font-light text-[20px] text-text1">Add Item</h1>
        <div className="w-5" />
      </div>

      <ItemIngestion onSuccess={handleSuccess} />
    </motion.main>
  )
}
