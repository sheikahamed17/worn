import { apiJson } from '@/lib/api'
import type { Item, WashState } from '@/types'
import toast from 'react-hot-toast'

export async function getItems(): Promise<Item[]> {
  try {
    return await apiJson<Item[]>('/api/items')
  } catch {
    toast.error('Failed to load items')
    return []
  }
}

export async function getItem(id: string): Promise<Item | null> {
  return apiJson<Item>(`/api/items/${id}`).catch(() => null)
}

export async function createItem(data: Omit<Item, 'id' | 'created_at' | 'updated_at'>): Promise<Item> {
  return apiJson<Item>('/api/items', { method: 'POST', body: JSON.stringify(data) })
}

export async function updateItem(id: string, data: Partial<Item>): Promise<Item> {
  return apiJson<Item>(`/api/items/${id}`, { method: 'PATCH', body: JSON.stringify(data) })
}

export async function updateWashState(id: string, state: WashState): Promise<void> {
  await updateItem(id, { wash_state: state })
}

export async function deleteItem(id: string): Promise<void> {
  await apiJson(`/api/items/${id}`, { method: 'DELETE' })
}

/** Bumps wear_count and marks a clean item worn, atomically on the Worker. */
export async function incrementWearCount(id: string): Promise<void> {
  await apiJson(`/api/items/${id}/wear`, { method: 'POST' })
}
