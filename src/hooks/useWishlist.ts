import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getWishlist, updateWishlistStatus, convertToBought } from '@/lib/data/wishlist'
import { useAppStore } from '@/store/useAppStore'
import type { WishlistStatus } from '@/types'

export function useWishlist() {
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useQuery({
    queryKey: ['wishlist', userId],
    queryFn: () => getWishlist(),
    enabled: !!userId,
  })
}

export function useUpdateWishlistStatus() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: WishlistStatus }) => updateWishlistStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['wishlist', userId] }),
  })
}

export function useConvertToBought() {
  const qc = useQueryClient()
  const userId = useAppStore((s) => s.user?.id ?? '')
  return useMutation({
    mutationFn: (id: string) => convertToBought(id),
    // Settled, not just success: a 409 "already bought" (a double tap, another tab) means
    // the lists on screen are stale too.
    onSettled: () => {
      // convertToBought writes to both tables, so both caches are stale.
      qc.invalidateQueries({ queryKey: ['wishlist', userId] })
      qc.invalidateQueries({ queryKey: ['items', userId] })
    },
  })
}
