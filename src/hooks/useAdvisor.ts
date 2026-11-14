import { useState } from 'react'
import { useItems } from './useItems'
import { readItemFromLink, type LinkFailure } from '@/lib/linkReader'
import { enrichFromPhoto, analyzeCompatibility, groqFailureMessage } from '@/lib/groq'
import type { AdvisorAnalysis, Item } from '@/types'
import toast from 'react-hot-toast'

type AdvisorInput = { url: string } | { imageUrl: string }

/** Why analyze() stopped: a link problem, a failed AI step, or something unforeseen. */
export type AdvisorFailure = LinkFailure | 'analysis' | 'unexpected'

interface AdvisorState {
  candidate: Partial<Item> | null
  analysis: AdvisorAnalysis | null
  isLoading: boolean
  error: AdvisorFailure | null
}

/** The Advisor's way past a page it can't read is its photo mode. */
function linkFailureMessage(reason: LinkFailure): string {
  switch (reason) {
    case 'blocked': return 'This shop blocks automatic reading. Upload a screenshot of the product instead.'
    case 'unreadable': return "Couldn't read that page. Upload a photo of the product instead."
    case 'ai': return groqFailureMessage()
  }
}

export function useAdvisor() {
  const { data: items } = useItems()
  const [state, setState] = useState<AdvisorState>({
    candidate: null,
    analysis: null,
    isLoading: false,
    error: null,
  })

  function fail(error: AdvisorFailure, message: string): AdvisorFailure {
    toast.error(message)
    setState((s) => ({ ...s, isLoading: false, error }))
    return error
  }

  /** Resolves to why it stopped, or null once a verdict is in, so the screen can react. */
  async function analyze(input: AdvisorInput): Promise<AdvisorFailure | null> {
    setState({ candidate: null, analysis: null, isLoading: true, error: null })
    try {
      let candidate: Partial<Item>
      if ('url' in input) {
        const read = await readItemFromLink(input.url)
        if (!read.ok) return fail(read.reason, linkFailureMessage(read.reason))
        candidate = read.item
      } else {
        const fromPhoto = await enrichFromPhoto(input.imageUrl)
        if (!fromPhoto) return fail('ai', groqFailureMessage())
        candidate = fromPhoto
      }

      const analysis = await analyzeCompatibility(candidate, items ?? [])
      if (!analysis) return fail('analysis', groqFailureMessage())

      setState({ candidate, analysis, isLoading: false, error: null })
      return null
    } catch {
      return fail('unexpected', 'Something went wrong on our side. Try again.')
    }
  }

  function reset() {
    setState({ candidate: null, analysis: null, isLoading: false, error: null })
  }

  return { ...state, analyze, reset }
}
