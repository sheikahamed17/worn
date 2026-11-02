// When we last sent the user to sign in, so a misconfigured Worker cannot loop us.
const REAUTH_KEY = 'worn_reauth_at'
const REAUTH_COOLDOWN_MS = 60_000

/**
 * A lapsed Cloudflare Access session cannot be renewed from fetch: renewing means a
 * trip through Access's sign-in pages on another origin. A full page load of
 * /api/login makes that trip - silently while Access's global session lasts, with an
 * email code once it has ended - and the Worker then returns the user to this page.
 */
function reauthenticate(): void {
  try {
    if (Date.now() - Number(sessionStorage.getItem(REAUTH_KEY)) < REAUTH_COOLDOWN_MS) return
    sessionStorage.setItem(REAUTH_KEY, String(Date.now()))
  } catch {
    // No sessionStorage (private mode): still worth one attempt.
  }
  const here = window.location.pathname + window.location.search
  window.location.assign(`/api/login?next=${encodeURIComponent(here)}`)
}

/**
 * fetch() for our Worker's /api routes. Access's session cookie rides along on its own.
 *
 * A 401 always means "sign in again": Access sends one for an expired session (thanks
 * to X-Requested-With), and the Worker for a missing or invalid token. The Worker
 * never passes an upstream 401 through.
 */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  // Without this, Access answers an expired session with a redirect to its sign-in page.
  headers.set('X-Requested-With', 'XMLHttpRequest')
  const res = await fetch(path, { ...init, headers, redirect: 'manual' })
  if (res.status === 401 || res.type === 'opaqueredirect') reauthenticate()
  return res
}

/** apiFetch for JSON routes: the parsed body, or a thrown Error with the Worker's message. */
export async function apiJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (typeof init.body === 'string') headers.set('Content-Type', 'application/json')
  const res = await apiFetch(path, { ...init, headers })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new Error(body?.error?.message ?? `HTTP ${res.status}`)
  return body as T
}
