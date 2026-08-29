import { supabase } from './client'
import type { WearLog } from '@/types'

export async function getWearLogs(userId: string, outfitId?: string): Promise<WearLog[]> {
  let q = supabase.from('wear_logs').select('*').eq('user_id', userId)
  if (outfitId) q = q.eq('outfit_id', outfitId)
  const { data } = await q.order('worn_at', { ascending: false }).limit(20)
  return data ?? []
}

export async function logSkip(userId: string, outfitId: string): Promise<void> {
  await supabase.from('wear_logs').insert({
    user_id: userId,
    outfit_id: outfitId,
    item_ids: [],
    worn_at: new Date().toISOString(),
    skipped: true,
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
export async function getPendingRating(userId: string): Promise<PendingRating | null> {
  const now = Date.now()
  const { data, error } = await supabase
    .from('wear_logs')
    .select('id, worn_at, outfits(name)')
    .eq('user_id', userId)
    .eq('skipped', false)
    .is('rating', null)
    .gte('worn_at', new Date(now - RATING_MAX_AGE_MS).toISOString())
    .lte('worn_at', new Date(now - RATING_MIN_AGE_MS).toISOString())
    .order('worn_at', { ascending: false })
    .limit(1)

  if (error || !data?.length) return null

  const row = data[0] as { id: string; worn_at: string; outfits: unknown }
  // PostgREST returns a to-one embed as an object, but has shipped it as a
  // single-element array before now. Accept either rather than crash on a name.
  const embed = row.outfits
  const outfit = (Array.isArray(embed) ? embed[0] : embed) as { name?: string } | null | undefined

  return { id: row.id, outfitName: outfit?.name ?? 'that outfit', wornAt: row.worn_at }
}

export async function rateWearLog(logId: string, rating: number): Promise<void> {
  const { error } = await supabase.from('wear_logs').update({ rating }).eq('id', logId)
  if (error) throw error
}

/**
 * Every wear log since `sinceIso`, for the health dashboard's 30-day tallies.
 *
 * Separate from getWearLogs because that one is capped at 20 rows for an outfit's
 * history panel - far too few to count usage across a whole wardrobe.
 */
export async function getWearLogsSince(userId: string, sinceIso: string): Promise<WearLog[]> {
  const { data, error } = await supabase
    .from('wear_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('worn_at', sinceIso)
    .order('worn_at', { ascending: false })
  if (error) return []
  return data ?? []
}
