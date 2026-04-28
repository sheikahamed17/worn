import { supabase } from './client'
import type { Item, WashState } from '@/types'
import toast from 'react-hot-toast'

export async function getItems(userId: string): Promise<Item[]> {
  const { data, error } = await supabase
    .from('items')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
  if (error) { toast.error('Failed to load items'); return [] }
  return data ?? []
}

export async function getItem(id: string): Promise<Item | null> {
  const { data, error } = await supabase.from('items').select('*').eq('id', id).single()
  if (error) return null
  return data
}

export async function createItem(data: Omit<Item, 'id' | 'created_at' | 'updated_at'>): Promise<Item> {
  const { data: row, error } = await supabase.from('items').insert(data).select().single()
  if (error) throw error
  return row
}

export async function updateItem(id: string, data: Partial<Item>): Promise<Item> {
  const { data: row, error } = await supabase.from('items').update(data).eq('id', id).select().single()
  if (error) throw error
  return row
}

export async function updateWashState(id: string, state: WashState): Promise<void> {
  const { error } = await supabase.from('items').update({ wash_state: state }).eq('id', id)
  if (error) throw error
}

export async function deleteItem(id: string): Promise<void> {
  const { error } = await supabase.from('items').delete().eq('id', id)
  if (error) throw error
}

export async function incrementWearCount(id: string): Promise<void> {
  const { data: item } = await supabase.from('items').select('wear_count, wash_state').eq('id', id).single()
  if (!item) return
  const patch: Partial<Item> = {
    wear_count: (item.wear_count ?? 0) + 1,
    last_worn_at: new Date().toISOString(),
  }
  if (item.wash_state === 'clean') patch.wash_state = 'worn'
  await supabase.from('items').update(patch).eq('id', id)
}
