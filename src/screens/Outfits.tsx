import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useOutfits } from '@/hooks/useOutfits'
import Skeleton from '@/components/ui/Skeleton'
import { daysAgo } from '@/lib/utils'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

export default function Outfits() {
  const navigate = useNavigate()
  const { data: outfits = [], isLoading } = useOutfits()

  return (
    <motion.main className="pb-[148px] lg:pb-24" {...PAGE}>
      <div className="px-5 pt-3 pb-4">
        <h1 className="font-display font-light text-[26px] text-text1 tracking-[-0.01em]">Outfits</h1>
        <p className="font-body text-[13px] text-text2 mt-0.5">{outfits.length} saved</p>
      </div>

      {isLoading ? (
        <div className="px-5 space-y-3">
          {[0,1,2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : outfits.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-5 text-center">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className="text-text2 mb-4" aria-hidden="true">
            <path d="M12 6.5a1.75 1.75 0 1 1 1.75-1.75c0 .9-.6 1.3-1.2 1.7-.35.25-.55.5-.55.9v.4"/>
            <path d="M12 7.75 3.4 14.2a1.2 1.2 0 0 0 .72 2.16h15.76a1.2 1.2 0 0 0 .72-2.16L12 7.75z"/>
          </svg>
          <p className="font-display font-light text-text1 text-xl mb-2">No outfits yet</p>
          <p className="font-body text-text2 text-[13px] mb-5">Build your first outfit combination.</p>
          <button
            onClick={() => navigate('/outfits/new')}
            className="bg-accent text-bg font-body font-medium text-[15px] px-6 py-3 rounded-xl"
          >
            Build an outfit
          </button>
        </div>
      ) : (
        <div className="px-5 space-y-3">
          {outfits.map((outfit) => {
            const imgs = (outfit.items ?? []).slice(0, 3).map((i) => i.image_url).filter(Boolean)
            return (
              <motion.button
                type="button"
                key={outfit.id}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate(`/outfits/${outfit.id}`)}
                className="w-full text-left bg-surface border border-border rounded-2xl p-4 flex gap-4 items-center"
              >
                <div className="flex -space-x-3 flex-shrink-0">
                  {imgs.slice(0, 3).map((url, i) => (
                    <img key={i} src={url!} alt="" className="w-12 h-12 rounded-lg object-cover border-2 border-bg" />
                  ))}
                  {imgs.length === 0 && <div className="w-12 h-12 rounded-lg bg-surface2" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-display font-light text-text1 text-[18px] leading-tight truncate">{outfit.name}</p>
                  <p className="font-body text-text2 text-[12px] mt-0.5">
                    {outfit.wear_count} {outfit.wear_count === 1 ? 'wear' : 'wears'} · {outfit.last_worn_at ? daysAgo(outfit.last_worn_at) : 'Never worn'}
                  </p>
                </div>
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className="text-text2 flex-shrink-0" aria-hidden="true">
                  <path d="M3 7h8M7 3l4 4-4 4"/>
                </svg>
              </motion.button>
            )
          })}
        </div>
      )}

      {/* Shown at every width: on desktop there is no bottom nav, and this is the only way to start an outfit once one exists. */}
      <motion.button
        whileTap={{ scale: 0.97 }}
        onClick={() => navigate('/outfits/new')}
        aria-label="New outfit"
        className="fixed bottom-[88px] right-5 lg:bottom-8 lg:right-8 w-[52px] h-[52px] rounded-full bg-accent flex items-center justify-center text-bg shadow-glow z-30"
      >
        <svg width="22" height="22" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M10 4v12M4 10h12"/>
        </svg>
      </motion.button>
    </motion.main>
  )
}
