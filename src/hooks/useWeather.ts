import { useQuery } from '@tanstack/react-query'
import { fetchWeather, getPosition } from '@/lib/weather'

export function useWeather() {
  return useQuery({
    queryKey: ['weather'],
    queryFn: async () => {
      // getPosition resolves to null when geolocation is denied or unavailable,
      // in which case fetchWeather falls back to the VITE_DEFAULT_* coordinates.
      const coords = await getPosition()
      return coords ? fetchWeather(coords.lat, coords.lon) : fetchWeather()
    },
    // The day-scoped localStorage cache prevents repeat API calls; this only
    // controls how soon a move to a new location can be picked up.
    staleTime: 1000 * 60 * 60,
    retry: false,
  })
}
