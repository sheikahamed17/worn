import type { WeatherSnapshot } from '@/types'
import { localDateKey } from './utils'

const DEFAULT_LAT = import.meta.env.VITE_DEFAULT_LAT ? Number(import.meta.env.VITE_DEFAULT_LAT) : 12.9716
const DEFAULT_LON = import.meta.env.VITE_DEFAULT_LON ? Number(import.meta.env.VITE_DEFAULT_LON) : 80.2209

const OVERRIDE_KEY = 'worn_weather_override'

/** The conditions codeToDescription can produce — the override sheet offers exactly these. */
export const CONDITIONS = ['Clear', 'Cloudy', 'Rainy', 'Showers', 'Snowy', 'Humid'] as const

// Coordinates are part of the key so travelling re-fetches instead of serving the
// weather for wherever you opened the app this morning.
function cacheKey(lat: number, lon: number) {
  return `worn_weather_${localDateKey()}_${lat.toFixed(1)}_${lon.toFixed(1)}`
}

function codeToDescription(code: number): string {
  if (code === 0) return 'Clear'
  if (code <= 3) return 'Cloudy'
  if (code <= 67) return 'Rainy'
  if (code <= 77) return 'Snowy'
  if (code <= 82) return 'Showers'
  return 'Humid'
}

/** Last-resort place name: 'Asia/Kolkata' -> 'Kolkata'. Costs nothing and needs no network. */
function cityFromTimezone(): string {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? ''
  return tz.split('/').pop()?.replace(/_/g, ' ') || 'your area'
}

/** Resolves to null rather than rejecting, so a denied prompt is not an error path. */
export function getPosition(): Promise<{ lat: number; lon: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null)
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      () => resolve(null),
      { timeout: 8000, maximumAge: 1000 * 60 * 60 * 6 }
    )
  })
}

async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`
    )
    if (!res.ok) return cityFromTimezone()
    const data = await res.json()
    return data.city || data.locality || data.principalSubdivision || cityFromTimezone()
  } catch {
    return cityFromTimezone()
  }
}

/** A manual reading the user typed in. Scoped to the local day, then it expires itself. */
export function getWeatherOverride(): WeatherSnapshot | null {
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { date: string; snapshot: WeatherSnapshot }
    if (parsed.date !== localDateKey()) {
      localStorage.removeItem(OVERRIDE_KEY)
      return null
    }
    return parsed.snapshot
  } catch {
    return null
  }
}

export function setWeatherOverride(snapshot: WeatherSnapshot | null): void {
  if (!snapshot) {
    localStorage.removeItem(OVERRIDE_KEY)
    return
  }
  localStorage.setItem(OVERRIDE_KEY, JSON.stringify({ date: localDateKey(), snapshot }))
}

export async function fetchWeather(lat = DEFAULT_LAT, lon = DEFAULT_LON): Promise<WeatherSnapshot> {
  // A manual reading always wins — the user can see out of a window, we cannot.
  const override = getWeatherOverride()
  if (override) return override

  const key = cacheKey(lat, lon)
  const cached = localStorage.getItem(key)
  if (cached) {
    try {
      return JSON.parse(cached) as WeatherSnapshot
    } catch {
      localStorage.removeItem(key)
    }
  }

  try {
    // timezone=auto makes current.time local rather than UTC.
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`
    const res = await fetch(url)
    if (!res.ok) throw new Error(`open-meteo ${res.status}`)
    const data = await res.json()
    const code = data.current?.weather_code ?? data.current?.weathercode
    const snap: WeatherSnapshot = {
      temp: Math.round(data.current.temperature_2m),
      description: codeToDescription(Number(code)),
      city: await reverseGeocode(lat, lon),
    }
    localStorage.setItem(key, JSON.stringify(snap))
    return snap
  } catch {
    // Don't claim a city we never confirmed.
    return { temp: 30, description: 'Humid', city: cityFromTimezone() }
  }
}
