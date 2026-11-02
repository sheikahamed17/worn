import { apiJson } from '@/lib/api'
import type { Item, Outfit, Occasion } from '@/types'

function withItems(outfit: Outfit, byId: Map<string, Item>): Outfit {
  return { ...outfit, items: outfit.item_ids.map((id) => byId.get(id)).filter((i): i is Item => Boolean(i)) }
}

export async function getOutfits(): Promise<Outfit[]> {
  try {
    // Hydrate items, the same way getOutfit does for a single row. Without this
    // every consumer sees `items: undefined`: useSuggestion drops the outfit
    // outright (`if (!o.items) return false`, so the daily suggestion never
    // appears) and OutfitCard renders no thumbnails. The whole wardrobe comes in
    // one request, rather than an id list that could outgrow a URL.
    const [outfits, items] = await Promise.all([
      apiJson<Outfit[]>('/api/outfits'),
      apiJson<Item[]>('/api/items'),
    ])
    const byId = new Map(items.map((i) => [i.id, i]))
    return outfits.map((o) => withItems(o, byId))
  } catch {
    return []
  }
}

export async function getOutfit(id: string): Promise<Outfit | null> {
  try {
    const outfit = await apiJson<Outfit>(`/api/outfits/${id}`)
    if (!outfit.item_ids.length) return { ...outfit, items: [] }
    const items = await apiJson<Item[]>(`/api/items?ids=${encodeURIComponent(JSON.stringify(outfit.item_ids))}`)
    return withItems(outfit, new Map(items.map((i) => [i.id, i])))
  } catch {
    return null
  }
}

export async function createOutfit(data: Omit<Outfit, 'id' | 'created_at' | 'items'>): Promise<Outfit> {
  return apiJson<Outfit>('/api/outfits', { method: 'POST', body: JSON.stringify(data) })
}

export async function updateOutfit(id: string, data: Partial<Outfit>): Promise<Outfit> {
  const { items: _, ...rest } = data
  return apiJson<Outfit>(`/api/outfits/${id}`, { method: 'PATCH', body: JSON.stringify(rest) })
}

export async function deleteOutfit(id: string): Promise<void> {
  await apiJson(`/api/outfits/${id}`, { method: 'DELETE' })
}

/** Logs the wear and bumps the outfit's and every item's counters, in one transaction. */
export async function logWear(
  outfitId: string,
  context: { occasion?: Occasion; weather_temp?: number; weather_desc?: string; item_ids: string[] }
): Promise<void> {
  await apiJson(`/api/outfits/${outfitId}/wear`, { method: 'POST', body: JSON.stringify(context) })
}
