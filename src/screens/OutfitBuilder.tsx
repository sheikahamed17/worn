import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import OutfitComposer from '@/components/features/OutfitComposer'
import ScreenHeader from '@/components/ui/ScreenHeader'
import type { Outfit } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

export default function OutfitBuilder() {
  const navigate = useNavigate()

  function handleSuccess(outfit: Outfit) {
    // replace: Back from the new outfit should not reopen an empty builder.
    navigate(`/outfits/${outfit.id}`, { replace: true })
  }

  return (
    <motion.main className="pb-24 lg:pb-10" {...PAGE}>
      <ScreenHeader title="Build outfit" onBack={() => navigate(-1)} />
      <OutfitComposer onSuccess={handleSuccess} />
    </motion.main>
  )
}
