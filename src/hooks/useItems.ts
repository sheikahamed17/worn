import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getItems, getItem, createItem, updateItem, updateWashState, deleteItem, incrementWearCount } from '@/lib/supabase/items'
import { useAppStore } from '@/store/useAppStore'
import type { Item, WashState } from '@/types'

export function useItems() {
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useQuery({
    queryKey: ['items', userId],
    queryFn: () => getItems(userId),
    enabled: !!userId,
  })
}

export function useItem(id: string) {
  return useQuery({
    queryKey: ['item', id],
    queryFn: () => getItem(id),
    enabled: !!id,
  })
}

export function useCreateItem() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: (data: Omit<Item, 'id' | 'created_at' | 'updated_at'>) => createItem(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['items', userId] }),
  })
}

export function useUpdateItem() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Item> }) => updateItem(id, data),
    onSuccess: (_r, { id }) => {
      qc.invalidateQueries({ queryKey: ['items', userId] })
      qc.invalidateQueries({ queryKey: ['item', id] })
    },
  })
}

export function useUpdateWashState() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: ({ id, state }: { id: string; state: WashState }) => updateWashState(id, state),
    onSuccess: (_r, { id }) => {
      qc.invalidateQueries({ queryKey: ['items', userId] })
      qc.invalidateQueries({ queryKey: ['item', id] })
    },
  })
}

export function useIncrementWearCount() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: (id: string) => incrementWearCount(id),
    onSuccess: (_r, id) => {
      qc.invalidateQueries({ queryKey: ['items', userId] })
      qc.invalidateQueries({ queryKey: ['item', id] })
    },
  })
}

export function useDeleteItem() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: (id: string) => deleteItem(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['items', userId] }),
  })
}
