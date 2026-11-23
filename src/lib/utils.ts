import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import imageCompression from 'browser-image-compression'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

/**
 * Local YYYY-MM-DD. Use this for any "is it still today?" key.
 *
 * `toISOString().slice(0, 10)` looks equivalent but is UTC: east of Greenwich it
 * returns yesterday's date until the UTC day catches up (05:30 local in IST), so
 * day-scoped caches roll over at the wrong hour.
 */
export function localDateKey(d = new Date()): string {
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${month}-${day}`
}

export function daysAgo(date: string): string {
  const diff = Date.now() - new Date(date).getTime()
  const days = Math.floor(diff / (1000 * 60 * 60 * 24))
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return `${days} days ago`
}

export async function compressImage(file: File): Promise<File> {
  // No web worker: the library's worker loads its own copy from cdn.jsdelivr.net, which
  // the Content-Security-Policy (public/_headers) does not allow. One 1200px photo is quick.
  return imageCompression(file, { maxSizeMB: 0.8, maxWidthOrHeight: 1200, useWebWorker: false })
}

/**
 * The photo as a data: URL - how photos reach Groq's vision model. Stored photos sit
 * behind Cloudflare Access, so Groq cannot fetch their /api/images URLs itself.
 */
export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

/**
 * The link if it is an http(s) URL the Worker will store (at most 2048 characters), else
 * undefined. Also guards hrefs: a stored javascript: URL must never become a link.
 */
export function safeHref(url: unknown): string | undefined {
  if (typeof url !== 'string' || !url || url.length > 2048) return undefined
  try {
    const { protocol } = new URL(url, window.location.origin)
    return protocol === 'https:' || protocol === 'http:' ? url : undefined
  } catch {
    return undefined
  }
}

/**
 * AI or scraped text cut to the length the Worker stores (see TABLES in worker/data.ts),
 * or undefined when there is none. The Worker refuses a whole save over one long field.
 */
export function clip(value: unknown, max: number): string | undefined {
  const text = typeof value === 'number' ? String(value) : typeof value === 'string' ? value.trim() : ''
  return text ? text.slice(0, max) : undefined
}

/**
 * AI output as a list of short strings. Models sometimes answer "navy" where a list was
 * asked for, and the Worker refuses anything but a list of text (worker/data.ts).
 */
export function textList(value: unknown, max = 20): string[] {
  const all = Array.isArray(value) ? value : typeof value === 'string' && value.trim() ? [value] : []
  return all.filter((x): x is string => typeof x === 'string' && x.trim() !== '').map((x) => x.trim().slice(0, 40)).slice(0, max)
}
