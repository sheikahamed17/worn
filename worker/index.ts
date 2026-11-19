import { identify, type AccessEnv } from './auth'
import { handleTable, wearItem, wearOutfit } from './data'
import { proxyGroq } from './groq'
import { jsonError, notFound } from './http'
import { getImage, putImage } from './images'
import { proxyScrape } from './scrape'
import { DEMO_USER, isDemo, resetDemo, seedIfEmpty } from './demo'

interface Env extends AccessEnv {
  DB: D1Database
  IMAGES: R2Bucket
  GROQ_API_KEY?: string
  /** Jina key for link import. Keyless Jina limits by IP, and Workers share Cloudflare's. */
  JINA_API_KEY?: string
  /** "true" only on the public demo (wrangler.jsonc env.demo). See worker/demo.ts. */
  DEMO_MODE?: string
}

/** What the demo turns off, so strangers cannot spend the keys or fill the bucket. */
const offInDemo = () => jsonError(403, 'This is off in the demo')

async function route(request: Request, env: Env, userId: string, parts: string[]): Promise<Response> {
  const [resource, id, action] = parts
  const { method } = request
  const demo = isDemo(env)

  switch (resource) {
    case 'me':
      if (demo) await seedIfEmpty(env)
      return Response.json({ id: userId, email: userId, demo })
    case 'groq':
      if (demo) return offInDemo()
      return method === 'POST' && !id ? proxyGroq(request, env.GROQ_API_KEY) : notFound()
    case 'scrape':
      if (demo) return offInDemo()
      return method === 'GET' && !id ? proxyScrape(request, env.JINA_API_KEY) : notFound()
    case 'images':
      if (method === 'POST' && !id) return demo ? offInDemo() : putImage(request, env.IMAGES, userId)
      if (method === 'GET' && id && !action) return getImage(env.IMAGES, userId, id)
      return notFound()
  }

  if (action === 'wear' && id && method === 'POST') {
    if (resource === 'items') return wearItem(env.DB, userId, id)
    if (resource === 'outfits') return wearOutfit(request, env.DB, userId, id)
  }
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

// Static files and the SPA fallback are served before this runs (see wrangler.jsonc),
// so anything here that is not an API route is a missing file.
export default {
  async fetch(request, env) {
    const [prefix, ...parts] = new URL(request.url).pathname.split('/').filter(Boolean)
    if (prefix !== 'api' || !parts.length || parts.length > 3) return notFound()

    // Only ever reached by a full page load (see apiFetch): Access has just signed the
    // user back in on the way here, so send them back to the page they were on.
    if (parts[0] === 'login' && request.method === 'GET') {
      return Response.redirect(returnTo(request), 302)
    }

    // The demo has no sign-in: every visitor is the one shared demo user.
    const who = isDemo(env) ? { email: DEMO_USER } : await identify(request, env)
    if (!('email' in who)) return jsonError(who.status, who.message)

    try {
      return await route(request, env, who.email, parts)
    } catch (err) {
      console.error('[api]', request.method, new URL(request.url).pathname, err)
      return jsonError(500, 'internal error')
    }
  },

  // Only the demo has a cron (wrangler.jsonc env.demo): it puts the sample wardrobe back.
  async scheduled(_event, env) {
    await resetDemo(env)
  },
} satisfies ExportedHandler<Env>
