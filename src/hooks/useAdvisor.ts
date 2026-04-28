import { useState } from 'react'
import { useItems } from './useItems'
import { scrapeUrl } from '@/lib/scraper'
import { enrichFromText, enrichFromPhoto, analyzeCompatibility } from '@/lib/groq'
import type { AdvisorAnalysis, Item } from '@/types'
import toast from 'react-hot-toast'

interface AdvisorInput {
  url?: string
  imageUrl?: string
}

interface AdvisorState {
  candidate: Partial<Item> | null
  analysis: AdvisorAnalysis | null
  isLoading: boolean
  error: string | null
}

export function useAdvisor() {
  const { data: items } = useItems()
  const [state, setState] = useState<AdvisorState>({
    candidate: null,
    analysis: null,
    isLoading: false,
    error: null,
  })

  async function analyze(input: AdvisorInput) {
    setState({ candidate: null, analysis: null, isLoading: true, error: null })
    try {
      let candidate: Partial<Item> | null = null

      if (input.url) {
        const { text, imageUrl } = await scrapeUrl(input.url)
        candidate = text ? await enrichFromText(text) : null
        if (candidate && imageUrl && !candidate.image_url) candidate.image_url = imageUrl
      } else if (input.imageUrl) {
        candidate = await enrichFromPhoto(input.imageUrl)
      }

      if (!candidate) {
        toast.error('AI unavailable. Try again.')
        setState((s) => ({ ...s, isLoading: false, error: 'Enrichment failed' }))
        return
      }

      const analysis = await analyzeCompatibility(candidate, items ?? [])
      if (!analysis) {
        toast.error('Analysis failed. Try again.')
        setState((s) => ({ ...s, isLoading: false, error: 'Analysis failed' }))
        return
      }

      setState({ candidate, analysis, isLoading: false, error: null })
    } catch {
      setState({ candidate: null, analysis: null, isLoading: false, error: 'Unexpected error' })
    }
  }

  function reset() {
    setState({ candidate: null, analysis: null, isLoading: false, error: null })
  }

  return { ...state, analyze, reset }
}
