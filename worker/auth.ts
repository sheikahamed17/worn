import { createRemoteJWKSet, jwtVerify } from 'jose'

export interface AccessEnv {
  /** https://<team>.cloudflareaccess.com - shown in Zero Trust > Settings. */
  ACCESS_TEAM_DOMAIN?: string
  /** The Access application's AUD tag - Zero Trust > Access > Applications > (app) > Additional settings. */
  ACCESS_AUD?: string
  /** Comma-separated emails that may use Worn. Required whenever Access is configured. */
  ALLOWED_EMAILS?: string
  /** Local dev only: who you are on localhost, where no Access sits in front. */
  DEV_USER_EMAIL?: string
}

/**
 * code 'setup' means this deploy is not configured yet (a fresh one-click deploy): the app
 * shows the setup steps instead of an error. It still lets nobody in.
 */
export type Identity = { email: string } | { status: number; message: string; code?: 'setup' }

/** What the one-click deploy is told to enter for ACCESS_AUD before Access exists. */
const PLACEHOLDERS = new Set(['', 'pending', 'later', 'todo', 'changeme'])
const unset = (value: string | undefined) => PLACEHOLDERS.has((value ?? '').trim().toLowerCase())

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

// One per isolate. jose caches the keys and refetches when Access rotates them.
let jwks: ReturnType<typeof createRemoteJWKSet> | null = null

/** The issuer URL, tolerant of a pasted bare hostname or a trailing slash. */
function issuerOf(teamDomain: string): string {
  return `https://${teamDomain.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '')}`
}

function allowList(raw: string | undefined): Set<string> {
  return new Set((raw ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean))
}

function cookie(request: Request, name: string): string | null {
  return request.headers.get('Cookie')?.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`))?.[1] ?? null
}

/**
 * Who Cloudflare Access let through, from its signed token.
 *
 * Access already turns strangers away at the edge. Checking its token here too means
 * a URL Access does not cover - a preview URL, a forgotten route - still cannot reach
 * anyone's data. ctx.access would save the work, but Cloudflare does not provide it to
 * Workers that serve static assets, which this one does.
 *
 * ALLOWED_EMAILS is the second lock: an Access policy that is too broad (an email
 * domain like gmail.com) still cannot let a stranger spend the Groq key or fill R2.
 */
export async function identify(request: Request, env: AccessEnv): Promise<Identity> {
  if (unset(env.ACCESS_TEAM_DOMAIN) || unset(env.ACCESS_AUD)) {
    // `npm run dev` has no Access in front of it. Only localhost may use the stand-in
    // identity, so a deploy that is missing its Access config locks everyone out
    // instead of letting everyone in.
    if (LOCAL_HOSTS.has(new URL(request.url).hostname) && env.DEV_USER_EMAIL) {
      return { email: env.DEV_USER_EMAIL.trim().toLowerCase() }
    }
    return { status: 503, code: 'setup', message: 'Cloudflare Access is not configured: set ACCESS_TEAM_DOMAIN and ACCESS_AUD' }
  }

  // Fail closed here too: a forgotten allowlist locks everyone out, not everyone in.
  const allowed = allowList(env.ALLOWED_EMAILS)
  if (!allowed.size) return { status: 503, code: 'setup', message: 'ALLOWED_EMAILS is not set: list the emails that may use Worn' }

  // The header is the documented source. The cookie carries the same token and covers
  // any request where the header does not make it through.
  const token = request.headers.get('Cf-Access-Jwt-Assertion') ?? cookie(request, 'CF_Authorization')
  if (!token) return { status: 401, message: 'not signed in' }

  const issuer = issuerOf(env.ACCESS_TEAM_DOMAIN ?? '')
  let email: string
  try {
    jwks ??= createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`))
    const { payload } = await jwtVerify(token, jwks, { issuer, audience: (env.ACCESS_AUD ?? '').trim() })
    if (typeof payload.email !== 'string') return { status: 401, message: 'token has no email' }
    email = payload.email.toLowerCase()
  } catch {
    return { status: 401, message: 'not signed in' }
  }

  // Signed in, but not one of us. The email is the caller's own, so naming it is safe
  // and tells them which account to sign out of.
  if (!allowed.has(email)) return { status: 403, message: `${email} is not allowed to use Worn` }
  return { email }
}
