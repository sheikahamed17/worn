import { apiJson } from '@/lib/api'
import { createItem } from './items'
import { clip, safeHref, textList } from '@/lib/utils'
import type { Category, WishlistItem, WishlistStatus, Item } from '@/types'

const CATEGORIES: Category[] = ['tops', 'bottoms', 'footwear', 'outerwear', 'accessories']

export async function getWishlist(): Promise<WishlistItem[]> {
  return apiJson<WishlistItem[]>('/api/wishlist').catch(() => [])
}

export async function createWishlistItem(data: Omit<WishlistItem, 'id' | 'created_at'>): Promise<WishlistItem> {
  return apiJson<WishlistItem>('/api/wishlist', { method: 'POST', body: JSON.stringify(data) })
}

export async function updateWishlistStatus(id: string, status: WishlistStatus): Promise<void> {
  await apiJson(`/api/wishlist/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
}

export async function convertToBought(id: string): Promise<Item> {
  const wish = await apiJson<WishlistItem>(`/api/wishlist/${id}`).catch(() => null)
  if (!wish) throw new Error('Wishlist item not found')
  await updateWishlistStatus(id, 'bought')
  const candidate = wish.candidate_item
  return createItem({
    user_id: wish.user_id,
    name: clip(wish.name ?? candidate?.name, 200) ?? 'Unknown item',
    brand: clip(wish.brand ?? candidate?.brand, 120),
    source_url: safeHref(wish.source_url),
    image_url: safeHref(wish.image_url ?? candidate?.image_url),
    // The candidate is the AI's reading; the Worker only takes categories and lists it knows.
    category: candidate?.category && CATEGORIES.includes(candidate.category) ? candidate.category : 'tops',
    color: textList(candidate?.color),
    style_tags: textList(candidate?.style_tags),
    season: textList(candidate?.season) as Item['season'],
    occasion_tags: textList(candidate?.occasion_tags) as Item['occasion_tags'],
    wash_state: 'clean',
    wear_count: 0,
  })
}
