/**
 * Every Worker error is `{ error: { message } }` - the shape groqChat already reads from Groq.
 * `code` is for the few errors the app acts on, such as 'setup' (see worker/auth.ts).
 */
export const jsonError = (status: number, message: string, code?: string): Response =>
  Response.json({ error: code ? { message, code } : { message } }, { status })

export const notFound = (): Response => jsonError(404, 'not found')

/**
 * The Content-Type to relay an upstream (Groq, Jina) answer with: JSON stays JSON, and
 * anything else becomes plain text. Never the upstream's own type, so a third party's
 * HTML can never be served as a page from Worn's origin.
 */
export const relayType = (upstream: Response): string =>
  /\bjson\b/i.test(upstream.headers.get('content-type') ?? '') ? 'application/json' : 'text/plain; charset=utf-8'
