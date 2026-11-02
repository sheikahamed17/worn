// When we last sent the user to sign in, so a misconfigured Worker cannot loop us.
const REAUTH_KEY = 'worn_reauth_at'
const REAUTH_COOLDOWN_MS = 60_000

/**
 * Cloudflare Access answers a lapsed session with a redirect to its sign-in page,
 * which fetch cannot follow cross-origin. A full page load of /api/login lets Access
 * show that page; once signed in, the Worker sends the user back to the app.
 */
function reauthenticate(): void {
  try {
    if (Date.now() - Number(sessionStorage.getItem(REAUTH_KEY)) < REAUTH_COOLDOWN_MS) return
    sessionStorage.setItem(REAUTH_KEY, String(Date.now()))
  } catch {
    // No sessionStorage (private mode): still worth one attempt.
  }
  window.location.assign('/api/login')
}

/** fetch() for our Worker's /api routes. Access's session cookie rides along on its own. */
export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(path, { ...init, redirect: 'manual' })
  if (res.type === 'opaqueredirect') reauthenticate()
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
