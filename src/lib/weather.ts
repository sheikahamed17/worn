import type { WeatherSnapshot } from '@/types'

const DEFAULT_LAT = import.meta.env.VITE_DEFAULT_LAT ? Number(import.meta.env.VITE_DEFAULT_LAT) : 12.9716
const DEFAULT_LON = import.meta.env.VITE_DEFAULT_LON ? Number(import.meta.env.VITE_DEFAULT_LON) : 80.2209
const CITY = 'Chennai'

function cacheKey() {
  return `worn_weather_${new Date().toISOString().slice(0, 10)}`
}

function codeToDescription(code: number): string {
  if (code === 0) return 'Clear'
  if (code <= 3) return 'Cloudy'
  if (code <= 67) return 'Rainy'
  if (code <= 77) return 'Snowy'
  if (code <= 82) return 'Showers'
  return 'Humid'
}

export async function fetchWeather(lat = DEFAULT_LAT, lon = DEFAULT_LON): Promise<WeatherSnapshot> {
  const key = cacheKey()
  const cached = localStorage.getItem(key)
  if (cached) return JSON.parse(cached) as WeatherSnapshot

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weathercode`
    const res = await fetch(url)
    const data = await res.json()
    const snap: WeatherSnapshot = {
      temp: Math.round(data.current.temperature_2m),
      description: codeToDescription(data.current.weathercode),
      city: CITY,
    }
    localStorage.setItem(key, JSON.stringify(snap))
    return snap
  } catch {
    return { temp: 30, description: 'Humid', city: CITY }
  }
}
