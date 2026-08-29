import { useState } from 'react'
import { motion } from 'framer-motion'
import toast from 'react-hot-toast'
import { useWearRating } from '@/hooks/useWearRating'
import { cn, daysAgo } from '@/lib/utils'

const STARS = [1, 2, 3, 4, 5]

export default function RatingPrompt() {
  const { pending, rate, dismiss } = useWearRating()
  const [hovered, setHovered] = useState(0)

  if (!pending) return null

  async function handleRate(rating: number) {
    if (!pending) return
    try {
      await rate.mutateAsync({ logId: pending.id, rating })
      toast.success('Noted, thanks')
    } catch {
      toast.error('Could not save that')
    }
  }

  function handleDismiss() {
    if (!pending) return
    dismiss(pending.id)
  }

  return (
    <motion.div
      className="mx-5 mb-4 bg-surface border border-border rounded-[20px] px-[18px] py-4"
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <p className="font-body font-medium text-[14px] text-text1 truncate">
            How was {pending.outfitName}?
          </p>
          <p className="font-body text-[12px] text-text2 mt-0.5">Worn {daysAgo(pending.wornAt).toLowerCase()}</p>
        </div>
        <button
          onClick={handleDismiss}
          aria-label="Dismiss"
          className="text-text2 font-body text-[12px] flex-shrink-0 active:opacity-60"
        >
          Not now
        </button>
      </div>

      <div className="flex items-center gap-1.5" onMouseLeave={() => setHovered(0)}>
        {STARS.map((star) => (
          <motion.button
            key={star}
            whileTap={{ scale: 0.85 }}
            onMouseEnter={() => setHovered(star)}
            onClick={() => handleRate(star)}
            disabled={rate.isPending}
            aria-label={`${star} star${star > 1 ? 's' : ''}`}
            className={cn(
              'w-10 h-10 flex items-center justify-center rounded-lg transition-colors disabled:opacity-50',
              star <= hovered ? 'text-accent' : 'text-text2'
            )}
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill={star <= hovered ? 'currentColor' : 'none'}
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            >
              <path d="M12 3l2.6 6.1 6.4.6-4.8 4.3 1.4 6.3L12 17l-5.6 3.3 1.4-6.3L3 9.7l6.4-.6L12 3z" />
            </svg>
          </motion.button>
        ))}
      </div>
    </motion.div>
  )
}
