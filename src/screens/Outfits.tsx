import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useOutfits } from '@/hooks/useOutfits'
import ItemPhoto from '@/components/ui/ItemPhoto'
import ScreenHeader from '@/components/ui/ScreenHeader'
import Skeleton from '@/components/ui/Skeleton'
import { daysAgo } from '@/lib/utils'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export default function Outfits() {
  const navigate = useNavigate()
  const { data: outfits = [], isLoading } = useOutfits()

  return (
    <motion.main className="pb-24 lg:pb-10" {...PAGE}>
      <ScreenHeader
        title="Outfits"
        sub={outfits.length > 0 ? `${outfits.length} saved` : undefined}
        action={
          outfits.length > 0 && (
            <button onClick={() => navigate('/outfits/new')} className="link relative tap-target">New outfit</button>
          )
        }
      />

      {isLoading ? (
        <div className="px-5 space-y-7">
          {[0, 1].map((i) => (
            <div key={i}>
              <Skeleton className="w-full aspect-[9/4]" />
              <Skeleton className="h-7 w-2/3 mt-3" />
            </div>
          ))}
        </div>
      ) : outfits.length === 0 ? (
        <div className="px-5">
          <p className="text-[18px] text-ink2 max-w-[34ch]">
            An outfit is two or more items you wear together. Worn picks from your outfits each morning.
          </p>
          <button onClick={() => navigate('/outfits/new')} className="btn btn-solid mt-6">Build an outfit</button>
        </div>
      ) : (
        <ul className="px-5 space-y-8 lg:grid lg:grid-cols-2 xl:grid-cols-3 lg:gap-x-6 lg:gap-y-8 lg:space-y-0">
          {outfits.map((outfit) => {
            const items = outfit.items ?? []
            return (
              <li key={outfit.id}>
                <button onClick={() => navigate(`/outfits/${outfit.id}`)} className="block w-full text-left">
                  {/* Up to three pieces side by side; the rest are counted in the line below. */}
                  <div className="grid grid-cols-3 gap-1.5">
                    {items.slice(0, 3).map((item) => (
                      <ItemPhoto key={item.id} src={item.image_url} colors={item.color} className="w-full aspect-[3/4]" />
                    ))}
                  </div>
                  <p className="display text-[30px] mt-3">{outfit.name}</p>
                  <p className="text-[16px] text-ink2 mt-1.5 tabular-nums">
                    {plural(items.length, 'item')} · {outfit.wear_count ? `worn ${plural(outfit.wear_count, 'time')}` : 'not worn yet'}
                    {outfit.last_worn_at && ` · ${daysAgo(outfit.last_worn_at).toLowerCase()}`}
                  </p>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </motion.main>
  )
}
