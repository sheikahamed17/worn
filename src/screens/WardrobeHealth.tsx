import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useWardrobeHealth } from '@/hooks/useWardrobeHealth'
import { WINDOW_DAYS, OVERUSE_THRESHOLD } from '@/lib/wardrobeHealth'
import Skeleton from '@/components/ui/Skeleton'
import { daysAgo } from '@/lib/utils'
import type { Item } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

const MAX_THUMBS = 6

/** getItems' ordering is not part of its contract, so find the oldest explicitly. */
function oldestNeverWorn(items: Item[]): string {
  return items.reduce((oldest, i) =>
    new Date(i.created_at).getTime() < new Date(oldest).getTime() ? i.created_at : oldest,
  items[0].created_at)
}

function ItemStrip({ items, onOpen }: { items: Item[]; onOpen: (id: string) => void }) {
  const shown = items.slice(0, MAX_THUMBS)
  const extra = items.length - shown.length
  return (
    <div className="flex items-center gap-2 mt-3 flex-wrap">
      {shown.map((item) =>
        item.image_url ? (
          <img
            key={item.id}
            src={item.image_url}
            alt={item.name}
            onClick={() => onOpen(item.id)}
            className="w-12 h-12 rounded-lg object-cover cursor-pointer"
          />
        ) : (
          <div
            key={item.id}
            onClick={() => onOpen(item.id)}
            className="w-12 h-12 rounded-lg bg-surface2 border border-border cursor-pointer"
          />
        )
      )}
      {extra > 0 && (
        <span className="font-body text-[12px] text-text2 px-1">+{extra}</span>
      )}
    </div>
  )
}

function Card({
  title,
  subtitle,
  tone = 'neutral',
  children,
}: {
  title: string
  subtitle: string
  tone?: 'neutral' | 'warning' | 'danger'
  children?: React.ReactNode
}) {
  const toneClass =
    tone === 'danger'
      ? 'border-danger-border bg-danger-bg'
      : tone === 'warning'
        ? 'border-warning-border bg-warning-bg'
        : 'border-border bg-surface'
  return (
    <div className={`mx-5 mb-3 rounded-2xl border p-4 ${toneClass}`}>
      <p className="font-body font-medium text-[14px] text-text1">{title}</p>
      <p className="font-body text-[12px] text-text2 mt-0.5 leading-relaxed">{subtitle}</p>
      {children}
    </div>
  )
}

export default function WardrobeHealth() {
  const navigate = useNavigate()
  const { report, isLoading } = useWardrobeHealth()
  const open = (id: string) => navigate(`/item/${id}`)

  return (
    <motion.main className="pb-[72px] lg:pb-10" {...PAGE}>
      {/* Header */}
      <div className="flex items-center gap-3 px-5 pt-3 pb-4">
        <button onClick={() => navigate(-1)} aria-label="Back" className="text-text2 flex items-center flex-shrink-0 p-[18px] -m-[18px]">
          <svg width="9" height="15" viewBox="0 0 9 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 1L2 7.5 8 14"/>
          </svg>
        </button>
        <div>
          <h1 className="font-display font-light text-[26px] text-text1 tracking-[-0.01em]">Wardrobe health</h1>
          <p className="font-body text-[13px] text-text2 mt-0.5">Last {WINDOW_DAYS} days</p>
        </div>
      </div>

      {isLoading ? (
        <div className="px-5 space-y-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
        </div>
      ) : report.isHealthy ? (
        <div className="flex flex-col items-center justify-center py-20 px-5 text-center">
          <div className="text-4xl mb-4">✨</div>
          <p className="font-display font-light text-text1 text-xl mb-2">Nothing needs attention</p>
          <p className="font-body text-text2 text-[13px]">
            Nothing in the wash, nothing neglected, nothing overworked, no gaps.
          </p>
        </div>
      ) : (
        <>
          {report.washQueue.length > 0 && (
            <Card
              tone="danger"
              title={`${report.washQueue.length} ${report.washQueue.length === 1 ? 'item needs' : 'items need'} washing`}
              subtitle="These are excluded from outfit suggestions until they are clean."
            >
              <ItemStrip items={report.washQueue} onOpen={open} />
            </Card>
          )}

          {report.overused.length > 0 && (
            <Card
              tone="warning"
              title={`${report.overused.length} ${report.overused.length === 1 ? 'item is' : 'items are'} working overtime`}
              subtitle={`Worn more than ${OVERUSE_THRESHOLD} times in the last ${WINDOW_DAYS} days.`}
            >
              <div className="mt-3 space-y-2">
                {report.overused.map(({ item, recentWears }) => (
                  <div
                    key={item.id}
                    onClick={() => open(item.id)}
                    className="flex items-center gap-3 cursor-pointer"
                  >
                    {item.image_url ? (
                      <img src={item.image_url} alt="" className="w-9 h-9 rounded-lg object-cover flex-shrink-0" />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-surface2 flex-shrink-0" />
                    )}
                    <p className="font-body text-[13px] text-text1 flex-1 min-w-0 truncate">{item.name}</p>
                    <span className="font-body text-[12px] text-text2 flex-shrink-0">{recentWears} wears</span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {report.neverWorn.length > 0 && (
            <Card
              title={`${report.neverWorn.length} ${report.neverWorn.length === 1 ? 'item has' : 'items have'} never been worn`}
              subtitle={`Owned for more than ${WINDOW_DAYS} days and still at zero wears.`}
            >
              <ItemStrip items={report.neverWorn} onOpen={open} />
              <p className="font-body text-[11px] text-text2 mt-2.5">
                Oldest: {daysAgo(oldestNeverWorn(report.neverWorn)).toLowerCase()}
              </p>
            </Card>
          )}

          {report.gaps.length > 0 && (
            <Card
              title={`${report.gaps.length} ${report.gaps.length === 1 ? 'gap' : 'gaps'} in your wardrobe`}
              subtitle="Only for occasions you already dress for."
            >
              <div className="flex flex-wrap gap-2 mt-3">
                {report.gaps.map((gap) => (
                  <span
                    key={gap}
                    className="font-body text-[12px] text-text2 bg-surface2 border border-border rounded-full px-3 py-1"
                  >
                    {gap}
                  </span>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </motion.main>
  )
}
