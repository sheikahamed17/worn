import { motion } from 'framer-motion'
import WashBadge from './WashBadge'
import type { Item } from '@/types'

interface Props {
  item: Item
  onClick: () => void
}

export default function ItemCard({ item, onClick }: Props) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className="block w-full text-left bg-surface border border-border rounded-2xl overflow-hidden"
    >
      {/* The Graphite Felt frame is the placeholder: a missing or broken photo just leaves it showing. */}
      <div className="w-full aspect-[3/4] bg-surface2">
        {item.image_url && (
          <img
            src={item.image_url}
            alt=""
            className="w-full h-full object-cover"
            onError={(e) => { e.currentTarget.hidden = true }}
          />
        )}
      </div>
      <div className="p-3">
        <p className="font-display font-light text-text1 text-base leading-tight mb-0.5 truncate">{item.name}</p>
        <div className="flex items-center justify-between gap-2 mt-1.5">
          <span className="font-body text-text2 text-[12px] truncate min-w-0">{item.brand ?? ''}</span>
          <span className="flex-shrink-0"><WashBadge state={item.wash_state} size="sm" /></span>
        </div>
      </div>
    </motion.button>
  )
}
