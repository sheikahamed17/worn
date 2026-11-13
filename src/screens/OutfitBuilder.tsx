import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import OutfitComposer from '@/components/features/OutfitComposer'
import type { Outfit } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

export default function OutfitBuilder() {
  const navigate = useNavigate()

  function handleSuccess(outfit: Outfit) {
    navigate(`/outfits/${outfit.id}`)
  }

  return (
    <motion.main className="pb-[72px] lg:pb-10" {...PAGE}>
      {/* Header */}
      <div className="flex items-center gap-3 px-5 pt-3 pb-4">
        <button onClick={() => navigate(-1)} aria-label="Back" className="text-text2 flex items-center flex-shrink-0 p-[18px] -m-[18px]">
          <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 1L2 7.5 8 14"/>
          </svg>
        </button>
        <h1 className="font-display font-light text-[20px] text-text1">Build Outfit</h1>
      </div>

      <OutfitComposer onSuccess={handleSuccess} />
    </motion.main>
  )
}
