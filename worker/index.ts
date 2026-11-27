import { identify, type AccessEnv } from './auth'
import { buyWish, handleTable, wearItem, wearOutfit } from './data'
import { proxyGroq } from './groq'
import { jsonError, notFound } from './http'
import { getImage, putImage } from './images'
import { proxyScrape } from './scrape'
import { DEMO_USER, demoWriteRefusal, isDemo, resetIfStale } from './demo'

interface Env extends AccessEnv {
  DB: D1Database
  IMAGES: R2Bucket
  GROQ_API_KEY?: string
  /** Jina key for link import. Keyless Jina limits by IP, and Workers share Cloudflare's. */
  JINA_API_KEY?: string
  /** "true" only on the public demo (wrangler.jsonc env.demo). See worker/demo.ts. */
  DEMO_MODE?: string
  /** The demo's per-IP write limit (wrangler.jsonc env.demo ratelimits). Absent elsewhere. */
  DEMO_WRITES?: RateLimit
  /** Per-user limit on Groq and Jina calls (wrangler.jsonc ratelimits). Absent in the demo. */
  AI_CALLS?: RateLimit
}

/** What the demo turns off, so strangers cannot spend the keys or fill the bucket. */
const offInDemo = () => jsonError(403, 'This is off in the demo')

/**
 * A refusal when this user has called Groq or Jina too often in the last minute, else null.
 * The proxies cap each call (worker/groq.ts); this caps how many, so a stolen session or a
 * client stuck in a retry loop cannot spend the keys' quotas. Normal use is far below it.
 */
async function aiLimited(env: Env, userId: string): Promise<Response | null> {
  if (!env.AI_CALLS || (await env.AI_CALLS.limit({ key: userId })).success) return null
  const refused = jsonError(429, 'Too many AI requests. Wait a minute and try again')
  // groqChat reads retry-after; a minute is too long to hold the UI, so it gives up cleanly.
  refused.headers.set('retry-after', '60')
  return refused
}

async function route(request: Request, env: Env, userId: string, parts: string[]): Promise<Response> {
  const [resource, id, action] = parts
  const { method } = request
  const demo = isDemo(env)

  if (demo) {
    const refused = await demoWriteRefusal(request, env, resource, id, action)
    if (refused) return jsonError(refused.status, refused.message)
  }

  switch (resource) {
    case 'me':
      if (demo) await resetIfStale(env)
      return Response.json({ id: userId, email: userId, demo })
    case 'groq':
      if (demo) return offInDemo()
      if (method !== 'POST' || id) return notFound()
      return (await aiLimited(env, userId)) ?? proxyGroq(request, env.GROQ_API_KEY)
    case 'scrape':
      if (demo) return offInDemo()
      if (method !== 'GET' || id) return notFound()
      return (await aiLimited(env, userId)) ?? proxyScrape(request, env.JINA_API_KEY)
    case 'images':
      if (method === 'POST' && !id) return demo ? offInDemo() : putImage(request, env.IMAGES, userId)
      if (method === 'GET' && id && !action) return getImage(env.IMAGES, userId, id)
      return notFound()
  }

  if (action === 'wear' && id && method === 'POST') {
    if (resource === 'items') return wearItem(env.DB, userId, id)
    if (resource === 'outfits') return wearOutfit(request, env.DB, userId, id)
  }
  if (action === 'bought' && id && method === 'POST' && resource === 'wishlist') return buyWish(env.DB, userId, id)
  return action ? notFound() : handleTable(request, env.DB, userId, resource, id)
}

/**
 * Where /api/login sends the user: ?next= if it is a page of this app, else home.
 * Resolving against our own origin and comparing origins turns away //evil.com,
 * /\evil.com and absolute URLs alike, so this cannot be used as an open redirect.
 */
function returnTo(request: Request): string {
  const { origin, searchParams } = new URL(request.url)
  const next = searchParams.get('next')
  if (next?.startsWith('/')) {
    const target = new URL(next, origin)
    if (target.origin === origin && !target.pathname.startsWith('/api/')) return target.href
  }
  return `${origin}/`
}

/**
 * True for a write sent from another site: a page elsewhere posting to this API with the
 * signed-in user's Access cookie (CSRF). Browsers send Sec-Fetch-Site; Origin covers
 * older ones. Requests with neither are not from a browser page, so they carry no
 * ambient cookie to abuse.
 */
function crossSite(request: Request): boolean {
  if (request.method === 'GET' || request.method === 'HEAD') return false
  const site = request.headers.get('Sec-Fetch-Site')
  if (site) return site !== 'same-origin' && site !== 'none'
  const origin = request.headers.get('Origin')
  return origin !== null && origin !== new URL(request.url).origin
}

/** Headers for every Worker response. Static files get theirs from public/_headers. */
function harden(response: Response): Response {
  const out = new Response(response.body, response)
  out.headers.set('X-Content-Type-Options', 'nosniff')
  out.headers.set('X-Frame-Options', 'DENY')
  out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  // An API response is data, never a page: even HTML that slipped through a proxy cannot
  // run as Worn. public/_headers' CSP only covers static files.
  out.headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; sandbox")
  // Wardrobe data is private: never keep it in a shared cache. Photos set their own.
  if (!out.headers.has('Cache-Control')) out.headers.set('Cache-Control', 'no-store')
  return out
}

async function handle(request: Request, env: Env): Promise<Response> {
  const [prefix, ...parts] = new URL(request.url).pathname.split('/').filter(Boolean)
  if (prefix !== 'api' || !parts.length || parts.length > 3) return notFound()
  if (crossSite(request)) return jsonError(403, 'cross-site requests are not allowed')

  // Only ever reached by a full page load (see apiFetch): Access has just signed the
  // user back in on the way here, so send them back to the page they were on.
  if (parts[0] === 'login' && request.method === 'GET') {
    return Response.redirect(returnTo(request), 302)
  }

  // The demo has no sign-in: every visitor is the one shared demo user.
  const who = isDemo(env) ? { email: DEMO_USER } : await identify(request, env)
  if (!('email' in who)) return jsonError(who.status, who.message, who.code)

  try {
    return await route(request, env, who.email, parts)
  } catch (err) {
    console.error('[api]', request.method, new URL(request.url).pathname, err)
    return jsonError(500, 'internal error')
  }
}

// Static files and the SPA fallback are served before this runs (see wrangler.jsonc),
// so anything here that is not an API route is a missing file.
export default {
  async fetch(request, env) {
    return harden(await handle(request, env))
  },
} satisfies ExportedHandler<Env>
