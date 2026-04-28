import { create } from 'zustand'
import type { User } from '@supabase/supabase-js'
import type { Occasion, DailySuggestion } from '@/types'

interface AppState {
  user: User | null
  setUser: (user: User | null) => void
  activeOccasion: Occasion | 'all'
  setActiveOccasion: (occasion: Occasion | 'all') => void
  suggestion: DailySuggestion | null
  setSuggestion: (s: DailySuggestion | null) => void
  suggestionDate: string | null
  setSuggestionDate: (d: string | null) => void
}

export const useAppStore = create<AppState>((set) => ({
  user: null,
  setUser: (user) => set({ user }),
  activeOccasion: 'all',
  setActiveOccasion: (activeOccasion) => set({ activeOccasion }),
  suggestion: null,
  setSuggestion: (suggestion) => set({ suggestion }),
  suggestionDate: null,
  setSuggestionDate: (suggestionDate) => set({ suggestionDate }),
}))
