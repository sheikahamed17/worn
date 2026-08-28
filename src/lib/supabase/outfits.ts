import { supabase } from './client'
import { incrementWearCount } from './items'
import type { Item, Outfit, Occasion } from '@/types'

export async function getOutfits(userId: string): Promise<Outfit[]> {
  const { data, error } = await supabase
    .from('outfits')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) return []
  const outfits: Outfit[] = data ?? []

  // Hydrate items, the same way getOutfit does for a single row. Without this
  // every consumer sees `items: undefined`: useSuggestion drops the outfit
  // outright (`if (!o.items) return false`, so the daily suggestion never
  // appears) and OutfitCard renders no thumbnails. One batched query, not one
  // per outfit.
  const ids = [...new Set(outfits.flatMap((o) => o.item_ids ?? []))]
  if (!ids.length) return outfits.map((o) => ({ ...o, items: [] }))

  const { data: items } = await supabase.from('items').select('*').in('id', ids)
  const byId = new Map<string, Item>((items ?? []).map((i: Item) => [i.id, i]))
  return outfits.map((o) => ({
    ...o,
    items: (o.item_ids ?? []).map((id) => byId.get(id)).filter((i): i is Item => Boolean(i)),
  }))
}

export async function getOutfit(id: string): Promise<Outfit | null> {
  const { data: outfit, error } = await supabase.from('outfits').select('*').eq('id', id).single()
  if (error || !outfit) return null
  if (outfit.item_ids?.length) {
    const { data: items } = await supabase.from('items').select('*').in('id', outfit.item_ids)
    outfit.items = items ?? []
  }
  return outfit
}

export async function createOutfit(data: Omit<Outfit, 'id' | 'created_at' | 'items'>): Promise<Outfit> {
  const { data: row, error } = await supabase.from('outfits').insert(data).select().single()
  if (error) throw error
  return row
}

export async function updateOutfit(id: string, data: Partial<Outfit>): Promise<Outfit> {
  const { items: _, ...rest } = data
  const { data: row, error } = await supabase.from('outfits').update(rest).eq('id', id).select().single()
  if (error) throw error
  return row
}

export async function deleteOutfit(id: string): Promise<void> {
  const { error } = await supabase.from('outfits').delete().eq('id', id)
  if (error) throw error
}

export async function logWear(
  outfitId: string,
  userId: string,
  context: { occasion?: Occasion; weather_temp?: number; weather_desc?: string; item_ids: string[] }
): Promise<void> {
  await supabase.from('wear_logs').insert({
    user_id: userId,
    outfit_id: outfitId,
    item_ids: context.item_ids,
    worn_at: new Date().toISOString(),
    occasion: context.occasion,
    weather_temp: context.weather_temp,
    weather_desc: context.weather_desc,
    skipped: false,
  })
  const { data: outfit } = await supabase.from('outfits').select('wear_count').eq('id', outfitId).single()
  await supabase.from('outfits').update({
    wear_count: (outfit?.wear_count ?? 0) + 1,
    last_worn_at: new Date().toISOString(),
  }).eq('id', outfitId)
  for (const itemId of context.item_ids) {
    await incrementWearCount(itemId)
  }
}
