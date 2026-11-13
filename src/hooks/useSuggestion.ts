import { useState, useCallback } from 'react'
import { useOutfits } from './useOutfits'
import { useWeather } from './useWeather'
import { useAppStore } from '@/store/useAppStore'
import { generateSuggestion } from '@/lib/groq'
import { localDateKey } from '@/lib/utils'
import type { DailySuggestion } from '@/types'

export function useSuggestion() {
  const { data: outfits } = useOutfits()
  const { data: weather } = useWeather()
  const activeOccasion = useAppStore((s) => s.activeOccasion)
  const suggestion = useAppStore((s) => s.suggestion)
  const setSuggestion = useAppStore((s) => s.setSuggestion)
  const setSuggestionDate = useAppStore((s) => s.setSuggestionDate)
  const [isLoading, setIsLoading] = useState(false)
  // Whether a pick has actually run. Until then an empty result means "not yet",
  // not "nothing found", and the screen should keep showing the skeleton.
  const [attempted, setAttempted] = useState(false)

  const generate = useCallback(async (force = false) => {
    if (!outfits?.length || !weather) return
    // Computed per call, not at module scope: an installed PWA can stay alive
    // across midnight, and a date captured at load would never advance.
    const today = localDateKey()
    // Read suggestion/date from store directly to avoid stale closure & unstable ref
    const { suggestion: currSuggestion, suggestionDate } = useAppStore.getState()
    if (!force && currSuggestion && suggestionDate === today) return

    setIsLoading(true)
    try {
      const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
      const pool = outfits.filter((o) => {
        if (!o.items) return false
        const allClean = o.items.every((i) => i.wash_state !== 'needs_wash')
        if (!allClean) return false
        if (activeOccasion !== 'all' && !o.occasion_tags.includes(activeOccasion)) return false
        return true
      })

      if (!pool.length) { setIsLoading(false); return }

      const sorted = [...pool].sort((a, b) => {
        const aTime = a.last_worn_at ? new Date(a.last_worn_at).getTime() : 0
        const bTime = b.last_worn_at ? new Date(b.last_worn_at).getTime() : 0
        return aTime - bTime
      })

      // Prefer outfits not worn in the last 7 days; fall back to full pool (least-recently-worn first)
      const fresh = sorted.filter((o) => !o.last_worn_at || new Date(o.last_worn_at).getTime() < weekAgo)
      const candidates = (fresh.length ? fresh : sorted).slice(0, 5)

      const result = await generateSuggestion(
        candidates.map((o) => ({ id: o.id, name: o.name, items: o.items ?? [] })),
        weather,
        activeOccasion
      )

      if (result) {
        const outfit = candidates.find((o) => o.id === result.outfitId) ?? candidates[0]
        const daily: DailySuggestion = {
          outfit,
          reasoning: result.reasoning,
          weather,
          occasion: activeOccasion === 'all' ? 'casual' : activeOccasion,
        }
        setSuggestion(daily)
        setSuggestionDate(today)
      }
    } finally {
      setIsLoading(false)
      setAttempted(true)
    }
  }, [outfits, weather, activeOccasion, setSuggestion, setSuggestionDate])

  const refresh = useCallback(() => generate(true), [generate])

  return { suggestion, isLoading, attempted, generate, refresh }
}
