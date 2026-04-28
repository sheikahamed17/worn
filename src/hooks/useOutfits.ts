import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getOutfits, getOutfit, createOutfit, updateOutfit, deleteOutfit, logWear } from '@/lib/supabase/outfits'
import { useAppStore } from '@/store/useAppStore'
import type { Outfit, Occasion } from '@/types'

export function useOutfits() {
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useQuery({
    queryKey: ['outfits', userId],
    queryFn: () => getOutfits(userId),
    enabled: !!userId,
  })
}

export function useOutfit(id: string) {
  return useQuery({
    queryKey: ['outfit', id],
    queryFn: () => getOutfit(id),
    enabled: !!id,
  })
}

export function useCreateOutfit() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: (data: Omit<Outfit, 'id' | 'created_at' | 'items'>) => createOutfit(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['outfits', userId] }),
  })
}

export function useUpdateOutfit() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Outfit> }) => updateOutfit(id, data),
    onSuccess: (_r, { id }) => {
      qc.invalidateQueries({ queryKey: ['outfits', userId] })
      qc.invalidateQueries({ queryKey: ['outfit', id] })
    },
  })
}

export function useDeleteOutfit() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: (id: string) => deleteOutfit(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['outfits', userId] }),
  })
}

export function useLogWear() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: ({ outfitId, occasion, weather_temp, weather_desc, item_ids }: {
      outfitId: string
      occasion?: Occasion
      weather_temp?: number
      weather_desc?: string
      item_ids: string[]
    }) => logWear(outfitId, userId, { occasion, weather_temp, weather_desc, item_ids }),
    onSuccess: (_r, { outfitId }) => {
      qc.invalidateQueries({ queryKey: ['outfits', userId] })
      qc.invalidateQueries({ queryKey: ['outfit', outfitId] })
      qc.invalidateQueries({ queryKey: ['items', userId] })
    },
  })
}
