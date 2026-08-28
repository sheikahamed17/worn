export const config = { maxDuration: 30 }

// Structural types for the bits of the Vercel request/response this handler touches,
// so the file satisfies CONVENTIONS.md's no-`any` rule without pulling in @vercel/node.
interface ScrapeRequest {
  query?: Record<string, string | string[] | undefined>
}

interface ScrapeResponse {
  status(code: number): ScrapeResponse
  setHeader(name: string, value: string): ScrapeResponse
  send(body: string): void
  json(body: unknown): void
}

// Server-side Jina proxy — uses browser engine and optionally Jina's residential proxy pool.
// Calling from Vercel's IP avoids browser-origin bot detection that blocks client-side fetches.
export default async function handler(req: ScrapeRequest, res: ScrapeResponse) {
  const url = typeof req.query?.url === 'string' ? req.query.url : ''
  if (!url) return res.status(400).json({ error: 'url required' })

  const jinaKey = process.env.JINA_API_KEY
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Engine': 'browser',
    'X-No-Cache': 'true',
    'X-Timeout': '15',
  }
  if (jinaKey) {
    headers['Authorization'] = `Bearer ${jinaKey}`
    headers['X-Proxy'] = 'auto'
  }

  try {
    const upstream = await fetch(`https://r.jina.ai/${url}`, { headers })
    const body = await upstream.text()
    res
      .status(upstream.status)
      .setHeader('Content-Type', upstream.headers.get('content-type') ?? 'application/json')
      .send(body)
  } catch {
    res.status(500).json({ error: 'scrape failed' })
  }
}
