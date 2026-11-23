import models from '../src/lib/models.json'
import { jsonError } from './http'
import { HttpError, readJsonBody } from './validate'

const GROQ_BASE = 'https://api.groq.com/openai/v1/chat/completions'

/** Only the models the app uses - otherwise the proxy spends the key on any model a caller names. */
const ALLOWED_MODELS = new Set<string>(Object.values(models))
/** What groqChat asks for; also the most a hand-crafted request can burn. */
const MAX_TOKENS = 2048
/** Photos travel as base64 data URLs; Groq itself takes up to 4MB per image. */
const MAX_BODY_BYTES = 12 * 1024 * 1024

/**
 * Forwards a chat completion to Groq with the server-held key.
 *
 * Status, body and retry-after pass through untouched: groqChat reads all three to
 * tell a rate limit from a dead model from a bad image. The exception is 401/403:
 * to the app a 401 means "sign in again" (see apiFetch), but these mean Groq refused
 * the Worker's key, which no amount of signing in fixes.
 */
export async function proxyGroq(request: Request, apiKey: string | undefined): Promise<Response> {
  if (!apiKey) return jsonError(500, 'GROQ_API_KEY is not set on the Worker')

  let body: Record<string, unknown>
  try {
    body = await readJsonBody(request, MAX_BODY_BYTES)
  } catch (err) {
    if (err instanceof HttpError) return jsonError(err.status, err.message)
    throw err
  }
  if (typeof body.model !== 'string' || !ALLOWED_MODELS.has(body.model)) return jsonError(400, 'model not allowed')
  if (!Array.isArray(body.messages) || !body.messages.length) return jsonError(400, 'messages must be a list')

  // Only the fields groqChat sends. Passing the rest through would let a caller lift the
  // token cap with max_completion_tokens or multiply the cost with n.
  const maxTokens = typeof body.max_tokens === 'number' && body.max_tokens >= 1 ? Math.min(Math.floor(body.max_tokens), MAX_TOKENS) : MAX_TOKENS
  const forward: Record<string, unknown> = { model: body.model, messages: body.messages, max_tokens: maxTokens }
  if (typeof body.temperature === 'number') forward.temperature = Math.min(Math.max(body.temperature, 0), 2)
  const format = body.response_format as { type?: unknown } | undefined
  if (format?.type === 'json_object') forward.response_format = { type: 'json_object' }

  let upstream: Response
  try {
    upstream = await fetch(GROQ_BASE, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(forward),
    })
  } catch {
    return jsonError(502, 'could not reach Groq')
  }
  if (upstream.status === 401 || upstream.status === 403) {
    return jsonError(502, `Groq refused the Worker's API key (HTTP ${upstream.status}) - check GROQ_API_KEY`)
  }

  const headers = new Headers({ 'Content-Type': upstream.headers.get('content-type') ?? 'application/json' })
  const retryAfter = upstream.headers.get('retry-after')
  if (retryAfter) headers.set('retry-after', retryAfter)
  return new Response(upstream.body, { status: upstream.status, headers })
}
