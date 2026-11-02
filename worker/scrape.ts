import { jsonError } from './http'

const JINA = 'https://r.jina.ai/'

/**
 * Shops whose product pages are worth trimming before Jina reads them. Jina bills
 * every token it returns, and a whole Amazon page is ~60k tokens of reviews, offers
 * and carousels; these selectors keep the title, brand, photo and details in ~3-5k.
 *
 * Amazon is targeted by #centerCol rather than its individual sections: when the
 * clothing "Product details" box (#productFactsDesktopExpander) is one of several
 * targets, Jina returns that box alone and drops the title and photo.
 */
const SHOPS = [
  {
    host: /(^|\.)(amazon|amzn)\.[a-z.]+$|(^|\.)a\.co$/i,
    target: '#centerCol, #imgTagWrapperId, #detailBullets_feature_div, #prodDetails, #productDescription',
    // Amazon preloads its pop-ups into the page: return policy, EMI plans, order limits.
    remove: '.a-popover-preload, #inemi_feature_div',
  },
]

/** Never useful to the enrich prompt, on any shop. */
const ALWAYS_REMOVE = 'script, style, noscript, iframe, nav, footer'

/** Less than this from a trimmed read means the selectors missed (a new layout, a bot page). */
const MIN_CONTENT_CHARS = 200

function contentLength(body: string): number {
  try {
    const content = (JSON.parse(body) as { data?: { content?: unknown } }).data?.content
    return typeof content === 'string' ? content.length : 0
  } catch {
    return body.length
  }
}

/** Jina's answer as the app expects it, logging why when Jina failed. */
async function relay(upstream: Response, body?: string): Promise<Response> {
  // The app reads a 401 as "sign in again"; Jina refusing us is not that.
  if (upstream.status === 401 || upstream.status === 403) {
    return jsonError(502, `Jina refused the request (HTTP ${upstream.status})`)
  }
  if (!upstream.ok) {
    body ??= await upstream.text()
    console.warn('[scrape] Jina', upstream.status, body.slice(0, 300))
  }
  return new Response(body ?? upstream.body, {
    status: upstream.status,
    headers: { 'Content-Type': upstream.headers.get('content-type') ?? 'application/json' },
  })
}

/**
 * Reads a product page through Jina. Server-side because shops block browser-origin
 * requests; Jina's browser engine because Amazon fills in its details with JS.
 *
 * JINA_API_KEY matters in production: without it Jina limits by IP, and every Worker
 * shares Cloudflare's few egress IPs, so reads fail with 429 before ours are counted.
 * No X-Proxy: Jina's proxy pool needs a key, and through it Amazon pages fail with 422.
 */
export async function proxyScrape(request: Request, jinaKey: string | undefined): Promise<Response> {
  let page: URL
  try {
    page = new URL(new URL(request.url).searchParams.get('url') ?? '')
    if (page.protocol !== 'https:' && page.protocol !== 'http:') throw new Error('not http(s)')
  } catch {
    return jsonError(400, 'url must be an http(s) URL')
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Engine': 'browser',
    'X-No-Cache': 'true',
    'X-Timeout': '15',
  }
  if (jinaKey) headers.Authorization = `Bearer ${jinaKey}`

  try {
    const shop = SHOPS.find((s) => s.host.test(page.hostname))
    if (shop) {
      const trimmed = await fetch(JINA + page.href, {
        headers: { ...headers, 'X-Target-Selector': shop.target, 'X-Remove-Selector': `${ALWAYS_REMOVE}, ${shop.remove}` },
      })
      // 422 is Jina's "No content available ... with target selector": the selectors
      // matched nothing. Read the whole page instead of failing the import; Jina does
      // not bill failed reads.
      if (trimmed.status !== 422) {
        const body = await trimmed.text()
        if (!trimmed.ok || contentLength(body) >= MIN_CONTENT_CHARS) return await relay(trimmed, body)
      }
    }
    return await relay(await fetch(JINA + page.href, { headers: { ...headers, 'X-Remove-Selector': ALWAYS_REMOVE } }))
  } catch {
    return jsonError(500, 'scrape failed')
  }
}
