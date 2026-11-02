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
  return imageCompression(file, { maxSizeMB: 0.8, maxWidthOrHeight: 1200, useWebWorker: true })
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
