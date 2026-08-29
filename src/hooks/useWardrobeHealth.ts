import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useItems } from './useItems'
import { getWearLogsSince } from '@/lib/supabase/wearlog'
import { buildHealthReport, WINDOW_DAYS } from '@/lib/wardrobeHealth'
import { useAppStore } from '@/store/useAppStore'

const DAY_MS = 24 * 60 * 60 * 1000

export function useWardrobeHealth() {
  const userId = useAppStore((s) => s.user?.id ?? '')
  const { data: items = [], isLoading: itemsLoading } = useItems()

  const { data: logs = [], isLoading: logsLoading } = useQuery({
    queryKey: ['wearlogsSince', userId],
    // The cutoff is computed here rather than during render: reading the clock in a
    // render body is impure (react-hooks/purity) and would also change every pass.
    queryFn: () => getWearLogsSince(userId, new Date(Date.now() - WINDOW_DAYS * DAY_MS).toISOString()),
    enabled: !!userId,
    staleTime: 1000 * 60 * 30,
  })

  // Memoised so the report is not rebuilt on every unrelated render, and so its
  // internal `now` stays stable while the inputs do.
  const report = useMemo(() => buildHealthReport(items, logs), [items, logs])

  return { report, isLoading: itemsLoading || logsLoading }
}
