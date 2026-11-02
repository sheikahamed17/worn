import { apiJson } from '@/lib/api'
import type { Outfit, WearLog } from '@/types'

export async function getWearLogs(outfitId?: string): Promise<WearLog[]> {
  const params = new URLSearchParams({ limit: '20' })
  if (outfitId) params.set('outfit_id', outfitId)
  return apiJson<WearLog[]>(`/api/wear_logs?${params}`).catch(() => [])
}

export async function logSkip(outfitId: string): Promise<void> {
  await apiJson('/api/wear_logs', {
    method: 'POST',
    body: JSON.stringify({ outfit_id: outfitId, item_ids: [], worn_at: new Date().toISOString(), skipped: true }),
  })
}

// A pick made minutes ago hasn't been worn yet, and after two days the memory is
// gone. Between those bounds the answer is worth something.
const RATING_MIN_AGE_MS = 4 * 60 * 60 * 1000
const RATING_MAX_AGE_MS = 48 * 60 * 60 * 1000

export interface PendingRating {
  id: string
  outfitName: string
  wornAt: string
}

/** The most recent actually-worn outfit still missing a rating, or null. */
export async function getPendingRating(): Promise<PendingRating | null> {
  const now = Date.now()
  try {
    const recent = await getWearLogsSince(new Date(now - RATING_MAX_AGE_MS).toISOString())
    // Newest first, so the first match is the most recent. ISO strings compare as times.
    const cutoff = new Date(now - RATING_MIN_AGE_MS).toISOString()
    const log = recent.find((l) => !l.skipped && l.rating == null && l.worn_at <= cutoff)
    if (!log) return null

    // outfit_id is null once the outfit has been deleted; the prompt still makes sense.
    const outfit = log.outfit_id ? await apiJson<Outfit>(`/api/outfits/${log.outfit_id}`).catch(() => null) : null
    return { id: log.id, outfitName: outfit?.name ?? 'that outfit', wornAt: log.worn_at }
  } catch {
    return null
  }
}

export async function rateWearLog(logId: string, rating: number): Promise<void> {
  await apiJson(`/api/wear_logs/${logId}`, { method: 'PATCH', body: JSON.stringify({ rating }) })
}

/**
 * Every wear log since `sinceIso`, for the health dashboard's 30-day tallies.
 *
 * Separate from getWearLogs because that one is capped at 20 rows for an outfit's
 * history panel - far too few to count usage across a whole wardrobe.
 */
export async function getWearLogsSince(sinceIso: string): Promise<WearLog[]> {
  return apiJson<WearLog[]>(`/api/wear_logs?since=${encodeURIComponent(sinceIso)}`).catch(() => [])
}
