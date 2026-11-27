import { apiJson } from '@/lib/api'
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

/** The Worker's 409 message when the wish was already turned into an item (worker/data.ts buyWish). */
export const ALREADY_BOUGHT = 'already bought'

/**
 * "I bought it": the Worker turns the wish into an item and marks it bought in one
 * transaction (buyWish in worker/data.ts), so a double tap can never add it twice.
 */
export async function convertToBought(id: string): Promise<Item> {
  return apiJson<Item>(`/api/wishlist/${id}/bought`, { method: 'POST' })
}
