import { jsonError, notFound } from './http'

const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
const NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/
/** compressImage targets 0.8MB; this only stops something unreasonable. */
const MAX_BYTES = 5 * 1024 * 1024

/** Whether the bytes really are the claimed image type, by its file signature. */
function looksLike(type: string, bytes: Uint8Array): boolean {
  const starts = (sig: number[], at = 0) => sig.every((b, i) => bytes[at + i] === b)
  if (type === 'image/jpeg') return starts([0xff, 0xd8, 0xff])
  if (type === 'image/png') return starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  // RIFF....WEBP
  return starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)
}

// Objects live under `<user email>/<name>`, but URLs carry only the name: the Worker
// adds the verified user's prefix, so nobody can ask for someone else's photo.

/** POST /api/images - body is the image itself. Returns the URL to store as image_url. */
export async function putImage(request: Request, bucket: R2Bucket, userId: string): Promise<Response> {
  const type = request.headers.get('Content-Type')?.split(';')[0].trim() ?? ''
  const ext = EXTENSIONS[type]
  if (!ext) return jsonError(415, 'expected a JPEG, PNG or WebP image')

  const bytes = await request.arrayBuffer()
  if (bytes.byteLength > MAX_BYTES) return jsonError(413, 'image is over 5MB')
  if (!looksLike(type, new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 12)))) {
    return jsonError(415, 'that file is not the image it says it is')
  }

  const name = `${crypto.randomUUID()}.${ext}`
  await bucket.put(`${userId}/${name}`, bytes, { httpMetadata: { contentType: type } })
  return Response.json({ url: `/api/images/${name}` }, { status: 201 })
}

/** GET /api/images/:name */
export async function getImage(bucket: R2Bucket, userId: string, name: string): Promise<Response> {
  if (!NAME.test(name)) return notFound()
  const object = await bucket.get(`${userId}/${name}`)
  if (!object) return notFound()

  const headers = new Headers()
  object.writeHttpMetadata(headers)
  headers.set('ETag', object.httpEtag)
  // Every upload gets a fresh name and nothing is overwritten, so a cached copy never goes stale.
  headers.set('Cache-Control', 'private, max-age=31536000, immutable')
  // A photo is only ever an image: even a file that slipped past the checks cannot run as a page.
  headers.set('Content-Security-Policy', "default-src 'none'; sandbox")
  return new Response(object.body, { headers })
}
