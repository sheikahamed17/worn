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
