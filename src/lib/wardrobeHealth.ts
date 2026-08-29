import type { Item, WearLog, Category, Occasion } from '@/types'

const DAY_MS = 24 * 60 * 60 * 1000

export const WINDOW_DAYS = 30
export const OVERUSE_THRESHOLD = 10

/** The categories an outfit needs to be wearable. Outerwear and accessories are optional. */
const CORE_CATEGORIES: Category[] = ['tops', 'bottoms', 'footwear']

const CATEGORY_LABEL: Record<string, string> = {
  tops: 'top',
  bottoms: 'bottoms',
  footwear: 'footwear',
}

export interface OverusedItem {
  item: Item
  recentWears: number
}

export interface HealthReport {
  washQueue: Item[]
  neverWorn: Item[]
  overused: OverusedItem[]
  gaps: string[]
  /** True when nothing needs attention — lets the screen say so instead of showing empty boxes. */
  isHealthy: boolean
}

/**
 * Pure: everything it needs is passed in, so the rules can be tested directly
 * rather than by reading a rendered screen. `now` is injectable for the same reason.
 */
export function buildHealthReport(
  items: Item[],
  recentLogs: WearLog[],
  now: Date = new Date()
): HealthReport {
  const cutoff = now.getTime() - WINDOW_DAYS * DAY_MS

  const washQueue = items.filter((i) => i.wash_state === 'needs_wash')

  // The age gate matters: something bought last week has not had a fair chance to
  // be worn, and calling it neglected would be noise.
  const neverWorn = items.filter(
    (i) => i.wear_count === 0 && new Date(i.created_at).getTime() < cutoff
  )

  // item.wear_count is a lifetime total, so recent usage has to come from the logs.
  const wearsInWindow = new Map<string, number>()
  for (const log of recentLogs) {
    if (log.skipped) continue
    if (new Date(log.worn_at).getTime() < cutoff) continue
    for (const id of log.item_ids ?? []) {
      wearsInWindow.set(id, (wearsInWindow.get(id) ?? 0) + 1)
    }
  }

  const overused = items
    .map((item) => ({ item, recentWears: wearsInWindow.get(item.id) ?? 0 }))
    .filter((entry) => entry.recentWears > OVERUSE_THRESHOLD)
    .sort((a, b) => b.recentWears - a.recentWears)

  const gaps = findGaps(items)

  return {
    washQueue,
    neverWorn,
    overused,
    gaps,
    isHealthy: !washQueue.length && !neverWorn.length && !overused.length && !gaps.length,
  }
}

/**
 * Only reports gaps for occasions the wardrobe actually uses. Telling someone who
 * owns nothing gym-tagged that they lack gym shoes is noise, not a finding.
 */
function findGaps(items: Item[]): string[] {
  if (!items.length) return []

  const gaps: string[] = []
  const occasions = new Set<Occasion>()
  for (const item of items) {
    for (const occasion of item.occasion_tags ?? []) occasions.add(occasion)
  }

  for (const occasion of [...occasions].sort()) {
    for (const category of CORE_CATEGORIES) {
      const covered = items.some(
        (i) => i.category === category && (i.occasion_tags ?? []).includes(occasion)
      )
      if (!covered) gaps.push(`No ${occasion} ${CATEGORY_LABEL[category]}`)
    }
  }

  if (!items.some((i) => i.category === 'outerwear')) gaps.push('No outerwear at all')

  return gaps
}
