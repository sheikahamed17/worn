import { supabase } from './client'
import { createItem } from './items'
import type { WishlistItem, WishlistStatus, Item } from '@/types'

export async function getWishlist(userId: string): Promise<WishlistItem[]> {
  const { data } = await supabase
    .from('wishlist')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  return data ?? []
}

export async function createWishlistItem(data: Omit<WishlistItem, 'id' | 'created_at'>): Promise<WishlistItem> {
  const { data: row, error } = await supabase.from('wishlist').insert(data).select().single()
  if (error) throw error
  return row
}

export async function updateWishlistStatus(id: string, status: WishlistStatus): Promise<void> {
  const { error } = await supabase.from('wishlist').update({ status }).eq('id', id)
  if (error) throw error
}

export async function convertToBought(id: string, userId: string): Promise<Item> {
  const { data: wish, error } = await supabase.from('wishlist').select('*').eq('id', id).single()
  if (error || !wish) throw new Error('Wishlist item not found')
  await supabase.from('wishlist').update({ status: 'bought' }).eq('id', id)
  const candidate = wish.candidate_item as Partial<Item> | undefined
  const item = await createItem({
    user_id: userId,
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
  return item
}
