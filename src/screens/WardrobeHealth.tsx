import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useWardrobeHealth } from '@/hooks/useWardrobeHealth'
import { WINDOW_DAYS, OVERUSE_THRESHOLD } from '@/lib/wardrobeHealth'
import ItemPhoto from '@/components/ui/ItemPhoto'
import ScreenHeader from '@/components/ui/ScreenHeader'
import Skeleton from '@/components/ui/Skeleton'
import { daysAgo } from '@/lib/utils'
import type { Item } from '@/types'

const PAGE = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.15 } }

/** Items as a ruled list: photo, name, and the one fact that put the item in this group. */
function ItemRows({ rows, onOpen }: { rows: Array<{ item: Item; fact: string }>; onOpen: (id: string) => void }) {
  return (
    <ul className="mt-4 border-t-2 border-ink">
      {rows.map(({ item, fact }) => (
        <li key={item.id}>
          <button onClick={() => onOpen(item.id)} className="w-full flex items-center gap-3 py-2 border-b border-ink text-left">
            <ItemPhoto src={item.image_url} colors={item.color} className="w-[54px] h-[66px] flex-shrink-0" />
            <span className="flex-1 min-w-0 font-semibold truncate">{item.name}</span>
            <span className="text-[15px] text-ink2 flex-shrink-0 tabular-nums">{fact}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Group({ title, why, children }: { title: string; why: string; children: ReactNode }) {
  return (
    <section className="px-5 mb-8">
      <h2 className="display text-[30px]">{title}</h2>
      <p className="text-ink2 mt-2 max-w-[38ch]">{why}</p>
      {children}
    </section>
  )
}

export default function WardrobeHealth() {
  const navigate = useNavigate()
  const { report, isLoading } = useWardrobeHealth()
  const open = (id: string) => navigate(`/item/${id}`)

  return (
    <motion.main className="pb-24 lg:pb-10" {...PAGE}>
      <ScreenHeader title="Wardrobe health" sub={`From the last ${WINDOW_DAYS} days`} onBack={() => navigate(-1)} />

      {isLoading ? (
        <div className="px-5 space-y-3">
          <Skeleton className="h-8 w-2/3" />
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[66px]" />)}
        </div>
      ) : report.isHealthy ? (
        <div className="px-5">
          <p className="display text-[30px]">Nothing needs attention</p>
          <p className="text-ink2 mt-3 max-w-[36ch]">
            Nothing is waiting to be washed, nothing has gone unworn, nothing is worn too often, and there are no gaps.
          </p>
        </div>
      ) : (
        <div className="lg:grid lg:grid-cols-2 lg:gap-x-2 lg:items-start">
          {report.washQueue.length > 0 && (
            <Group
              title={`${report.washQueue.length} to wash`}
              why="Left out of outfit suggestions until they are clean."
            >
              <ItemRows
                onOpen={open}
                rows={report.washQueue.map((item) => ({
                  item,
                  fact: item.last_worn_at ? `worn ${daysAgo(item.last_worn_at).toLowerCase()}` : '',
                }))}
              />
            </Group>
          )}

          {report.overused.length > 0 && (
            <Group
              title={`${report.overused.length} worn a lot`}
              why={`Worn more than ${OVERUSE_THRESHOLD} times in the last ${WINDOW_DAYS} days. Worth resting, or owning a second.`}
            >
              <ItemRows
                onOpen={open}
                rows={report.overused.map(({ item, recentWears }) => ({ item, fact: `${recentWears} wears` }))}
              />
            </Group>
          )}

          {report.neverWorn.length > 0 && (
            <Group
              title={`${report.neverWorn.length} never worn`}
              why={`Owned for more than ${WINDOW_DAYS} days and still at zero wears.`}
            >
              <ItemRows
                onOpen={open}
                rows={[...report.neverWorn]
                  .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
                  .map((item) => ({ item, fact: `added ${daysAgo(item.created_at).toLowerCase()}` }))}
              />
            </Group>
          )}

          {report.gaps.length > 0 && (
            <Group
              title={report.gaps.length === 1 ? '1 gap' : `${report.gaps.length} gaps`}
              why="Missing pieces for occasions you already dress for."
            >
              <ul className="mt-4 border-t-2 border-ink">
                {report.gaps.map((gap) => (
                  <li key={gap} className="row font-semibold">{gap}</li>
                ))}
              </ul>
            </Group>
          )}
        </div>
      )}
    </motion.main>
  )
}
