import { motion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface Props {
  value: number
  /** True when a high value is a bad sign, such as redundancy. */
  bad?: boolean
}

export default function ScoreBar({ value, bad }: Props) {
  const pct = Math.min(100, Math.max(0, value))
  return (
    <div className="h-2 bg-tint w-full overflow-hidden">
      <motion.div
        className={cn('h-full', bad ? 'bg-red' : 'bg-ink')}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      />
    </div>
  )
}
