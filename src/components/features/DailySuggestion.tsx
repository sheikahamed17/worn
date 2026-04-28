import { motion } from 'framer-motion'
import type { DailySuggestion as DS } from '@/types'
import Skeleton from '@/components/ui/Skeleton'

interface Props {
  suggestion: DS | null
  isLoading: boolean
  onWear: () => void
  onSkip: () => void
}

export default function DailySuggestion({ suggestion, isLoading, onWear, onSkip }: Props) {
  if (isLoading) {
    return (
      <div className="mx-5 mb-5 bg-surface border border-border rounded-[20px] p-[18px]">
        <div className="flex gap-4 mb-3.5">
          <div className="flex flex-col w-14 gap-[-12px] flex-shrink-0">
            <Skeleton className="w-[52px] h-[52px] rounded-lg mb-[-12px]" />
            <Skeleton className="w-[52px] h-[52px] rounded-lg mb-[-12px]" />
            <Skeleton className="w-[52px] h-[52px] rounded-lg" />
          </div>
          <div className="flex-1 space-y-2">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-5/6" />
          </div>
        </div>
        <div className="flex gap-2.5">
          <Skeleton className="h-11 flex-1" />
          <Skeleton className="h-11 flex-1" />
        </div>
      </div>
    )
  }

  if (!suggestion) {
    return (
      <div className="mx-5 mb-5 bg-surface border border-border rounded-[20px] p-[18px] text-center">
        <p className="font-display font-light text-text1 text-xl mb-2">No suggestion available</p>
        <p className="font-body text-text2 text-[13px]">Add outfits to get daily suggestions.</p>
      </div>
    )
  }

  const { outfit, reasoning } = suggestion
  const imgs = (outfit.items ?? []).slice(0, 3).map((i) => i.image_url).filter(Boolean)

  return (
    <motion.div
      className="mx-5 mb-5 bg-surface border border-border rounded-[20px] p-[18px]"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="flex gap-4 mb-3.5">
        <div className="flex flex-col relative w-14 flex-shrink-0">
          {imgs.length ? imgs.map((url, i) => (
            <img
              key={i}
              src={url!}
              alt=""
              className="w-[52px] h-[52px] rounded-lg border-[1.5px] border-bg object-cover"
              style={{ marginTop: i > 0 ? -12 : 0 }}
            />
          )) : (
            <div className="w-[52px] h-[52px] bg-surface2 rounded-lg" />
          )}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-display font-light text-text1 text-[22px] leading-tight mb-1">{outfit.name}</p>
          <p className="font-body text-text2 text-[12px] mb-2">
            {(outfit.items ?? []).map((i) => i.name).join(' · ')}
          </p>
          {reasoning && (
            <p className="font-body italic text-[13px] text-text2 border-l-2 border-accent/25 pl-3 leading-[1.5]">
              {reasoning}
            </p>
          )}
        </div>
      </div>
      <div className="flex gap-2.5 mt-3.5">
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onWear}
          className="flex-1 h-11 bg-accent text-bg font-body font-medium text-[13px] rounded-[10px] flex items-center justify-center"
        >
          Wearing this
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={onSkip}
          className="flex-1 h-11 bg-transparent border border-border text-text1 font-body font-medium text-[13px] rounded-[10px] flex items-center justify-center"
        >
          Show another
        </motion.button>
      </div>
    </motion.div>
  )
}
