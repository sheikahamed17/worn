/**
 * Server-side checks for every value a client may write. The client is never trusted
 * to send sane data: a hand-made request can send anything, and on the public demo
 * anyone can. Each check returns the value as SQLite should store it, or throws.
 */

/** An error whose message is safe to show the caller. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
  }
}

export class BadRequest extends HttpError {
  constructor(message: string) {
    super(400, message)
  }
}

/** Checks a value that is present and not null (null is handled by the caller). */
export type Check = (value: unknown, column: string) => unknown

function reject(column: string, why: string): never {
  throw new BadRequest(`${column} ${why}`)
}

/** A string up to `max` characters. A number is kept as its text: the AI sometimes sends a size as 32. */
export const text = (max: number): Check => (v, col) => {
  const s = typeof v === 'number' && Number.isFinite(v) ? String(v) : v
  if (typeof s !== 'string') reject(col, 'must be text')
  if (s.length > max) reject(col, `must be at most ${max} characters`)
  return s
}

export const oneOf = (...allowed: string[]): Check => (v, col) =>
  typeof v === 'string' && allowed.includes(v) ? v : reject(col, `must be one of: ${allowed.join(', ')}`)

export const matches = (pattern: RegExp, what: string): Check => (v, col) =>
  typeof v === 'string' && pattern.test(v) ? v : reject(col, `must be ${what}`)

export const number = (min: number, max: number): Check => (v, col) =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : reject(col, `must be a number from ${min} to ${max}`)

export const integer = (min: number, max: number): Check => (v, col) =>
  Number.isInteger(v) && (v as number) >= min && (v as number) <= max ? v : reject(col, `must be a whole number from ${min} to ${max}`)

export const bool: Check = (v, col) => (v === true || v === 1 ? 1 : v === false || v === 0 ? 0 : reject(col, 'must be true or false'))

/** An http(s) URL, absolute or relative to this site. Never javascript:, data: or anything else a link could run. */
export const url: Check = (v, col) => {
  if (typeof v !== 'string' || v.length > 2048) reject(col, 'must be a link of at most 2048 characters')
  let protocol: string
  try {
    protocol = new URL(v, 'https://worn.invalid').protocol
  } catch {
    reject(col, 'must be a link')
  }
  return protocol === 'https:' || protocol === 'http:' ? v : reject(col, 'must be an http(s) link')
}

/**
 * An ISO-8601 UTC time as Date.toISOString() writes it, which keeps text order = time order.
 * It must also be a real moment: Date.parse rolls 2026-02-30 over to March 2, so the value
 * has to come back unchanged from a round trip through Date.
 */
export const isoTime: Check = (v, col) => {
  const valid = typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(v)
  const parsed = valid ? Date.parse(v) : NaN
  return !Number.isNaN(parsed) && new Date(parsed).toISOString().slice(0, 19) === (v as string).slice(0, 19)
    ? v
    : reject(col, 'must be an ISO time like 2026-11-23T10:00:00.000Z')
}

/** A JSON array of short strings, stored as its JSON text. */
export const list = (maxItems: number, maxLength: number): Check => (v, col) => {
  if (!Array.isArray(v) || v.length > maxItems) reject(col, `must be a list of at most ${maxItems} entries`)
  if (!v.every((x) => typeof x === 'string' && x.length <= maxLength)) reject(col, `entries must be text of at most ${maxLength} characters`)
  return JSON.stringify(v)
}

/** A JSON object, stored as its JSON text. */
export const object = (maxBytes: number): Check => (v, col) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) reject(col, 'must be an object')
  const json = JSON.stringify(v)
  return json.length <= maxBytes ? json : reject(col, `must be at most ${maxBytes} bytes`)
}

/** The most a JSON body may be. Real ones are a few KB; this only stops abuse. */
export const MAX_BODY_BYTES = 64 * 1024

/** The request's JSON object body, refusing anything that is not JSON or is too big. */
export async function readJsonBody(request: Request, maxBytes = MAX_BODY_BYTES): Promise<Record<string, unknown>> {
  // Requiring JSON also stops cross-site forms: a form can only send form data or text/plain.
  const type = request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()
  if (type !== 'application/json') throw new HttpError(415, 'expected Content-Type: application/json')
  if (Number(request.headers.get('Content-Length')) > maxBytes) throw new HttpError(413, 'request body is too large')

  const raw = await request.text()
  if (raw.length > maxBytes) throw new HttpError(413, 'request body is too large')
  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    throw new BadRequest('expected a JSON object')
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new BadRequest('expected a JSON object')
  return body as Record<string, unknown>
}
