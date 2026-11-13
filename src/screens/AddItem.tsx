import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import ItemIngestion from '@/components/features/ItemIngestion'
import type { Item } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

export default function AddItem() {
  const navigate = useNavigate()

  function handleSuccess(item: Item) {
    navigate(`/item/${item.id}`)
  }

  return (
    <motion.main className="pb-[72px] lg:pb-10" {...PAGE}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 pt-3 pb-4">
        <button onClick={() => navigate(-1)} aria-label="Back" className="w-11 h-11 flex items-center text-text2 flex-shrink-0">
          <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M8 1L2 7.5 8 14"/>
          </svg>
        </button>
        <h1 className="font-display font-light text-[20px] text-text1">Add Item</h1>
        <div className="w-11" />
      </div>

      <ItemIngestion onSuccess={handleSuccess} />
    </motion.main>
  )
}
