import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import ItemIngestion from '@/components/features/ItemIngestion'
import ScreenHeader from '@/components/ui/ScreenHeader'
import type { Item } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

export default function AddItem() {
  const navigate = useNavigate()

  function handleSuccess(item: Item) {
    // replace: Back from the new item should not reopen the form that made it.
    navigate(`/item/${item.id}`, { replace: true })
  }

  return (
    <motion.main className="pb-24 lg:pb-10 lg:max-w-[720px]" {...PAGE}>
      <ScreenHeader title="Add item" onBack={() => navigate(-1)} />
      <ItemIngestion onSuccess={handleSuccess} />
    </motion.main>
  )
}
