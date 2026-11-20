/**
 * Every Worker error is `{ error: { message } }` - the shape groqChat already reads from Groq.
 * `code` is for the few errors the app acts on, such as 'setup' (see worker/auth.ts).
 */
export const jsonError = (status: number, message: string, code?: string): Response =>
  Response.json({ error: code ? { message, code } : { message } }, { status })

export const notFound = (): Response => jsonError(404, 'not found')
