import toast from 'react-hot-toast'
import { useWearRating } from '@/hooks/useWearRating'
import { StarIcon } from '@/components/ui/icons'
import { daysAgo } from '@/lib/utils'

const STARS = [1, 2, 3, 4, 5]

/** Yesterday's wear, if it still needs a rating. Renders nothing when there is none. */
export default function RatingPrompt() {
  const { pending, rate, dismiss } = useWearRating()

  if (!pending) return null

  async function handleRate(rating: number) {
    if (!pending) return
    try {
      await rate.mutateAsync({ logId: pending.id, rating })
      toast.success('Rating saved')
    } catch {
      toast.error("Couldn't save that rating. Try again.")
    }
  }

  return (
    <section className="mx-5 mb-5 pt-3 border-t-2 border-ink">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold min-w-0 truncate">How was {pending.outfitName}?</p>
        <button onClick={() => dismiss(pending.id)} className="link text-[15px] flex-shrink-0 relative tap-target">
          Not now
        </button>
      </div>
      <p className="text-[15px] text-ink2">Worn {daysAgo(pending.wornAt).toLowerCase()}</p>
      <div className="flex -ml-2.5 mt-1">
        {STARS.map((star) => (
          <button
            key={star}
            onClick={() => handleRate(star)}
            disabled={rate.isPending}
            aria-label={`${star} star${star > 1 ? 's' : ''}`}
            className="w-11 h-11 flex items-center justify-center hover:text-red active:text-red disabled:opacity-40"
          >
            <StarIcon className="w-7 h-7" />
          </button>
        ))}
      </div>
    </section>
  )
}
