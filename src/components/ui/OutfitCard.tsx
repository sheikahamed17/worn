import { daysAgo } from '@/lib/utils'
import type { Outfit } from '@/types'

interface Props {
  outfit: Outfit
  size?: 'sm' | 'lg'
}

export default function OutfitCard({ outfit, size = 'sm' }: Props) {
  if (size === 'sm') {
    return (
      <div className="bg-surface border border-border rounded-xl px-3.5 py-2.5 flex-shrink-0 min-w-[120px]">
        <p className="font-body font-medium text-text1 text-[13px] mb-0.5 truncate">{outfit.name}</p>
        <p className="font-body text-text2 text-[11px]">
          {outfit.last_worn_at ? daysAgo(outfit.last_worn_at) : 'Never worn'}
        </p>
      </div>
    )
  }

  const imgs = (outfit.items ?? []).slice(0, 3).map((i) => i.image_url).filter(Boolean)

  return (
    <div className="bg-surface border border-border rounded-2xl p-[18px]">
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
          )) : <div className="w-14 h-14 bg-surface2 rounded-lg" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-display font-light text-text1 text-[22px] leading-tight mb-1">{outfit.name}</p>
          <p className="font-body text-text2 text-[12px]">
            {(outfit.items ?? []).map((i) => i.name).join(' · ')}
          </p>
        </div>
      </div>
    </div>
  )
}
