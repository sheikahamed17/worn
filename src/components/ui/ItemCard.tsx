import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import WashBadge from './WashBadge'
import type { Item } from '@/types'

interface Props {
  item: Item
  onClick?: () => void
}

export default function ItemCard({ item, onClick }: Props) {
  const navigate = useNavigate()
  const [imgError, setImgError] = useState(false)
  return (
    <motion.div
      whileTap={{ scale: 0.97 }}
      onClick={onClick ?? (() => navigate(`/item/${item.id}`))}
      className="bg-surface border border-border rounded-2xl overflow-hidden cursor-pointer"
    >
      {item.image_url && !imgError ? (
        <img src={item.image_url} alt={item.name} className="w-full aspect-[3/4] object-cover" onError={() => setImgError(true)} />
      ) : (
        <div className="w-full aspect-[3/4] bg-surface2" />
      )}
      <div className="p-3">
        <p className="font-display font-light text-text1 text-base leading-tight mb-0.5 truncate">{item.name}</p>
        <div className="flex items-center justify-between mt-1.5">
          <span className="font-body text-text2 text-[12px]">{item.brand ?? ''}</span>
          <WashBadge state={item.wash_state} size="sm" />
        </div>
      </div>
    </motion.div>
  )
}
