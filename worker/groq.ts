import models from '../src/lib/models.json'
import { jsonError } from './http'

const GROQ_BASE = 'https://api.groq.com/openai/v1/chat/completions'

/** Only the models the app uses - otherwise the proxy spends the key on any model a caller names. */
const ALLOWED_MODELS = new Set<string>(Object.values(models))
/** What groqChat asks for; also the most a hand-crafted request can burn. */
const MAX_TOKENS = 2048

interface ChatBody {
  model?: unknown
  max_tokens?: unknown
}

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

  const body = await request.json<ChatBody>().catch(() => null)
  if (!body || typeof body.model !== 'string' || !ALLOWED_MODELS.has(body.model)) {
    return jsonError(400, 'model not allowed')
  }
  const maxTokens = typeof body.max_tokens === 'number' ? Math.min(body.max_tokens, MAX_TOKENS) : MAX_TOKENS

  let upstream: Response
  try {
    upstream = await fetch(GROQ_BASE, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, max_tokens: maxTokens }),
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
