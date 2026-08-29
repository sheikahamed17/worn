import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getPendingRating, rateWearLog } from '@/lib/supabase/wearlog'
import { useAppStore } from '@/store/useAppStore'

const DISMISSED_KEY = 'worn_rating_dismissed'

/**
 * Dismissals live in localStorage rather than the database: declining to rate is
 * not a signal worth storing, it just needs to stop the prompt reappearing.
 */
function dismissedIds(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY)
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch {
    return []
  }
}

function rememberDismissal(logId: string): void {
  // Only the last 20 matter; anything older has aged out of the query window.
  const next = [logId, ...dismissedIds().filter((id) => id !== logId)].slice(0, 20)
  localStorage.setItem(DISMISSED_KEY, JSON.stringify(next))
}

export function useWearRating() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')

  const pending = useQuery({
    queryKey: ['pendingRating', userId],
    queryFn: async () => {
      const row = await getPendingRating(userId)
      if (!row) return null
      return dismissedIds().includes(row.id) ? null : row
    },
    enabled: !!userId,
    staleTime: 1000 * 60 * 5,
  })

  const rate = useMutation({
    mutationFn: ({ logId, rating }: { logId: string; rating: number }) => rateWearLog(logId, rating),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pendingRating', userId] })
      // OutfitDetail averages these, so its rating tile is stale after a write.
      // Key is ['wearlogs', outfitId] in OutfitDetail - lowercase, and prefix-matched.
      qc.invalidateQueries({ queryKey: ['wearlogs'] })
    },
  })

  function dismiss(logId: string) {
    rememberDismissal(logId)
    // The queryFn re-reads localStorage, so invalidating is what hides the prompt.
    qc.invalidateQueries({ queryKey: ['pendingRating', userId] })
  }

  return { pending: pending.data ?? null, rate, dismiss }
}
