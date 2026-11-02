import { apiJson } from '@/lib/api'
import { createItem } from './items'
import type { WishlistItem, WishlistStatus, Item } from '@/types'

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
    name: wish.name ?? candidate?.name ?? 'Unknown item',
    brand: wish.brand ?? candidate?.brand,
    source_url: wish.source_url,
    image_url: wish.image_url ?? candidate?.image_url,
    category: candidate?.category ?? 'tops',
    color: candidate?.color ?? [],
    style_tags: candidate?.style_tags ?? [],
    season: candidate?.season ?? [],
    occasion_tags: candidate?.occasion_tags ?? [],
    wash_state: 'clean',
    wear_count: 0,
  })
}
