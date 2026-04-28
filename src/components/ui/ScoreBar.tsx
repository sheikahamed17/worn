import { motion } from 'framer-motion'

type Color = 'success' | 'accent' | 'danger'

const fills: Record<Color, string> = {
  success: 'bg-success',
  accent: 'bg-accent',
  danger: 'bg-danger',
}

interface Props {
  value: number
  color?: Color
}

export default function ScoreBar({ value, color = 'accent' }: Props) {
  const pct = Math.min(100, Math.max(0, value))
  return (
    <div className="h-1.5 bg-border rounded-full w-full overflow-hidden">
      <motion.div
        className={`h-full rounded-full ${fills[color]}`}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
      />
    </div>
  )
}
