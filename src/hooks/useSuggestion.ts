import { useState, useCallback } from 'react'
import { useOutfits } from './useOutfits'
import { useWeather } from './useWeather'
import { useAppStore } from '@/store/useAppStore'
import { generateSuggestion } from '@/lib/groq'
import type { DailySuggestion } from '@/types'

const TODAY = new Date().toISOString().slice(0, 10)

export function useSuggestion() {
  const { data: outfits } = useOutfits()
  const { data: weather } = useWeather()
  const activeOccasion = useAppStore((s) => s.activeOccasion)
  const suggestion = useAppStore((s) => s.suggestion)
  const suggestionDate = useAppStore((s) => s.suggestionDate)
  const setSuggestion = useAppStore((s) => s.setSuggestion)
  const setSuggestionDate = useAppStore((s) => s.setSuggestionDate)
  const [isLoading, setIsLoading] = useState(false)

  const generate = useCallback(async (force = false) => {
    if (!outfits?.length || !weather) return
    if (!force && suggestion && suggestionDate === TODAY) return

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

      const sorted = [...pool].sort((a, b) => {
        const aTime = a.last_worn_at ? new Date(a.last_worn_at).getTime() : 0
        const bTime = b.last_worn_at ? new Date(b.last_worn_at).getTime() : 0
        return aTime - bTime
      })

      const candidates = sorted
        .filter((o) => !o.last_worn_at || new Date(o.last_worn_at).getTime() < weekAgo)
        .slice(0, 5)

      if (!candidates.length) { setIsLoading(false); return }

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
        setSuggestionDate(TODAY)
      }
    } finally {
      setIsLoading(false)
    }
  }, [outfits, weather, activeOccasion, suggestion, suggestionDate, setSuggestion, setSuggestionDate])

  const refresh = useCallback(() => generate(true), [generate])

  return { suggestion, isLoading, generate, refresh }
}
