import { jsonError } from './http'

/**
 * Server-side Jina proxy - uses Jina's browser engine, and its residential proxy
 * pool when a key is set. Fetching server-side avoids the browser-origin bot
 * detection that blocks client-side fetches.
 */
export async function proxyScrape(request: Request, jinaKey: string | undefined): Promise<Response> {
  const url = new URL(request.url).searchParams.get('url')
  if (!url) return jsonError(400, 'url required')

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
    // The app reads a 401 as "sign in again"; Jina refusing us is not that.
    if (upstream.status === 401 || upstream.status === 403) {
      return jsonError(502, `Jina refused the request (HTTP ${upstream.status})`)
    }
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { 'Content-Type': upstream.headers.get('content-type') ?? 'application/json' },
    })
  } catch {
    return jsonError(500, 'scrape failed')
  }
}
