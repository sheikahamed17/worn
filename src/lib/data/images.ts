import { apiJson } from '@/lib/api'

/**
 * Stores a photo in R2 and returns the URL to save as image_url.
 *
 * The URL is private - only the signed-in user can load it - so it must never be
 * handed to Groq. Send the photo to Groq inline with fileToDataUrl instead.
 */
export async function uploadImage(file: File): Promise<string> {
  const { url } = await apiJson<{ url: string }>('/api/images', {
    method: 'POST',
    headers: { 'Content-Type': file.type || 'image/jpeg' },
    body: file,
  })
  return url
}
