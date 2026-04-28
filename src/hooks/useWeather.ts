import { useQuery } from '@tanstack/react-query'
import { fetchWeather } from '@/lib/weather'

export function useWeather() {
  return useQuery({
    queryKey: ['weather'],
    queryFn: () => fetchWeather(),
    staleTime: 1000 * 60 * 60 * 24,
    retry: false,
  })
}
